import type {
  Bill as BillDto,
  BillFrequency,
  BillInput,
  Debt as DebtDto,
  DebtInput,
  DebtKind,
  Gameya as GameyaDto,
  GameyaInput,
  Goal as GoalDto,
  GoalInput,
  GoalType,
  IncomeSource as IncomeDto,
  IncomeSourceInput,
  IncomeType,
  Plan,
  SinkingFund as SinkingFundDto,
  SinkingFundInput,
  SinkingPreset,
} from '@masrofy/shared';

import type { Bill, Debt, Gameya, Goal, IncomeSource, SinkingFund } from '../generated/prisma/client';
import { AppError } from '../lib/errors';
import { toDateOnly, toNumber, toNumberOrNull } from '../lib/money';
import type { PrismaClient } from '../lib/prisma';

/** One part of the plan (incomes, bills…): list, create, replace, delete — always for one user. */
export type Resource<Input, Dto> = {
  list(userId: string): Promise<Dto[]>;
  create(userId: string, input: Input): Promise<Dto>;
  replace(userId: string, id: string, input: Input): Promise<Dto>;
  remove(userId: string, id: string): Promise<void>;
};

type Store<Row> = {
  list(userId: string): Promise<Row[]>;
  find(userId: string, id: string): Promise<Row | null>;
  create(userId: string, data: unknown): Promise<Row>;
  update(id: string, data: unknown): Promise<Row>;
  remove(id: string): Promise<unknown>;
};

export function resource<Row, Input, Dto>(opts: {
  store: Store<Row>;
  toDto: (row: Row) => Dto;
  toData: (input: Input) => unknown;
  notFoundCode: string;
  /** Extra checks that need the database (e.g. the category exists). */
  check?: (userId: string, input: Input) => Promise<void>;
}): Resource<Input, Dto> {
  const owned = async (userId: string, id: string) => {
    const row = await opts.store.find(userId, id);
    if (!row) throw new AppError(404, opts.notFoundCode, 'Not found');
    return row;
  };
  return {
    async list(userId) {
      return (await opts.store.list(userId)).map(opts.toDto);
    },
    async create(userId, input) {
      await opts.check?.(userId, input);
      return opts.toDto(await opts.store.create(userId, opts.toData(input)));
    },
    async replace(userId, id, input) {
      await owned(userId, id);
      await opts.check?.(userId, input);
      return opts.toDto(await opts.store.update(id, opts.toData(input)));
    },
    async remove(userId, id) {
      await owned(userId, id);
      await opts.store.remove(id);
    },
  };
}

const dateOnly = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
const ordered = { orderBy: { createdAt: 'asc' as const } };

export function createPlanService(prisma: PrismaClient) {
  const incomes = resource<IncomeSource, IncomeSourceInput, IncomeDto>({
    notFoundCode: 'INCOME_NOT_FOUND',
    store: {
      list: (userId) => prisma.incomeSource.findMany({ where: { userId }, ...ordered }),
      find: (userId, id) => prisma.incomeSource.findFirst({ where: { id, userId } }),
      create: (userId, data) => prisma.incomeSource.create({ data: { ...(data as IncomeData), userId } }),
      update: (id, data) => prisma.incomeSource.update({ where: { id }, data: data as IncomeData }),
      remove: (id) => prisma.incomeSource.delete({ where: { id } }),
    },
    toData: (i) => ({ ...i, amountMinor: BigInt(i.amountMinor) }),
    toDto: (r) => ({
      id: r.id,
      name: r.name,
      type: r.type as IncomeType,
      amountMinor: toNumber(r.amountMinor),
      currency: r.currency,
      payDay: r.payDay,
      isVariable: r.isVariable,
      paidEarlyOnWeekend: r.paidEarlyOnWeekend,
    }),
  });

  const bills = resource<Bill, BillInput, BillDto>({
    notFoundCode: 'BILL_NOT_FOUND',
    store: {
      list: (userId) => prisma.bill.findMany({ where: { userId }, ...ordered }),
      find: (userId, id) => prisma.bill.findFirst({ where: { id, userId } }),
      create: (userId, data) => prisma.bill.create({ data: { ...(data as BillData), userId } }),
      update: (id, data) => prisma.bill.update({ where: { id }, data: data as BillData }),
      remove: (id) => prisma.bill.delete({ where: { id } }),
    },
    check: async (userId, input) => {
      const category = await prisma.category.findFirst({
        where: { id: input.categoryId, OR: [{ userId: null }, { userId }], kind: { in: ['bill', 'expense'] } },
      });
      if (!category) throw new AppError(400, 'INVALID_CATEGORY', 'Choose a bill or expense category');
      if (input.templateId && !(await prisma.billTemplate.findUnique({ where: { id: input.templateId } }))) {
        throw new AppError(400, 'INVALID_TEMPLATE', 'Unknown bill template');
      }
    },
    toData: (b) => ({
      ...b,
      provider: b.provider || null,
      amountMinor: BigInt(b.amountMinor),
      dueMonth: b.frequency === 'monthly' ? null : b.dueMonth,
    }),
    toDto: (r) => ({
      id: r.id,
      name: r.name,
      templateId: r.templateId,
      provider: r.provider,
      categoryId: r.categoryId,
      amountMinor: toNumber(r.amountMinor),
      frequency: r.frequency as BillFrequency,
      dueDay: r.dueDay,
      dueMonth: r.dueMonth,
      isPrepaid: r.isPrepaid,
      isActive: r.isActive,
    }),
  });

  const debts = resource<Debt, DebtInput, DebtDto>({
    notFoundCode: 'DEBT_NOT_FOUND',
    store: {
      list: (userId) => prisma.debt.findMany({ where: { userId }, ...ordered }),
      find: (userId, id) => prisma.debt.findFirst({ where: { id, userId } }),
      create: (userId, data) => prisma.debt.create({ data: { ...(data as DebtData), userId } }),
      update: (id, data) => prisma.debt.update({ where: { id }, data: data as DebtData }),
      remove: (id) => prisma.debt.delete({ where: { id } }),
    },
    toData: (d) => ({
      ...d,
      lender: d.lender || null,
      instalmentMinor: BigInt(d.instalmentMinor),
      remainingMinor: BigInt(d.remainingMinor),
      endDate: d.endDate ? toDateOnly(d.endDate) : null,
    }),
    toDto: (r) => ({
      id: r.id,
      name: r.name,
      lender: r.lender,
      kind: r.kind as DebtKind,
      instalmentMinor: toNumber(r.instalmentMinor),
      remainingMinor: toNumber(r.remainingMinor),
      dueDay: r.dueDay,
      endDate: dateOnly(r.endDate),
      interestRateBps: r.interestRateBps,
    }),
  });

  const gameyas = resource<Gameya, GameyaInput, GameyaDto>({
    notFoundCode: 'GAMEYA_NOT_FOUND',
    store: {
      list: (userId) => prisma.gameya.findMany({ where: { userId }, ...ordered }),
      find: (userId, id) => prisma.gameya.findFirst({ where: { id, userId } }),
      create: (userId, data) => prisma.gameya.create({ data: { ...(data as GameyaData), userId } }),
      update: (id, data) => prisma.gameya.update({ where: { id }, data: data as GameyaData }),
      remove: (id) => prisma.gameya.delete({ where: { id } }),
    },
    toData: (g) => ({ ...g, monthlyMinor: BigInt(g.monthlyMinor) }),
    toDto: (r) => ({
      id: r.id,
      name: r.name,
      membersCount: r.membersCount,
      monthlyMinor: toNumber(r.monthlyMinor),
      startMonth: r.startMonth,
      myTurnMonth: r.myTurnMonth,
    }),
  });

  const goals = resource<Goal, GoalInput, GoalDto>({
    notFoundCode: 'GOAL_NOT_FOUND',
    store: {
      list: (userId) => prisma.goal.findMany({ where: { userId }, ...ordered }),
      find: (userId, id) => prisma.goal.findFirst({ where: { id, userId } }),
      create: (userId, data) => prisma.goal.create({ data: { ...(data as GoalData), userId } }),
      update: (id, data) => prisma.goal.update({ where: { id }, data: data as GoalData }),
      remove: (id) => prisma.goal.delete({ where: { id } }),
    },
    toData: (g) => ({
      ...g,
      targetMinor: BigInt(g.targetMinor),
      autoSaveMinor: g.autoSaveMinor === null ? null : BigInt(g.autoSaveMinor),
      targetDate: g.targetDate ? toDateOnly(g.targetDate) : null,
    }),
    toDto: (r) => ({
      id: r.id,
      type: r.type as GoalType,
      name: r.name,
      targetMinor: toNumber(r.targetMinor),
      targetDate: dateOnly(r.targetDate),
      autoSaveMinor: toNumberOrNull(r.autoSaveMinor),
      isActive: r.isActive,
    }),
  });

  const sinkingFunds = resource<SinkingFund, SinkingFundInput, SinkingFundDto>({
    notFoundCode: 'SINKING_FUND_NOT_FOUND',
    store: {
      list: (userId) => prisma.sinkingFund.findMany({ where: { userId }, ...ordered }),
      find: (userId, id) => prisma.sinkingFund.findFirst({ where: { id, userId } }),
      create: (userId, data) => prisma.sinkingFund.create({ data: { ...(data as SinkingFundData), userId } }),
      update: (id, data) => prisma.sinkingFund.update({ where: { id }, data: data as SinkingFundData }),
      remove: (id) => prisma.sinkingFund.delete({ where: { id } }),
    },
    toData: (f) => ({ ...f, amountMinor: BigInt(f.amountMinor), dueDate: toDateOnly(f.dueDate) }),
    toDto: (r) => ({
      id: r.id,
      name: r.name,
      preset: r.preset as SinkingPreset,
      amountMinor: toNumber(r.amountMinor),
      dueDate: dateOnly(r.dueDate) ?? '',
      repeatsYearly: r.repeatsYearly,
      isActive: r.isActive,
    }),
  });

  return {
    incomes,
    bills,
    debts,
    gameyas,
    goals,
    sinkingFunds,
    async all(userId: string): Promise<Plan> {
      const [i, b, d, g, gl, sf] = await Promise.all([
        incomes.list(userId),
        bills.list(userId),
        debts.list(userId),
        gameyas.list(userId),
        goals.list(userId),
        sinkingFunds.list(userId),
      ]);
      return { incomes: i, bills: b, debts: d, gameyas: g, goals: gl, sinkingFunds: sf };
    },
  };
}

// The exact row shapes Prisma expects (without the user, which the store adds).
type IncomeData = Omit<IncomeSource, 'id' | 'userId' | 'createdAt'>;
type BillData = Omit<Bill, 'id' | 'userId' | 'createdAt'>;
type DebtData = Omit<Debt, 'id' | 'userId' | 'createdAt'>;
type GameyaData = Omit<Gameya, 'id' | 'userId' | 'createdAt'>;
type GoalData = Omit<Goal, 'id' | 'userId' | 'createdAt'>;
type SinkingFundData = Omit<SinkingFund, 'id' | 'userId' | 'createdAt'>;

export type PlanService = ReturnType<typeof createPlanService>;
