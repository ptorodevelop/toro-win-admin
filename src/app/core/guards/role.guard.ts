import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { UserRole } from '../models/user.interface';
import { AuthService } from '../services/auth.service';

/** Deja entrar solo al rol indicado; a los demás los manda a su página de inicio. */
export const roleGuard = (role: UserRole): CanActivateFn => () => {
  const auth = inject(AuthService);
  return auth.role() === role ? true : inject(Router).parseUrl(auth.homePath());
};

/** "/" lleva a cada uno a su inicio: el admin al cuadro de mando, el vendedor a vender. */
export const homeRedirectGuard: CanActivateFn = () => inject(Router).parseUrl(inject(AuthService).homePath());
