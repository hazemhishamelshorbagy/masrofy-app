import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';

import type { Env } from './config/env';
import { createGoogleVerifier, type GoogleVerifier } from './lib/google';
import type { PrismaClient } from './lib/prisma';
import type { Clock } from './lib/time';
import { limitRequests } from './lib/rate-limit';
import { errorHandler, notFound } from './middleware/error-handler';
import { requireAuth } from './middleware/require-auth';
import { accountsRouter, netWorthRouter } from './routes/accounts';
import { analyticsRouter, budgetsRouter, upcomingBillsRouter } from './routes/analytics';
import { authRouter } from './routes/auth';
import { dashboardRouter, onboardingRouter } from './routes/dashboard';
import { fxRatesRouter } from './routes/fx-rates';
import { healthRouter } from './routes/health';
import { meRouter } from './routes/me';
import { planRouter, planRouters } from './routes/plan';
import { referenceRouter } from './routes/reference';
import {
  contributionsRouter,
  debtPaymentRouter,
  debtPaymentsRouter,
  potRouter,
  savingsRouter,
} from './routes/savings';
import { zakatRouter } from './routes/zakat';
import { chancesRouter } from './routes/chances';
import { alertsRouter } from './routes/alerts';
import { holdingsRouter } from './routes/holdings';
import { investRouter } from './routes/invest';
import { transactionsRouter } from './routes/transactions';
import { createAccountService } from './services/account-service';
import { createAnalyticsService } from './services/analytics-service';
import { createAuthService } from './services/auth-service';
import { createBudgetService } from './services/budget-service';
import { createDebtPaymentService } from './services/debt-payment-service';
import { createDashboardService } from './services/dashboard-service';
import { createFxService } from './services/fx-service';
import { createPlanService } from './services/plan-service';
import { createSavingsService } from './services/savings-service';
import { createZakatService } from './services/zakat-service';
import { createChancesService } from './services/chances-service';
import { createAlertsService } from './services/alerts-service';
import { createHoldingsService } from './services/holdings-service';
import { createInvestService } from './services/invest-service';
import { createMyDataService } from './services/my-data-service';
import { createTransactionService } from './services/transaction-service';

type AppDeps = {
  env: Env;
  prisma: PrismaClient;
  /** Tests pass a fake; otherwise built from GOOGLE_CLIENT_IDS. */
  googleVerifier?: GoogleVerifier | null;
  /** "Now". Tests pass a fixed date so "safe to spend today" is predictable. */
  clock?: Clock;
};

/** Builds the Express app without starting it, so tests can call it directly. */
export function createApp({ env, prisma, googleVerifier, clock = () => new Date() }: AppDeps): Express {
  const app = express();
  const verifier = googleVerifier === undefined ? createGoogleVerifier(env.GOOGLE_CLIENT_IDS) : googleVerifier;
  const auth = createAuthService({ prisma, env, googleVerifier: verifier });
  const authenticated = requireAuth(env.JWT_ACCESS_SECRET);
  const fx = createFxService(prisma);
  const holdings = createHoldingsService({ prisma, fx, clock });
  const alerts = createAlertsService({ prisma, clock });
  const myData = createMyDataService({ prisma, clock });
  const accounts = createAccountService(prisma, fx, holdings.netWorthMinor);
  const transactions = createTransactionService(prisma, accounts);
  const plan = createPlanService(prisma);
  const savings = createSavingsService({ prisma, plan, clock });
  const debtPayments = createDebtPaymentService({ prisma, transactions, clock });
  const zakat = createZakatService({ prisma, accounts, fx, plan, transactions, holdings, clock });
  const dashboard = createDashboardService({ prisma, accounts, fx, plan, savings, clock });
  const analytics = createAnalyticsService(prisma, clock);
  const budgets = createBudgetService(prisma, analytics);
  const invest = createInvestService({ prisma, analytics, dashboard, savings, clock });
  const chances = createChancesService({ prisma, analytics, budgets, dashboard, plan, savings, zakat, invest, clock });
  const planRoutes = planRouters(plan);

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS }));
  app.use(express.json({ limit: '100kb' }));
  const testing = env.NODE_ENV === 'test';
  // A ceiling for any one address: far above what a person tapping the app needs.
  app.use(limitRequests({ minutes: 1, limit: 300, relaxed: testing }));

  app.use('/health', healthRouter(prisma));
  app.use('/auth', authRouter({ auth, rateLimitPerWindow: testing ? 1000 : 20 }));
  app.use('/me', authenticated, meRouter(auth, myData, clock, testing));
  app.use('/reference', authenticated, referenceRouter(prisma));
  app.use('/accounts', authenticated, accountsRouter(accounts));
  app.use('/net-worth', authenticated, netWorthRouter(accounts));
  app.use('/transactions', authenticated, transactionsRouter(transactions, budgets));
  app.use('/fx-rates', authenticated, fxRatesRouter(fx));
  app.use('/plan', authenticated, planRouter(plan));
  app.use('/income-sources', authenticated, planRoutes.incomes);
  app.use('/bills', authenticated, upcomingBillsRouter(plan, clock), planRoutes.bills);
  app.use('/debts', authenticated, debtPaymentsRouter(debtPayments), planRoutes.debts);
  app.use('/debt-payments', authenticated, debtPaymentRouter(debtPayments));
  app.use('/gameyas', authenticated, planRoutes.gameyas);
  app.use('/goals', authenticated, potRouter(savings, 'goal'), planRoutes.goals);
  app.use('/sinking-funds', authenticated, potRouter(savings, 'fund'), planRoutes.sinkingFunds);
  app.use('/contributions', authenticated, contributionsRouter(savings));
  app.use('/savings', authenticated, savingsRouter(savings));
  app.use('/zakat', authenticated, zakatRouter(zakat));
  app.use('/chances', authenticated, chancesRouter(chances));
  app.use('/invest', authenticated, investRouter(invest));
  app.use('/holdings', authenticated, holdingsRouter(holdings));
  app.use('/alerts', authenticated, alertsRouter(alerts));
  app.use('/dashboard', authenticated, dashboardRouter(dashboard));
  app.use('/onboarding', authenticated, onboardingRouter(dashboard));
  app.use('/analytics', authenticated, analyticsRouter(analytics));
  app.use('/budgets', authenticated, budgetsRouter(budgets));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
