import { HttpException } from '@nestjs/common';

export class AccountError extends HttpException {
  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors?: Record<string, string>,
    readonly retryAfter?: number,
  ) {
    super({ code, message, ...(fieldErrors ? { fieldErrors } : {}) }, status);
  }
}
export function invalid(fields: Record<string, string>): never {
  throw new AccountError(400, 'VALIDATION_ERROR', 'Check the highlighted fields.', fields);
}
export function unavailable(): never {
  throw new AccountError(
    503,
    'SERVICE_UNAVAILABLE',
    'The service is temporarily unavailable. Please try again.',
  );
}

export function emailExists() {
  return new AccountError(
    409,
    'EMAIL_EXISTS',
    'This email is already registered. Sign in instead.',
    { email: 'Use another email or sign in.' },
  );
}
