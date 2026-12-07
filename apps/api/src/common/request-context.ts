import type { Request } from 'express';
import type { Role } from '@odak/shared';

export interface AuthUser {
  id: string;
  sessionId: string;
  roles: Role[];
  mfaVerified: boolean;
}

export interface AppRequest extends Request {
  requestId: string;
  user?: AuthUser;
}
