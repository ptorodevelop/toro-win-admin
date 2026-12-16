import { User } from './user.interface';

export interface AuthResponse {
  user: User;
  token?: string;
  access_token?: string;
  /** Hasta cuándo sirve el token (12 h vendedor, 7 días admin). */
  expires_at?: string;
}
