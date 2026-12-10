import { ERROR_TYPE } from '@core/errors/models/error-type';
import { RubicError } from '../rubic-error';
import { RubicAny } from '@app/shared/models/utility-types/rubic-any';

/**
 * rubic-api codes for POST /routes/omniston/registerOrder:
 * 3012 - signed order has expired, 3013 - order is unknown (no longer stored)
 */
const OMNISTON_ORDER_EXPIRED_CODES = [3012, 3013];

export function isOmnistonOrderExpiredError(err: RubicAny): boolean {
  const body = err?.error;
  const code: number | undefined = body?.code ?? body?.error?.code;
  if (OMNISTON_ORDER_EXPIRED_CODES.includes(code)) {
    return true;
  }

  const reason: string = String(body?.reason ?? body?.error?.reason ?? body?.message ?? '');
  return reason.includes('Order has expired') || reason.includes('is not found');
}

export class OmnistonOrderExpiredError extends RubicError<ERROR_TYPE.TEXT> {
  constructor() {
    super('The order has expired. Please request a new quote.');
    Object.setPrototypeOf(this, OmnistonOrderExpiredError.prototype);
  }
}
