import { Component, HostListener, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PaymentReview, PaymentService, ReviewStatus } from '../../services/payment.service';

@Component({
  selector: 'app-payment-reviews',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './payment-reviews.component.html',
})
export class PaymentReviewsComponent implements OnInit, OnDestroy {
  private readonly service = inject(PaymentService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly tabs: { key: ReviewStatus; label: string }[] = [
    { key: 'in_review', label: 'Por verificar' },
    { key: 'paid', label: 'Aprobados' },
    { key: 'rejected', label: 'Rechazados' },
  ];

  status = signal<ReviewStatus>('in_review');
  orderFilter = signal<number | null>(null);
  items = signal<PaymentReview[]>([]);
  pending = signal(0);
  page = signal(1);
  lastPage = signal(1);
  loading = signal(false);
  error = signal<string | null>(null);
  notice = signal<string | null>(null);

  /** URLs locales (blob) de las fotos ya descargadas, por id de comprobante. */
  images = signal<Record<number, string>>({});
  zoomed = signal<string | null>(null);

  busyId = signal<number | null>(null);
  /** Pago que espera confirmación en el modal. */
  approving = signal<PaymentReview | null>(null);
  rejectingId = signal<number | null>(null);
  rejectReason = '';
  readonly quickReasons = [
    'El dinero no llegó a la cuenta',
    'El monto transferido no coincide',
    'El comprobante no es legible',
    'El comprobante ya fue usado en otra compra',
  ];

  money(value: number) {
    return Math.round(Number(value) || 0).toLocaleString('es-CO');
  }

  ngOnInit() {
    const order = Number(this.route.snapshot.queryParamMap.get('order'));
    if (order) this.orderFilter.set(order);
    this.load();
  }

  ngOnDestroy() {
    Object.values(this.images()).forEach(url => URL.revokeObjectURL(url));
  }

  setStatus(status: ReviewStatus) {
    this.status.set(status);
    this.page.set(1);
    this.load();
  }

  clearOrderFilter() {
    this.orderFilter.set(null);
    this.router.navigate([], { queryParams: {} });
    this.load();
  }

  goTo(page: number) {
    this.page.set(page);
    this.load();
  }

  load() {
    this.loading.set(true);
    this.error.set(null);
    this.service.getReviews(this.status(), this.orderFilter(), this.page()).subscribe({
      next: res => {
        this.items.set(res.items);
        this.pending.set(res.pending);
        this.lastPage.set(res.lastPage);
        this.loading.set(false);
        res.items.forEach(item => item.proof && this.loadImage(item.proof.id));
      },
      error: () => {
        this.error.set('No se pudieron cargar los pagos.');
        this.loading.set(false);
      },
    });
  }

  private loadImage(proofId: number) {
    if (this.images()[proofId]) return;
    this.service.getProofImage(proofId).subscribe({
      next: blob => this.images.update(m => ({ ...m, [proofId]: URL.createObjectURL(blob) })),
    });
  }

  @HostListener('document:keydown.escape')
  cancelApprove() {
    if (this.busyId() === null) this.approving.set(null);
  }

  confirmApprove(item: PaymentReview) {
    if (this.busyId() !== null) return;
    this.decide(item, this.service.approve(item.id), `${item.code} aprobado. Las boletas quedaron pagadas.`);
  }

  startReject(item: PaymentReview) {
    this.rejectingId.set(item.id);
    this.rejectReason = '';
  }

  confirmReject(item: PaymentReview) {
    const reason = this.rejectReason.trim();
    if (reason.length < 5) return;
    this.decide(item, this.service.reject(item.id, reason), `${item.code} rechazado. Las boletas quedaron libres.`);
  }

  private decide(item: PaymentReview, request: ReturnType<PaymentService['approve']>, message: string) {
    this.busyId.set(item.id);
    this.notice.set(null);
    this.error.set(null);
    request.subscribe({
      next: () => {
        this.busyId.set(null);
        this.approving.set(null);
        this.rejectingId.set(null);
        this.items.update(list => list.filter(i => i.id !== item.id));
        this.pending.update(n => Math.max(0, n - 1));
        this.notice.set(message);
      },
      error: err => {
        this.busyId.set(null);
        this.approving.set(null);
        this.error.set(err?.error?.message || 'No se pudo procesar la decisión.');
        this.load();
      },
    });
  }
}
