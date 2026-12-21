import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';

import type { Env } from './config/env';
import { createGoogleVerifier, type GoogleVerifier } from './lib/google';
import type { PrismaClient } from './lib/prisma';
import { errorHandler, notFound } from './middleware/error-handler';
import { requireAuth } from './middleware/require-auth';
import { accountsRouter, netWorthRouter } from './routes/accounts';
import { authRouter } from './routes/auth';
import { fxRatesRouter } from './routes/fx-rates';
import { healthRouter } from './routes/health';
import { meRouter } from './routes/me';
import { referenceRouter } from './routes/reference';
import { transactionsRouter } from './routes/transactions';
import { createAccountService } from './services/account-service';
import { createAuthService } from './services/auth-service';
import { createFxService } from './services/fx-service';
import { createTransactionService } from './services/transaction-service';

type AppDeps = {
  env: Env;
  prisma: PrismaClient;
  /** Tests pass a fake; otherwise built from GOOGLE_CLIENT_IDS. */
  googleVerifier?: GoogleVerifier | null;
};

/** Builds the Express app without starting it, so tests can call it directly. */
export function createApp({ env, prisma, googleVerifier }: AppDeps): Express {
  const app = express();
  const verifier = googleVerifier === undefined ? createGoogleVerifier(env.GOOGLE_CLIENT_IDS) : googleVerifier;
  const auth = createAuthService({ prisma, env, googleVerifier: verifier });
  const authenticated = requireAuth(env.JWT_ACCESS_SECRET);
  const fx = createFxService(prisma);
  const accounts = createAccountService(prisma, fx);
  const transactions = createTransactionService(prisma, accounts);

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS }));
  app.use(express.json({ limit: '100kb' }));

  app.use('/health', healthRouter(prisma));
  app.use('/auth', authRouter({ auth, rateLimitPerWindow: env.NODE_ENV === 'test' ? 1000 : 20 }));
  app.use('/me', authenticated, meRouter(auth));
  app.use('/reference', authenticated, referenceRouter(prisma));
  app.use('/accounts', authenticated, accountsRouter(accounts));
  app.use('/net-worth', authenticated, netWorthRouter(accounts));
  app.use('/transactions', authenticated, transactionsRouter(transactions));
  app.use('/fx-rates', authenticated, fxRatesRouter(fx));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
