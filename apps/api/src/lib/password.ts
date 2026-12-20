import bcrypt from 'bcryptjs';

const COST = 12;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, COST);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/** A real hash of a random string, used to spend the same time when the email does not exist. */
export const DUMMY_HASH = bcrypt.hashSync('masrofy-timing-guard', COST);
