import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SellerService, SessionSettings } from '../../../sellers/services/seller.service';

/** Cuánto dura la sesión de cada rol. Se guarda en la tabla configurations. */
@Component({
  selector: 'app-session-settings',
  imports: [FormsModule, DecimalPipe],
  template: `
    @if (sessions(); as s) {
      <section class="glass-card rounded-[2rem] border border-white/10 p-8 space-y-6">
        <div>
          <h3 class="text-sm font-black uppercase tracking-widest text-slate-300"><i class="fa-solid fa-clock mr-1"></i> Duración de las sesiones</h3>
          <p class="text-xs text-slate-500 mt-2">
            Al vencer hay que volver a entrar. El vendedor solo puede tener una sesión: si entra en otro dispositivo, se cierra la anterior.
            Los cambios aplican a las sesiones que se abran desde ahora.
          </p>
        </div>
        <div class="grid sm:grid-cols-3 gap-4 items-end">
          <label class="space-y-1">
            <span class="text-xs font-bold text-slate-300">Vendedores (horas) <span class="text-slate-500 font-normal">· {{ s.seller_hours / 24 | number:'1.0-1' }} días</span></span>
            <input type="number" min="1" max="720" [(ngModel)]="s.seller_hours" class="w-full bg-black/30 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none focus:border-indigo-500" />
          </label>
          <label class="space-y-1">
            <span class="text-xs font-bold text-slate-300">Administradores (horas) <span class="text-slate-500 font-normal">· {{ s.admin_hours / 24 | number:'1.0-1' }} días</span></span>
            <input type="number" min="1" max="720" [(ngModel)]="s.admin_hours" class="w-full bg-black/30 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none focus:border-indigo-500" />
          </label>
          <button (click)="save()" [disabled]="saving() || !valid()"
            class="btn-premium py-3 rounded-2xl text-white text-xs font-black uppercase tracking-widest disabled:opacity-40">
            {{ saving() ? 'Guardando…' : 'Guardar' }}
          </button>
        </div>
        @if (!valid()) { <p class="text-rose-400 text-xs">Cada duración debe estar entre 1 y 720 horas (30 días).</p> }
        @if (message(); as m) {
          <p class="text-sm font-bold" [class]="m.error ? 'text-rose-400' : 'text-emerald-400'">{{ m.text }}</p>
        }
      </section>
    } @else {
      <p class="text-slate-400 text-sm">Cargando…</p>
    }
  `,
})
export class SessionSettingsComponent implements OnInit {
  private readonly service = inject(SellerService);

  readonly sessions = signal<SessionSettings | null>(null);
  readonly saving = signal(false);
  readonly message = signal<{ text: string; error: boolean } | null>(null);

  ngOnInit(): void {
    this.service.sessionSettings().subscribe({
      next: s => this.sessions.set(s),
      error: () => this.message.set({ text: 'No se pudo cargar la duración de las sesiones.', error: true }),
    });
  }

  valid(): boolean {
    const s = this.sessions();
    const ok = (h: number) => Number.isInteger(+h) && +h >= 1 && +h <= 720;
    return !!s && ok(s.admin_hours) && ok(s.seller_hours);
  }

  save(): void {
    const s = this.sessions();
    if (!s || !this.valid()) return;

    this.saving.set(true);
    this.message.set(null);
    this.service.saveSessionSettings({ admin_hours: +s.admin_hours, seller_hours: +s.seller_hours }).subscribe({
      next: r => { this.sessions.set(r.data); this.saving.set(false); this.message.set({ text: r.message, error: false }); },
      error: () => { this.saving.set(false); this.message.set({ text: 'No se pudo guardar la duración de las sesiones.', error: true }); },
    });
  }
}
