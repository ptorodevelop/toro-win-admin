import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { PageInfo } from '../../../shared/components/paginator/paginator.component';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';

export type MarketingConsent = 'accepted' | 'declined' | 'not_asked';
export type CampaignBlocker = 'opted_out' | 'declined_consent' | 'already_notified';
export type CampaignStatus = 'queued' | 'sent' | 'failed' | 'undeliverable' | 'skipped_opt_out';

export interface Customer {
  phone: string;
  name: string;
  email: string;
  purchases: number;
  total_spent: number;
  last_purchase_at: string;
  marketing_consent: MarketingConsent;
  opted_out: boolean;
  campaign_status: CampaignStatus | null;
  campaign_blocker: CampaignBlocker | null;
}

export interface ActiveCampaign {
  id: number;
  name: string;
  message_preview: string;
}

export interface CustomerOverview {
  customers: Customer[];
  /** La API manda solo una página (20 por defecto). */
  pagination: PageInfo;
  campaign: ActiveCampaign | null;
  limits: { max_recipients: number; min_seconds_between_messages: number; max_seconds_between_messages: number };
}

export interface AnnouncementResult {
  queued: number;
  skipped: Record<string, number>;
  finishes_at: string | null;
}

@Injectable({ providedIn: 'root' })
export class CustomerService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/admin/customers`;

  getOverview(query: { page: number; perPage: number; search: string }): Observable<CustomerOverview> {
    let params = new HttpParams().set('page', query.page).set('per_page', query.perPage);
    if (query.search.trim()) params = params.set('search', query.search.trim());

    return this.http.get<{ data: CustomerOverview }>(this.baseUrl, { params }).pipe(map(res => res.data));
  }

  /** Teléfonos que pueden recibir el aviso, en todas las páginas (máximo una tanda). */
  getReachablePhones(search: string): Observable<string[]> {
    const params = search.trim() ? new HttpParams().set('search', search.trim()) : undefined;
    return this.http.get<{ data: { phones: string[] } }>(`${this.baseUrl}/reachable-phones`, { params }).pipe(map(res => res.data.phones));
  }

  announceActiveCampaign(phones: string[]): Observable<{ message: string; data: AnnouncementResult }> {
    return this.http.post<{ message: string; data: AnnouncementResult }>(`${this.baseUrl}/announce-active-campaign`, { phones });
  }

  setOptOut(phone: string, optedOut: boolean): Observable<unknown> {
    return this.http.put(`${this.baseUrl}/${encodeURIComponent(phone)}/opt-out`, { opted_out: optedOut });
  }
}
