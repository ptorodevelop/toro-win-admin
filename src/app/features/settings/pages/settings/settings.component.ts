import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PaymentSettingsComponent } from '../../../payments/pages/payment-settings/payment-settings.component';
import { SessionSettingsComponent } from '../../components/session-settings/session-settings.component';
import { ReservationSettingsComponent } from '../../components/reservation-settings/reservation-settings.component';

type SettingsTab = 'payments' | 'sales' | 'sessions';
const TABS: SettingsTab[] = ['payments', 'sales', 'sessions'];

/**
 * Todos los ajustes del sistema en un solo lugar. Cada sección es un tab;
 * el tab va en la URL (/settings?tab=sessions) para poder enlazarlo.
 */
@Component({
  selector: 'app-settings',
  imports: [PaymentSettingsComponent, ReservationSettingsComponent, SessionSettingsComponent],
  template: `
    <div class="space-y-8 max-w-4xl">
      <div>
        <h2 class="text-3xl font-black tracking-tighter uppercase text-slate-100">Configu<span class="text-indigo-400">ración</span></h2>
        <p class="text-slate-400 text-sm font-medium mt-2">Ajustes generales del sistema.</p>
      </div>

      <div class="flex flex-wrap gap-2" role="tablist">
        @for (t of tabs; track t.key) {
          <button type="button" role="tab" [attr.aria-selected]="tab() === t.key" (click)="select(t.key)"
            class="px-5 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest border transition-all"
            [class]="tab() === t.key ? 'bg-indigo-600 text-white border-indigo-500' : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'">
            <i [class]="t.icon + ' mr-1'"></i> {{ t.label }}
          </button>
        }
      </div>

      @switch (tab()) {
        @case ('payments') { <app-payment-settings /> }
        @case ('sales') { <app-reservation-settings /> }
        @case ('sessions') { <app-session-settings /> }
      }
    </div>
  `,
})
export class SettingsComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly tabs: { key: SettingsTab; label: string; icon: string }[] = [
    { key: 'payments', label: 'Pagos', icon: 'fa-solid fa-credit-card' },
    { key: 'sales', label: 'Ventas', icon: 'fa-solid fa-ticket' },
    { key: 'sessions', label: 'Sesiones', icon: 'fa-solid fa-clock' },
  ];

  readonly tab = signal<SettingsTab>(this.initialTab());

  private initialTab(): SettingsTab {
    const t = this.route.snapshot.queryParamMap.get('tab') as SettingsTab;
    return TABS.includes(t) ? t : 'payments';
  }

  select(tab: SettingsTab): void {
    this.tab.set(tab);
    this.router.navigate([], { queryParams: { tab }, replaceUrl: true });
  }
}
