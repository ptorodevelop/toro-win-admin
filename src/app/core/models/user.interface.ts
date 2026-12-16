export type UserRole = 'admin' | 'seller';

export interface User {
  id: number;
  name: string;
  email: string;
  /** Sesiones guardadas antes de los roles no lo traen: se tratan como admin. */
  role?: UserRole;
  created_at?: string;
  updated_at?: string;
}
