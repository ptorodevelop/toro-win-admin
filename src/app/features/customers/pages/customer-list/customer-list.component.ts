import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ActiveCampaign, CampaignBlocker, CampaignStatus, Customer, CustomerOverview, CustomerService, MarketingConsent,
} from '../../services/customer.service';

const CONSENT_LABELS: Record<MarketingConsent, string> = {
  accepted: 'Aceptó avisos',
  declined: 'No aceptó avisos',
  not_asked: 'Compró antes de la casilla',
};

const BLOCKER_LABELS: Record<CampaignBlocker | 'not_a_customer', string> = {
  opted_out: 'pidieron no recibir avisos',
  declined_consent: 'no aceptaron avisos al comprar',
  already_notified: 'ya fueron avisados de esta campaña',
  not_a_customer: 'ya no aparecen como clientes',
};

const STATUS_LABELS: Record<CampaignStatus, string> = {
  queued: 'En cola',
  sent: 'Enviado',
  failed: 'Falló',
  undeliverable: 'Sin WhatsApp',
  skipped_opt_out: 'Pidió no recibir',
};

@Component({
  selector: 'app-customer-list',
  imports: [CommonModule, FormsModule],
  templateUrl: './customer-list.component.html',
})
export class CustomerListComponent implements OnInit {
  private readonly service = inject(CustomerService);

  readonly customers = signal<Customer[]>([]);
  readonly campaign = signal<ActiveCampaign | null>(null);
  readonly limits = signal<CustomerOverview['limits'] | null>(null);
  readonly selectedPhones = signal<ReadonlySet<string>>(new Set());
  readonly search = signal('');

  readonly loading = signal(false);
  readonly sending = signal(false);
  readonly updatingPhone = signal<string | null>(null);
  readonly confirmingAnnouncement = signal(false);
  readonly notice = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  readonly visibleCustomers = computed(() => {
    const term = this.search().trim().toLowerCase();
    if (!term) return this.customers();
    return this.customers().filter(c => `${c.name} ${c.phone} ${c.email}`.toLowerCase().includes(term));
  });

  readonly reachableCustomers = computed(() => this.customers().filter(c => c.campaign_blocker === null));
  readonly selectedCount = computed(() => this.selectedPhones().size);
  readonly allReachableSelected = computed(() =>
    this.reachableCustomers().length > 0 && this.reachableCustomers().every(c => this.selectedPhones().has(c.phone)));

  /** Minutos que tardaría la tanda elegida, con la espera promedio entre mensajes. */
  readonly estimatedMinutes = computed(() => {
    const limits = this.limits();
    if (!limits) return 0;
    const averageGap = (limits.min_seconds_between_messages + limits.max_seconds_between_messages) / 2;
    return Math.max(1, Math.ceil((this.selectedCount() * averageGap) / 60));
  });

  ngOnInit(): void {
    this.loadCustomers();
  }

  loadCustomers(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service.getOverview().subscribe({
      next: overview => {
        this.customers.set(overview.customers);
        this.campaign.set(overview.campaign);
        this.limits.set(overview.limits);
        this.keepOnlyReachableSelected();
        this.loading.set(false);
      },
      error: () => {
        this.error.set('No se pudo cargar la lista de clientes.');
        this.loading.set(false);
      },
    });
  }

  toggleSelection(customer: Customer): void {
    if (customer.campaign_blocker) return;
    const phones = new Set(this.selectedPhones());
    phones.has(customer.phone) ? phones.delete(customer.phone) : phones.add(customer.phone);
    this.selectedPhones.set(phones);
  }

  toggleSelectAllReachable(): void {
    this.selectedPhones.set(this.allReachableSelected() ? new Set() : new Set(this.reachableCustomers().map(c => c.phone)));
  }

  isSelected(customer: Customer): boolean {
    return this.selectedPhones().has(customer.phone);
  }

  askToConfirmAnnouncement(): void {
    if (this.selectedCount() === 0 || !this.campaign()) return;
    this.notice.set(null);
    this.error.set(null);
    this.confirmingAnnouncement.set(true);
  }

  cancelAnnouncement(): void {
    this.confirmingAnnouncement.set(false);
  }

  sendAnnouncement(): void {
    if (this.sending()) return;
    this.sending.set(true);

    this.service.announceActiveCampaign([...this.selectedPhones()]).subscribe({
      next: ({ data }) => {
        this.notice.set(this.describeAnnouncement(data.queued, data.skipped, data.finishes_at));
        this.selectedPhones.set(new Set());
        this.confirmingAnnouncement.set(false);
        this.sending.set(false);
        this.loadCustomers();
      },
      error: (err: HttpErrorResponse) => {
        this.error.set(this.messageFrom(err, 'No se pudo programar el aviso.'));
        this.confirmingAnnouncement.set(false);
        this.sending.set(false);
      },
    });
  }

  toggleOptOut(customer: Customer): void {
    const optedOut = !customer.opted_out;
    this.updatingPhone.set(customer.phone);
    this.service.setOptOut(customer.phone, optedOut).subscribe({
      next: () => {
        this.notice.set(optedOut ? `${customer.name} ya no recibirá avisos.` : `${customer.name} vuelve a recibir avisos.`);
        this.updatingPhone.set(null);
        this.loadCustomers();
      },
      error: () => {
        this.error.set('No se pudo guardar la preferencia.');
        this.updatingPhone.set(null);
      },
    });
  }

  consentLabel(consent: MarketingConsent): string {
    return CONSENT_LABELS[consent];
  }

  statusLabel(status: CampaignStatus | null): string {
    return status ? STATUS_LABELS[status] : 'Sin avisar';
  }

  blockerLabel(blocker: CampaignBlocker): string {
    return BLOCKER_LABELS[blocker];
  }

  money(value: number): string {
    return Math.round(Number(value) || 0).toLocaleString('es-CO');
  }

  /** "+57 300 123 4567" para leerlo fácil. */
  formatPhone(phone: string): string {
    const match = /^57(\d{3})(\d{3})(\d{4})$/.exec(phone);
    return match ? `+57 ${match[1]} ${match[2]} ${match[3]}` : `+${phone}`;
  }

  private describeAnnouncement(queued: number, skipped: Record<string, number>, finishesAt: string | null): string {
    const parts = [queued > 0 ? `Se programaron ${queued} avisos.` : 'No se programó ningún aviso.'];
    const reasons = Object.entries(skipped)
      .map(([reason, count]) => `${count} ${BLOCKER_LABELS[reason as CampaignBlocker] ?? reason}`);
    if (reasons.length) parts.push(`Se omitieron: ${reasons.join(', ')}.`);
    if (finishesAt) {
      const time = new Date(finishesAt).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' });
      parts.push(`El último sale cerca de las ${time}`);
    }
    return parts.join(' ');
  }

  private keepOnlyReachableSelected(): void {
    const reachable = new Set(this.reachableCustomers().map(c => c.phone));
    this.selectedPhones.set(new Set([...this.selectedPhones()].filter(phone => reachable.has(phone))));
  }

  private messageFrom(err: HttpErrorResponse, fallback: string): string {
    if (err.status === 429) return 'Espera un minuto antes de enviar otra tanda.';
    const errors = err.error?.errors;
    const firstValidationError = errors ? (Object.values(errors).flat()[0] as string | undefined) : undefined;
    return firstValidationError ?? err.error?.message ?? fallback;
  }
}
