import {
  type Account as AccountDto,
  type AccountType,
  convertMinor,
  type CreateAccountInput,
  type CurrencyCode,
  type NetWorth,
  type UpdateAccountInput,
} from '@masrofy/shared';

import type { Account } from '../generated/prisma/client';
import { AppError } from '../lib/errors';
import { toNumber } from '../lib/money';
import type { PrismaClient } from '../lib/prisma';
import type { FxService } from './fx-service';

export const accountNotFound = () => new AppError(404, 'ACCOUNT_NOT_FOUND', 'Account not found');

/**
 * Balance of each account = opening balance
 *   + income + refunds + sales − expenses − purchases − transfers out + transfers in.
 * Computed from the transactions every time, so it is always exact.
 */
export async function computeBalances(prisma: PrismaClient, userId: string): Promise<Map<string, bigint>> {
  const [accounts, byType, transfersIn] = await Promise.all([
    prisma.account.findMany({ where: { userId }, select: { id: true, openingBalanceMinor: true } }),
    prisma.transaction.groupBy({ by: ['accountId', 'type'], where: { userId }, _sum: { amountMinor: true } }),
    prisma.transaction.groupBy({
      by: ['toAccountId'],
      where: { userId, type: 'transfer' },
      _sum: { toAmountMinor: true },
    }),
  ]);

  const balances = new Map(accounts.map((a) => [a.id, a.openingBalanceMinor]));
  for (const row of byType) {
    const sum = row._sum.amountMinor ?? 0n;
    const signed = row.type === 'income' || row.type === 'refund' || row.type === 'divest' ? sum : -sum;
    balances.set(row.accountId, (balances.get(row.accountId) ?? 0n) + signed);
  }
  for (const row of transfersIn) {
    if (!row.toAccountId) continue;
    balances.set(row.toAccountId, (balances.get(row.toAccountId) ?? 0n) + (row._sum.toAmountMinor ?? 0n));
  }
  return balances;
}

function toAccountDto(account: Account, balance: bigint): AccountDto {
  return {
    id: account.id,
    name: account.name,
    type: account.type as AccountType,
    provider: account.provider,
    currency: account.currency,
    openingBalanceMinor: toNumber(account.openingBalanceMinor),
    balanceMinor: toNumber(balance),
    isArchived: account.isArchived,
    createdAt: account.createdAt.toISOString(),
  };
}

export function createAccountService(
  prisma: PrismaClient,
  fx: FxService,
  /** Worth of the user's holdings in the base currency (null = no price/rate). */
  holdingsMinor: (userId: string) => Promise<number | null> = async () => 0,
) {
  async function getOwned(userId: string, id: string): Promise<Account> {
    const account = await prisma.account.findFirst({ where: { id, userId } });
    if (!account) throw accountNotFound();
    return account;
  }

  async function withBalance(userId: string, account: Account): Promise<AccountDto> {
    const balances = await computeBalances(prisma, userId);
    return toAccountDto(account, balances.get(account.id) ?? account.openingBalanceMinor);
  }

  return {
    getOwned,

    async list(userId: string, includeArchived = false): Promise<AccountDto[]> {
      const [accounts, balances] = await Promise.all([
        prisma.account.findMany({
          where: { userId, ...(includeArchived ? {} : { isArchived: false }) },
          orderBy: { createdAt: 'asc' },
        }),
        computeBalances(prisma, userId),
      ]);
      return accounts.map((a) => toAccountDto(a, balances.get(a.id) ?? a.openingBalanceMinor));
    },

    async get(userId: string, id: string): Promise<AccountDto> {
      return withBalance(userId, await getOwned(userId, id));
    },

    async create(userId: string, input: CreateAccountInput): Promise<AccountDto> {
      const account = await prisma.account.create({
        data: {
          userId,
          name: input.name,
          type: input.type,
          provider: input.provider ?? null,
          currency: input.currency,
          openingBalanceMinor: BigInt(input.openingBalanceMinor),
        },
      });
      return toAccountDto(account, account.openingBalanceMinor);
    },

    async update(userId: string, id: string, input: UpdateAccountInput): Promise<AccountDto> {
      await getOwned(userId, id);
      const account = await prisma.account.update({
        where: { id },
        data: {
          ...(input.name !== undefined && { name: input.name }),
          ...(input.type !== undefined && { type: input.type }),
          ...(input.provider !== undefined && { provider: input.provider || null }),
          ...(input.openingBalanceMinor !== undefined && { openingBalanceMinor: BigInt(input.openingBalanceMinor) }),
          ...(input.isArchived !== undefined && { isArchived: input.isArchived }),
        },
      });
      return withBalance(userId, account);
    },

    /** Only empty accounts can be deleted. An account with history should be archived instead. */
    async remove(userId: string, id: string): Promise<void> {
      await getOwned(userId, id);
      const used = await prisma.transaction.count({ where: { OR: [{ accountId: id }, { toAccountId: id }] } });
      if (used > 0) {
        throw new AppError(409, 'ACCOUNT_HAS_TRANSACTIONS', 'This account has transactions. Archive it instead.');
      }
      await prisma.account.delete({ where: { id } });
    },

    /** Everything you own (accounts and holdings) minus card debts, in the base currency. */
    async netWorth(userId: string): Promise<NetWorth> {
      const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
      const base = user.baseCurrency as CurrencyCode;
      const accounts = await this.list(userId);
      const missing = new Set<string>();
      let total = 0;

      const rows = [];
      for (const account of accounts) {
        const rate = await fx.latestRate(userId, account.currency, base);
        const baseMinor = rate ? convertMinor(account.balanceMinor, account.currency as CurrencyCode, base, rate) : null;
        if (baseMinor === null) missing.add(account.currency);
        else total += baseMinor;
        rows.push({ id: account.id, currency: account.currency, balanceMinor: account.balanceMinor, baseMinor });
      }
      const holdings = (await holdingsMinor(userId)) ?? 0;
      return {
        baseCurrency: base,
        totalMinor: total + holdings,
        accountsTotalMinor: total,
        holdingsMinor: holdings,
        accounts: rows,
        missingRates: [...missing],
      };
    },
  };
}

export type AccountService = ReturnType<typeof createAccountService>;
