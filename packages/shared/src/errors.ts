/** API hata gövdesi. `message` her zaman kullanıcıya gösterilebilir Türkçe metindir. */
export interface ApiErrorBody {
  statusCode: number;
  code: string;
  message: string;
  fieldErrors?: Record<string, string[]>;
  requestId?: string;
}

export const ERROR_CODES = {
  VALIDATION: 'VALIDATION_ERROR',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  CSRF: 'CSRF_INVALID',
  MFA_REQUIRED: 'MFA_REQUIRED',
  MFA_SETUP_REQUIRED: 'MFA_SETUP_REQUIRED',
  ACCOUNT_LOCKED: 'ACCOUNT_LOCKED',
  INTERNAL: 'INTERNAL_ERROR',
  NOT_CONFIGURED: 'INTEGRATION_NOT_CONFIGURED',
} as const;
