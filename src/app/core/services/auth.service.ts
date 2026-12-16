import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, catchError, finalize, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthResponse } from '../models/auth-response.interface';
import { User, UserRole } from '../models/user.interface';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  
  private userSubject = new BehaviorSubject<User | null>(null);
  public user$ = this.userSubject.asObservable();

  constructor() {
    this.checkInitialAuthState();
  }

  private checkInitialAuthState(): void {
    const token = localStorage.getItem('token');
    const userString = localStorage.getItem('user');
    
    if (token) {
      if (userString && userString !== 'undefined') {
        try {
          this.userSubject.next(JSON.parse(userString));
        } catch (e) {
          console.error('Error parsing user from localStorage:', e);
        }
      }
      // If there is a token, the user is authenticated. 
      // Do not logout just because the user info is missing.
    } else {
      // Clean up any potential corrupted state if token is missing
      if (userString) {
        this.clearSession();
      }
    }
  }

  login(credentials: { email: string; password: string }): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${environment.apiUrl}/login`, credentials).pipe(
      tap(response => {
        const tokenToSave = response.token || response.access_token;
        if (tokenToSave) {
          localStorage.setItem('token', tokenToSave);
          localStorage.setItem('user', JSON.stringify(response.user));
          if (response.expires_at) localStorage.setItem('token_expires_at', response.expires_at);
          this.userSubject.next(response.user);
        } else {
          console.warn('[Auth Service] Login successful but no token or access_token found in response:', response);
        }
      })
    );
  }

  /** "Cerrar sesión": invalida el token en el servidor y limpia el navegador. */
  logout(): Observable<unknown> {
    const done = () => this.clearSession();

    if (!this.getToken()) {
      done();
      return of(null);
    }

    // Aunque la API no responda (sin red), la sesión local se cierra igual.
    return this.http.post(`${environment.apiUrl}/logout`, {}).pipe(
      catchError(() => of(null)),
      finalize(done),
    );
  }

  /** Borra la sesión solo en el navegador (cuando la API ya dijo que el token no sirve). */
  clearSession(): void {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('token_expires_at');
    this.userSubject.next(null);
  }

  isAuthenticated(): boolean {
    if (!localStorage.getItem('token')) return false;

    // Si ya pasó la hora de vencimiento, ni se intenta: se pide entrar de nuevo.
    const expiresAt = localStorage.getItem('token_expires_at');
    if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
      this.clearSession();
      return false;
    }

    return true;
  }

  getToken(): string | null {
    return localStorage.getItem('token');
  }

  role(): UserRole {
    return this.userSubject.value?.role ?? 'admin';
  }

  isSeller(): boolean {
    return this.role() === 'seller';
  }

  homePath(): string {
    return this.isSeller() ? '/sell' : '/dashboard';
  }
}
