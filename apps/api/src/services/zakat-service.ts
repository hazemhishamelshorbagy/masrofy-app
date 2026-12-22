import {
  convertMinor,
  type CurrencyCode,
  dateInZone,
  debtsDueNow,
  goldValue,
  hawlDates,
  type NisabKarat,
  nisabMinor,
  startOfDayInZone,
  type ZakatAsset as ZakatAssetDto,
  type ZakatAssetInput,
  type ZakatOverview,
  type ZakatPayment as ZakatPaymentDto,
  type ZakatPaymentInput,
  type ZakatProfile as ZakatProfileDto,
  type ZakatProfileInput,
  zakatEstimate,
  type GoldKarat,
  type ZakatAssetKind,
} from '@masrofy/shared';

import type { ZakatAsset, ZakatPayment, ZakatProfile } from '../generated/prisma/client';
import { AppError } from '../lib/errors';
import { toDateOnly, toNumber, toNumberOrNull } from '../lib/money';
import type { PrismaClient } from '../lib/prisma';
import type { HoldingsService } from './holdings-service';
import { APP_TIME_ZONE, type Clock } from '../lib/time';
import type { AccountService } from './account-service';
import type { FxService } from './fx-service';
import { type PlanService, resource } from './plan-service';
import type { TransactionService } from './transaction-service';

const dateOnly = (d: Date) => d.toISOString().slice(0, 10);

const toProfileDto = (p: ZakatProfile): ZakatProfileDto => ({
  nisabKarat: p.nisabKarat as NisabKarat,
  goldPrice21Minor: toNumber(p.goldPrice21Minor),
  goldPriceDate: dateOnly(p.goldPriceDate),
  hawlStartDate: p.hawlStartDate ? dateOnly(p.hawlStartDate) : null,
  subtractDueDebts: p.subtractDueDebts,
});

const toPaymentDto = (p: ZakatPayment): ZakatPaymentDto => ({
  id: p.id,
  amountMinor: toNumber(p.amountMinor),
  recipient: p.recipient,
  paidAt: p.paidAt.toISOString(),
  transactionId: p.transactionId,
});

/** An asset row as entered; its value in the base currency is added in the overview. */
const toAssetDto = (a: ZakatAsset): ZakatAssetDto => ({
  id: a.id,
  kind: a.kind as ZakatAssetKind,
  label: a.label,
  milligrams: a.milligrams,
  karat: a.karat as GoldKarat | null,
  currency: a.currency,
  valueMinor: toNumberOrNull(a.valueMinor),
  baseValueMinor: null,
});

type AssetData = Omit<ZakatAsset, 'id' | 'userId' | 'createdAt'>;

/** Zakat & giving: an estimate from the accounts, the plan's debts and what the user adds. */
export function createZakatService(deps: {
  prisma: PrismaClient;
  accounts: AccountService;
  fx: FxService;
  plan: PlanService;
  transactions: TransactionService;
  holdings: HoldingsService;
  clock: Clock;
}) {
  const { prisma, accounts, fx, plan, transactions, holdings, clock } = deps;
  const today = () => dateInZone(clock(), APP_TIME_ZONE);

  const assets = resource<ZakatAsset, ZakatAssetInput, ZakatAssetDto>({
    notFoundCode: 'ZAKAT_ASSET_NOT_FOUND',
    store: {
      list: (userId) => prisma.zakatAsset.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
      find: (userId, id) => prisma.zakatAsset.findFirst({ where: { id, userId } }),
      create: (userId, data) => prisma.zakatAsset.create({ data: { ...(data as AssetData), userId } }),
      update: (id, data) => prisma.zakatAsset.update({ where: { id }, data: data as AssetData }),
      remove: (id) => prisma.zakatAsset.delete({ where: { id } }),
    },
    toData: (a): AssetData =>
      a.kind === 'gold'
        ? { kind: 'gold', label: a.label || null, milligrams: a.milligrams, karat: a.karat, currency: null, valueMinor: null }
        : { kind: a.kind, label: a.label, milligrams: null, karat: null, currency: a.currency, valueMinor: BigInt(a.valueMinor) },
    toDto: toAssetDto,
  });

  async function overview(userId: string): Promise<ZakatOverview> {
    const now = today();
    const year = Number(now.slice(0, 4));
    const [user, profileRow, assetRows, worth, debts] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: userId } }),
      prisma.zakatProfile.findUnique({ where: { userId } }),
      assets.list(userId),
      accounts.netWorth(userId),
      plan.debts.list(userId),
    ]);
    const base = user.baseCurrency as CurrencyCode;
    const profile = profileRow ? toProfileDto(profileRow) : null;
    const missing = new Set(worth.missingRates);

    // Each asset in the base currency.
    const valued: ZakatAssetDto[] = [];
    for (const a of assetRows) {
      let baseValueMinor: number | null = null;
      if (a.kind === 'gold') {
        baseValueMinor = profile && a.milligrams && a.karat ? goldValue(a.milligrams, a.karat, profile.goldPrice21Minor) : null;
      } else if (a.currency && a.valueMinor !== null) {
        const rate = await fx.latestRate(userId, a.currency, base);
        if (rate) baseValueMinor = convertMinor(a.valueMinor, a.currency as CurrencyCode, base, rate);
        else missing.add(a.currency);
      }
      valued.push({ ...a, baseValueMinor });
    }

    // What the user bought (Holdings): counted here automatically.
    const holdingsMinor = (await holdings.zakatMinor(userId, profile?.goldPrice21Minor ?? null)) ?? 0;

    const hawl = profile?.hawlStartDate ? hawlDates(profile.hawlStartDate, now) : null;
    // Paid toward this zakat year (paying early, during the year, counts).
    const since = hawl ? startOfDayInZone(hawl.periodStart, APP_TIME_ZONE) : startOfDayInZone(`${year}-01-01`, APP_TIME_ZONE);
    const yearStart = startOfDayInZone(`${year}-01-01`, APP_TIME_ZONE);
    const [paymentRows, sadaqa] = await Promise.all([
      prisma.zakatPayment.findMany({ where: { userId }, orderBy: { paidAt: 'desc' } }),
      prisma.transaction.aggregate({
        where: { userId, type: 'expense', categoryId: 'charity', occurredAt: { gte: yearStart }, zakatPayment: null },
        _sum: { baseAmountMinor: true },
      }),
    ]);
    const payments = paymentRows.map(toPaymentDto);
    const sum = (rows: ZakatPayment[]) => rows.reduce((s, p) => s + toNumber(p.amountMinor), 0);

    const estimate = zakatEstimate({
      accountsMinor: worth.accountsTotalMinor,
      assetsMinor: valued.reduce((s, a) => s + (a.baseValueMinor ?? 0), 0) + holdingsMinor,
      debtsDueMinor: profile?.subtractDueDebts === false ? 0 : debtsDueNow(debts),
      nisabMinor: profile ? nisabMinor(profile.goldPrice21Minor, profile.nisabKarat) : null,
      paidMinor: sum(paymentRows.filter((p) => p.paidAt >= since)),
      hawl,
      today: now,
    });

    return {
      today: now,
      baseCurrency: base,
      enabled: user.faithLayerEnabled,
      profile,
      assets: valued,
      holdingsMinor,
      payments,
      estimate,
      missingRates: [...missing],
      giving: {
        year,
        zakatMinor: sum(paymentRows.filter((p) => p.paidAt >= yearStart)),
        sadaqaMinor: toNumberOrNull(sadaqa._sum.baseAmountMinor) ?? 0,
      },
    };
  }

  return {
    assets,
    overview,

    async saveProfile(userId: string, input: ZakatProfileInput): Promise<ZakatProfileDto> {
      const data = {
        nisabKarat: input.nisabKarat,
        goldPrice21Minor: BigInt(input.goldPrice21Minor),
        goldPriceDate: toDateOnly(input.goldPriceDate),
        hawlStartDate: input.hawlStartDate ? toDateOnly(input.hawlStartDate) : null,
        subtractDueDebts: input.subtractDueDebts,
      };
      const row = await prisma.zakatProfile.upsert({ where: { userId }, create: { ...data, userId }, update: data });
      return toProfileDto(row);
    },

    /** Record zakat paid. With an account, it is also an expense (Charity) from that account. */
    async pay(userId: string, input: ZakatPaymentInput): Promise<ZakatPaymentDto> {
      const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
      if (input.accountId) {
        const account = await accounts.get(userId, input.accountId);
        if (account.currency !== user.baseCurrency) {
          throw new AppError(400, 'ZAKAT_ACCOUNT_CURRENCY', `Pay zakat from an account in ${user.baseCurrency}`);
        }
      }
      const paidAt = input.paidAt ?? clock().toISOString();
      const expense = input.accountId
        ? await transactions.create(userId, {
            type: 'expense',
            accountId: input.accountId,
            amountMinor: input.amountMinor,
            categoryId: 'charity',
            merchant: input.recipient || 'Zakat',
            note: 'Zakat',
            occurredAt: paidAt,
          })
        : null;
      try {
        const row = await prisma.zakatPayment.create({
          data: {
            userId,
            amountMinor: BigInt(input.amountMinor),
            recipient: input.recipient || null,
            paidAt: new Date(paidAt),
            transactionId: expense?.id ?? null,
          },
        });
        return toPaymentDto(row);
      } catch (error) {
        if (expense) await transactions.remove(userId, expense.id);
        throw error;
      }
    },

    /** Undo a payment, and delete its expense (if any). */
    async removePayment(userId: string, id: string) {
      const row = await prisma.zakatPayment.findFirst({ where: { id, userId } });
      if (!row) throw new AppError(404, 'ZAKAT_PAYMENT_NOT_FOUND', 'Not found');
      await prisma.$transaction([
        prisma.zakatPayment.delete({ where: { id } }),
        ...(row.transactionId ? [prisma.transaction.deleteMany({ where: { id: row.transactionId, userId } })] : []),
      ]);
    },
  };
}

export type ZakatService = ReturnType<typeof createZakatService>;
