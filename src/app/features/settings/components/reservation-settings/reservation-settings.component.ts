import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ReservationSettings, ReservationSettingsService } from '../../services/reservation-settings.service';

/** Cuántos números se pueden apartar en una sola compra (tienda y vendedores). */
@Component({
  selector: 'app-reservation-settings',
  imports: [FormsModule],
  template: `
    @if (settings(); as s) {
      <section class="glass-card rounded-[2rem] border border-white/10 p-8 space-y-6">
        <div>
          <h3 class="text-sm font-black uppercase tracking-widest text-slate-300"><i class="fa-solid fa-ticket mr-1"></i> Números por compra</h3>
          <p class="text-xs text-slate-500 mt-2">
            Máximo de números que se pueden apartar en una sola compra, en la tienda y en las ventas de los vendedores.
            Evita que alguien aparte toda la rifa de una vez. Aplica desde que guardas.
          </p>
        </div>
        <div class="grid sm:grid-cols-3 gap-4 items-end">
          <label class="space-y-1 sm:col-span-2">
            <span class="text-xs font-bold text-slate-300">Máximo de números por compra</span>
            <input type="number" min="1" max="1000" [(ngModel)]="s.max_numbers"
              class="w-full bg-black/30 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none focus:border-indigo-500" />
          </label>
          <button (click)="save()" [disabled]="saving() || !valid()"
            class="btn-premium py-3 rounded-2xl text-white text-xs font-black uppercase tracking-widest disabled:opacity-40">
            {{ saving() ? 'Guardando…' : 'Guardar' }}
          </button>
        </div>
        @if (!valid()) { <p class="text-rose-400 text-xs">Debe ser un número entero entre 1 y 1000.</p> }
        @if (message(); as m) {
          <p class="text-sm font-bold" [class]="m.error ? 'text-rose-400' : 'text-emerald-400'">{{ m.text }}</p>
        }
      </section>
    } @else {
      <p class="text-slate-400 text-sm">{{ message()?.text ?? 'Cargando…' }}</p>
    }
  `,
})
export class ReservationSettingsComponent implements OnInit {
  private readonly service = inject(ReservationSettingsService);

  readonly settings = signal<ReservationSettings | null>(null);
  readonly saving = signal(false);
  readonly message = signal<{ text: string; error: boolean } | null>(null);

  ngOnInit(): void {
    this.service.get().subscribe({
      next: s => this.settings.set(s),
      error: () => this.message.set({ text: 'No se pudo cargar el límite de números por compra.', error: true }),
    });
  }

  valid(): boolean {
    const n = Number(this.settings()?.max_numbers);
    return Number.isInteger(n) && n >= 1 && n <= 1000;
  }

  save(): void {
    const s = this.settings();
    if (!s || !this.valid()) return;

    this.saving.set(true);
    this.message.set(null);
    this.service.save({ max_numbers: Number(s.max_numbers) }).subscribe({
      next: r => { this.settings.set(r.data); this.saving.set(false); this.message.set({ text: r.message, error: false }); },
      error: err => {
        this.saving.set(false);
        this.message.set({ text: err?.error?.message || 'No se pudo guardar el límite.', error: true });
      },
    });
  }
}
