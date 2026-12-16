import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { PageInfo } from '../../../shared/components/paginator/paginator.component';

// ── Admin ────────────────────────────────────────────────────────────────

export interface Seller {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  is_active: boolean;
  paid_sales_count?: number;
  created_at: string;
}

export interface SellerForm {
  name: string;
  email: string;
  phone: string;
  password: string;
  is_active: boolean;
}

export interface SellerReportRow {
  seller: { id: number; name: string; is_active: boolean };
  raffle: { id: number; name: string; status: string };
  sales: number;
  numbers_sold: number;
  total_sold: number;
  cash_total: number;
  transfer_total: number;
  cash_to_settle: number;
  cash_to_settle_count: number;
  in_review: number;
  in_review_total: number;
  rejected: number;
}

export interface SellerReport {
  rows: SellerReportRow[];
  /** La tabla llega paginada; los totales son de todo el filtro. */
  pagination: PageInfo;
  totals: { numbers_sold: number; total_sold: number; cash_to_settle: number; in_review: number };
}

/** Horas que dura la sesión de cada rol (tabla configurations). */
export interface SessionSettings {
  admin_hours: number;
  seller_hours: number;
}

// ── Vendedor ─────────────────────────────────────────────────────────────

export type SalePaymentMethod = 'cash' | 'transfer';

export interface SaleContext {
  raffle: {
    id: number;
    name: string;
    ticket_price: number;
    number_from: number;
    number_to: number;
    digits: number;
    draw_at: string | null;
  } | null;
  envelopes: { id: number; name: string; min_tickets: number; discount_percent: number; unit_price: number }[];
  transfer_methods: string[];
}

export interface Sale {
  id: number;
  code: string;
  status: 'paid' | 'in_review' | 'rejected' | 'pending' | 'expired';
  payment_method: SalePaymentMethod | null;
  amount: number;
  raffle: string;
  envelope: string | null;
  tickets: string[];
  buyer: { name: string; phone: string; email: string | null };
  rejection_reason: string | null;
  cash_settled_at: string | null;
  created_at: string;
}

export interface Paginated<T> {
  data: T[];
  current_page: number;
  last_page: number;
  total: number;
}

@Injectable({ providedIn: 'root' })
export class SellerService {
  private readonly http = inject(HttpClient);
  private readonly admin = `${environment.apiUrl}/admin/sellers`;
  private readonly seller = `${environment.apiUrl}/seller`;

  // Admin
  list(): Observable<Seller[]> {
    return this.http.get<{ data: Seller[] }>(this.admin).pipe(map(r => r.data));
  }

  create(form: SellerForm): Observable<Seller> {
    return this.http.post<{ data: Seller }>(this.admin, form).pipe(map(r => r.data));
  }

  update(id: number, form: Partial<SellerForm>): Observable<Seller> {
    return this.http.put<{ data: Seller }>(`${this.admin}/${id}`, form).pipe(map(r => r.data));
  }

  report(filters: { raffle_id?: string; seller_id?: string; from?: string; to?: string; page?: number; per_page?: number }): Observable<SellerReport> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([k, v]) => { if (v) params = params.set(k, String(v)); });
    return this.http.get<{ data: SellerReport }>(`${this.admin}/report`, { params }).pipe(map(r => r.data));
  }

  /** El reporte en Excel, con los mismos filtros de la pantalla. */
  exportReport(filters: { raffle_id?: string; seller_id?: string; from?: string; to?: string }): Observable<Blob> {
    let params = new HttpParams();
    Object.entries(filters).forEach(([k, v]) => { if (v) params = params.set(k, v); });
    return this.http.get(`${this.admin}/report/export`, { params, responseType: 'blob' });
  }

  sessionSettings(): Observable<SessionSettings> {
    return this.http.get<{ data: SessionSettings }>(`${environment.apiUrl}/admin/session-settings`).pipe(map(r => r.data));
  }

  saveSessionSettings(settings: SessionSettings): Observable<{ message: string; data: SessionSettings }> {
    return this.http.put<{ message: string; data: SessionSettings }>(`${environment.apiUrl}/admin/session-settings`, settings);
  }

  settleCash(sellerId: number, raffleId?: number): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.admin}/${sellerId}/settle-cash`, { raffle_id: raffleId ?? null });
  }

  // Vendedor
  context(): Observable<SaleContext> {
    return this.http.get<{ data: SaleContext }>(`${this.seller}/context`).pipe(map(r => r.data));
  }

  check(numbers: number[]): Observable<{ available: number[]; unavailable: number[] }> {
    return this.http
      .get<{ data: { available: number[]; unavailable: number[] } }>(`${this.seller}/tickets/check`, { params: { numbers: numbers.join(',') } })
      .pipe(map(r => r.data));
  }

  /** N números libres al azar, sin los que ya están en el formulario. No aparta nada. */
  random(count: number, exclude: number[]): Observable<{ message: string; numbers: number[] }> {
    return this.http
      .get<{ message: string; data: { numbers: number[] } }>(`${this.seller}/tickets/random`, { params: { count, exclude: exclude.join(',') } })
      .pipe(map(r => ({ message: r.message, numbers: r.data.numbers })));
  }

  sell(data: FormData): Observable<{ message: string; data: Sale }> {
    return this.http.post<{ message: string; data: Sale }>(`${this.seller}/sales`, data);
  }

  mySales(page = 1): Observable<Paginated<Sale>> {
    return this.http.get<{ data: Paginated<Sale> }>(`${this.seller}/sales`, { params: { page } }).pipe(map(r => r.data));
  }
}
