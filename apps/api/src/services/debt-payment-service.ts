import type { DebtPayment, DebtPaymentInput } from '@masrofy/shared';

import type { DebtPayment as Row } from '../generated/prisma/client';
import { AppError } from '../lib/errors';
import { toNumber } from '../lib/money';
import type { PrismaClient } from '../lib/prisma';
import type { Clock } from '../lib/time';
import type { TransactionService } from './transaction-service';

const toDto = (r: Row): DebtPayment => ({
  id: r.id,
  debtId: r.debtId,
  amountMinor: toNumber(r.amountMinor),
  occurredAt: r.occurredAt.toISOString(),
  transactionId: r.transactionId,
});

/** Paying a debt: lowers what is left. Optionally also records the money leaving an account. */
export function createDebtPaymentService(deps: { prisma: PrismaClient; transactions: TransactionService; clock: Clock }) {
  const { prisma, transactions, clock } = deps;

  async function ownedDebt(userId: string, id: string) {
    const debt = await prisma.debt.findFirst({ where: { id, userId } });
    if (!debt) throw new AppError(404, 'DEBT_NOT_FOUND', 'Not found');
    return debt;
  }

  return {
    async list(userId: string, debtId: string): Promise<DebtPayment[]> {
      await ownedDebt(userId, debtId);
      const rows = await prisma.debtPayment.findMany({ where: { debtId }, orderBy: { occurredAt: 'desc' } });
      return rows.map(toDto);
    },

    async create(userId: string, debtId: string, input: DebtPaymentInput) {
      const debt = await ownedDebt(userId, debtId);
      if (BigInt(input.amountMinor) > debt.remainingMinor) {
        throw new AppError(400, 'PAYMENT_TOO_LARGE', 'That’s more than what is left on this debt');
      }
      if (input.accountId && debt.kind === 'credit_card') {
        // Card purchases were already counted when they happened; paying the card is a transfer.
        throw new AppError(400, 'CARD_PAYMENT_IS_TRANSFER', 'Record a credit card payment as a transfer to the card');
      }
      const occurredAt = input.occurredAt ?? clock().toISOString();
      const expense = input.accountId
        ? await transactions.create(userId, {
            type: 'expense',
            accountId: input.accountId,
            amountMinor: input.amountMinor,
            categoryId: 'installments',
            merchant: debt.name,
            occurredAt,
          })
        : null;
      try {
        const [payment, updated] = await prisma.$transaction([
          prisma.debtPayment.create({
            data: {
              userId,
              debtId,
              amountMinor: BigInt(input.amountMinor),
              occurredAt: new Date(occurredAt),
              transactionId: expense?.id ?? null,
            },
          }),
          prisma.debt.update({
            where: { id: debtId },
            data: { remainingMinor: { decrement: BigInt(input.amountMinor) } },
          }),
        ]);
        return { payment: toDto(payment), remainingMinor: toNumber(updated.remainingMinor) };
      } catch (error) {
        if (expense) await transactions.remove(userId, expense.id);
        throw error;
      }
    },

    /** Undo a payment: the amount goes back on the debt, and its expense (if any) is deleted. */
    async remove(userId: string, paymentId: string) {
      const payment = await prisma.debtPayment.findFirst({ where: { id: paymentId, userId } });
      if (!payment) throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Not found');
      await prisma.$transaction([
        prisma.debtPayment.delete({ where: { id: paymentId } }),
        prisma.debt.update({
          where: { id: payment.debtId },
          data: { remainingMinor: { increment: payment.amountMinor } },
        }),
        ...(payment.transactionId ? [prisma.transaction.deleteMany({ where: { id: payment.transactionId, userId } })] : []),
      ]);
    },
  };
}

export type DebtPaymentService = ReturnType<typeof createDebtPaymentService>;
