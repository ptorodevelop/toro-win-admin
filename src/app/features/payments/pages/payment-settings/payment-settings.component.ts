import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PaymentMethod, PaymentService, PaymentSettings } from '../../services/payment.service';

@Component({
  selector: 'app-payment-settings',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './payment-settings.component.html',
})
export class PaymentSettingsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(PaymentService);

  readonly types: { value: PaymentMethod['type']; label: string; icon: string }[] = [
    { value: 'bre_b', label: 'Llave Bre-B', icon: 'fa-key' },
    { value: 'nequi', label: 'Nequi', icon: 'fa-mobile-screen' },
    { value: 'daviplata', label: 'Daviplata', icon: 'fa-mobile-screen' },
    { value: 'bank', label: 'Cuenta bancaria', icon: 'fa-building-columns' },
    { value: 'other', label: 'Otro', icon: 'fa-money-bill-transfer' },
  ];

  loading = signal(true);
  saving = signal(false);
  saved = signal(false);
  error = signal<string | null>(null);
  serverErrors = signal<Record<string, string[]>>({});

  form = this.fb.group({
    provider: this.fb.nonNullable.control<'manual' | 'wompi'>('manual'),
    review_hours: this.fb.nonNullable.control(24, [Validators.required, Validators.min(1), Validators.max(168)]),
    reservation_minutes: this.fb.nonNullable.control(15, [Validators.required, Validators.min(5), Validators.max(120)]),
    review_whatsapp: this.fb.control<string | null>('', [Validators.pattern(/^\+?[0-9 ]{10,16}$/)]),
    methods: this.fb.array<ReturnType<PaymentSettingsComponent['methodGroup']>>([]),
  });

  get methods() {
    return this.form.controls.methods as FormArray;
  }

  ngOnInit() {
    this.service.getSettings().subscribe({
      next: s => this.fill(s),
      error: () => {
        this.error.set('No se pudo cargar la configuración.');
        this.loading.set(false);
      },
    });
  }

  private methodGroup(m?: Partial<PaymentMethod>) {
    return this.fb.nonNullable.group({
      type: [m?.type ?? 'bank' as PaymentMethod['type'], Validators.required],
      name: [m?.name ?? '', [Validators.required, Validators.maxLength(60)]],
      account_type: [m?.account_type ?? ''],
      account_number: [m?.account_number ?? ''],
      holder: [m?.holder ?? ''],
      active: [m?.active ?? true],
    });
  }

  private fill(s: PaymentSettings) {
    this.form.patchValue({
      provider: s.provider,
      review_hours: s.review_hours,
      reservation_minutes: s.reservation_minutes,
      review_whatsapp: s.review_whatsapp ?? '',
    });
    this.methods.clear();
    s.methods.forEach(m => this.methods.push(this.methodGroup(m)));
    this.loading.set(false);
  }

  addMethod() {
    this.methods.push(this.methodGroup({ type: 'bank', name: '', account_type: 'Ahorros', active: true }));
  }

  removeMethod(i: number) {
    this.methods.removeAt(i);
  }

  typeIcon(type: string) {
    return this.types.find(t => t.value === type)?.icon ?? 'fa-money-bill';
  }

  /** Un medio activo sin número no se le muestra al comprador. */
  incomplete(i: number) {
    const m = this.methods.at(i).value;
    return m.active && !String(m.account_number || '').trim();
  }

  fieldError(key: string) {
    return this.serverErrors()[key]?.[0];
  }

  save() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.saved.set(false);
    this.error.set(null);
    this.serverErrors.set({});

    this.service.updateSettings(this.form.getRawValue() as Partial<PaymentSettings>).subscribe({
      next: s => {
        this.fill(s);
        this.saving.set(false);
        this.saved.set(true);
      },
      error: err => {
        this.saving.set(false);
        if (err.status === 422) this.serverErrors.set(err.error?.data ?? {});
        this.error.set(err.status === 422 ? 'Revisa los campos marcados.' : 'No se pudo guardar.');
      },
    });
  }
}
