import { inject } from '@angular/core';
import { HttpRequest, HttpHandlerFn, HttpEvent, HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req: HttpRequest<unknown>, next: HttpHandlerFn): Observable<HttpEvent<unknown>> => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const token = authService.getToken();

  // Rutas autenticadas (admin, vendedor, /me y /logout): se envía el token de Sanctum.
  const isPrivate = /\/api\/(admin|seller)\b|\/api\/(me|logout)$/.test(req.url);

  let headers = req.headers.set('Accept', 'application/json');
  if (token && isPrivate) {
    headers = headers.set('Authorization', `Bearer ${token}`);
  }

  return next(req.clone({ headers })).pipe(
    catchError((error: HttpErrorResponse) => {
      // 401 en una ruta privada = la sesión ya no sirve: venció, se cerró desde otro
      // dispositivo o el usuario fue desactivado. Se limpia y se vuelve al login con el motivo.
      if (error.status === 401 && isPrivate && !req.url.endsWith('/logout')) {
        authService.clearSession();
        const reason = /desactivado/i.test(error.error?.message ?? '') ? 'disabled' : 'expired';
        router.navigate(['/login'], { queryParams: { reason } });
      }

      return throwError(() => error);
    }),
  );
};
