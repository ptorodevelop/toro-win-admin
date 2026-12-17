import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface ReservationSettings {
  max_numbers: number;
}

/** Máximo de números por compra (tabla configurations). */
@Injectable({ providedIn: 'root' })
export class ReservationSettingsService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/admin/reservation-settings`;

  get(): Observable<ReservationSettings> {
    return this.http.get<{ data: ReservationSettings }>(this.url).pipe(map(r => r.data));
  }

  save(settings: ReservationSettings): Observable<{ message: string; data: ReservationSettings }> {
    return this.http.put<{ message: string; data: ReservationSettings }>(this.url, settings);
  }
}
