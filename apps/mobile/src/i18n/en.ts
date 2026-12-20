/** English strings. Arabic (ar.ts) will copy these keys later. */
export const en = {
  common: {
    appName: 'Masrofy',
    loading: 'Loading…',
    or: 'or',
    comingSoon: 'Coming soon',
    somethingWrong: 'Something went wrong. Please try again.',
    networkError: 'Can’t reach the server. Check your connection.',
  },
  auth: {
    welcomeTitle: 'Welcome back',
    welcomeSubtitle: 'Know what’s safe to spend today.',
    createTitle: 'Create your account',
    createSubtitle: 'Start planning your money in minutes.',
    name: 'Full name',
    email: 'Email',
    password: 'Password',
    signIn: 'Sign in',
    signUp: 'Create account',
    signOut: 'Sign out',
    continueWithGoogle: 'Continue with Google',
    noAccount: 'New to Masrofy?',
    haveAccount: 'Already have an account?',
    goToSignUp: 'Create an account',
    goToSignIn: 'Sign in instead',
    passwordHint: 'At least 8 characters, with a letter and a number.',
    errors: {
      INVALID_CREDENTIALS: 'Email or password is incorrect.',
      EMAIL_TAKEN: 'An account with this email already exists.',
      TOO_MANY_REQUESTS: 'Too many attempts. Please wait a few minutes.',
      GOOGLE_FAILED: 'Google sign-in didn’t work. Please try again.',
      invalidEmail: 'Enter a valid email.',
      required: 'This field is required.',
      weakPassword: 'At least 8 characters, with a letter and a number.',
    },
  },
  tabs: {
    home: 'Home',
    spending: 'Spending',
    chances: 'Chances',
    goals: 'Goals',
    more: 'More',
  },
  home: {
    greeting: 'Hi, {{name}}',
    safeToSpend: 'Safe to spend today',
    setupHint: 'Add your income and bills to see your daily amount.',
  },
  spending: { title: 'Spending', empty: 'Your expenses and budgets will appear here.' },
  chances: {
    title: 'Chances',
    empty: 'Money chances — gold, dollar, certificates, crypto and savings tips — will appear here.',
    disclaimer: 'Information only, not financial advice.',
  },
  goals: { title: 'Goals', empty: 'Save for a car, a wedding, Hajj or an emergency fund.' },
  more: {
    title: 'More',
    signedInAs: 'Signed in as {{email}}',
    version: 'Version {{version}}',
  },
} as const;

type DeepStringify<T> = { [K in keyof T]: T[K] extends string ? string : DeepStringify<T[K]> };
export type Translations = DeepStringify<typeof en>;
