/** An error we expect and can show to the client (wrong password, not found...). */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const unauthorized = (message = 'Not signed in') => new AppError(401, 'UNAUTHORIZED', message);
