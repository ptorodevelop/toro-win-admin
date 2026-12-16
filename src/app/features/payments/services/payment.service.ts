import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { PageInfo } from '../../../shared/components/paginator/paginator.component';

export type ReviewStatus = 'in_review' | 'paid' | 'rejected';

export interface PaymentReview {
  id: number;
  code: string;
  status: ReviewStatus;
  amount: number;
  discount_percent: number;
  raffle: string | null;
  envelope: string | null;
  tickets: string[];
  buyer: { name: string; email: string; phone: string; document: string };
  proof: { id: number; payment_method: string | null; uploaded_at: string; is_duplicate: boolean; duplicate_order_id: number | null } | null;
  review_due_at: string | null;
  is_overdue: boolean;
  reviewed_at: string | null;
  reviewer: string | null;
  rejection_reason: string | null;
}

export interface PaymentMethod {
  type: 'bre_b' | 'nequi' | 'daviplata' | 'bank' | 'other';
  name: string;
  account_type: string;
  account_number: string;
  holder: string;
  active: boolean;
}

export interface PaymentSettings {
  provider: 'manual' | 'wompi';
  review_hours: number;
  review_whatsapp: string | null;
  reservation_minutes: number;
  methods: PaymentMethod[];
}

@Injectable({ providedIn: 'root' })
export class PaymentService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/admin`;

  /** Una página de la bandeja (20/50/100), con búsqueda por código, nombre, correo o celular. */
  getReviews(query: { status: ReviewStatus; orderId?: number | null; page: number; perPage: number; search: string }): Observable<{ items: PaymentReview[]; pagination: PageInfo; pending: number }> {
    let params = new HttpParams().set('status', query.status).set('page', query.page).set('per_page', query.perPage);
    if (query.orderId) params = params.set('order', query.orderId);
    if (query.search.trim()) params = params.set('search', query.search.trim());
    return this.http.get<any>(`${this.baseUrl}/payment-reviews`, { params }).pipe(
      map(res => ({
        items: res.data.data,
        pagination: { current_page: res.data.current_page, last_page: res.data.last_page, per_page: res.data.per_page, total: res.data.total },
        pending: res.counts?.in_review ?? 0,
      }))
    );
  }

  /** La foto viaja con el token (no se puede usar <img src> directo). */
  getProofImage(proofId: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/payment-proofs/${proofId}`, { responseType: 'blob' });
  }

  approve(orderId: number): Observable<PaymentReview> {
    return this.http.post<any>(`${this.baseUrl}/payment-reviews/${orderId}/approve`, {}).pipe(map(res => res.data));
  }

  reject(orderId: number, reason: string): Observable<PaymentReview> {
    return this.http.post<any>(`${this.baseUrl}/payment-reviews/${orderId}/reject`, { reason }).pipe(map(res => res.data));
  }

  getSettings(): Observable<PaymentSettings> {
    return this.http.get<any>(`${this.baseUrl}/payment-settings`).pipe(map(res => res.data));
  }

  updateSettings(settings: Partial<PaymentSettings>): Observable<PaymentSettings> {
    return this.http.put<any>(`${this.baseUrl}/payment-settings`, settings).pipe(map(res => res.data));
  }
}
