import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PaginatorComponent } from '../../../../shared/components/paginator/paginator.component';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RaffleService } from '../../../../core/services/raffle.service';
import { Raffle } from '../../../../core/models/raffle.interface';
import { Observable, tap } from 'rxjs';
import { SessionSettings, Seller, SellerForm, SellerReport, SellerReportRow, SellerService } from '../../services/seller.service';

/** Ventana propia del panel en lugar del confirm() del navegador. */
interface Confirmation {
  title: string;
  message: string;
  confirmLabel: string;
  icon: string;
  tone: 'success' | 'danger';
  amount?: number;
  action: () => Observable<unknown>;
  errorMessage: string;
}

/** Admin: crea y desactiva vendedores, ve cuánto lleva cada uno por campaña y hace el cierre de caja. */
@Component({
  selector: 'app-seller-admin',
  imports: [CommonModule, FormsModule, PaginatorComponent],
  template: `
  <div class="space-y-8">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 class="text-3xl font-black tracking-tighter uppercase text-slate-100">Panel de <span class="text-indigo-400">Vendedores</span></h2>
        <p class="text-slate-400 text-sm font-medium mt-2">Ventas manuales por vendedor y campaña, y efectivo por entregar.</p>
      </div>
      <button (click)="openForm()" class="btn-premium text-white font-black text-[10px] uppercase tracking-widest py-3.5 px-6 rounded-2xl flex items-center gap-2">
        <i class="fa-solid fa-plus"></i> Nuevo vendedor
      </button>
    </div>

    @if (notice()) {
      <div class="rounded-2xl px-5 py-3 text-sm font-bold border" [ngClass]="noticeError() ? 'border-rose-500/30 bg-rose-500/10 text-rose-300' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'">{{ notice() }}</div>
    }

    <!-- Reporte -->
    <section class="space-y-4">
      <div class="flex flex-wrap items-center gap-3">
        <select [(ngModel)]="filters.raffle_id" (change)="reloadReport()" class="bg-white/5 border border-white/10 rounded-2xl px-4 py-2.5 text-xs font-black text-slate-300 uppercase tracking-widest outline-none">
          <option value="" class="bg-slate-900">Todas las campañas</option>
          @for (r of raffles(); track r.id) { <option [value]="r.id" class="bg-slate-900">{{ r.name }}</option> }
        </select>
        <select [(ngModel)]="filters.seller_id" (change)="reloadReport()" class="bg-white/5 border border-white/10 rounded-2xl px-4 py-2.5 text-xs font-black text-slate-300 uppercase tracking-widest outline-none">
          <option value="" class="bg-slate-900">Todos los vendedores</option>
          @for (s of sellers(); track s.id) { <option [value]="s.id" class="bg-slate-900">{{ s.name }}</option> }
        </select>
        <input type="date" [(ngModel)]="filters.from" (change)="reloadReport()" class="bg-white/5 border border-white/10 rounded-2xl px-4 py-2 text-xs text-slate-300 outline-none" />
        <input type="date" [(ngModel)]="filters.to" (change)="reloadReport()" class="bg-white/5 border border-white/10 rounded-2xl px-4 py-2 text-xs text-slate-300 outline-none" />
        <!-- Sin ventas con estos filtros no hay nada que descargar. -->
        <button (click)="exportExcel()" [disabled]="exporting() || !report()?.pagination?.total"
          [title]="report()?.pagination?.total ? 'Descargar el reporte con los filtros actuales' : 'No hay ventas con estos filtros'"
          class="ml-auto flex items-center gap-2 px-5 py-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-[10px] font-black uppercase tracking-widest hover:bg-emerald-500/20 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-emerald-500/10">
          <i class="fa-solid" [ngClass]="exporting() ? 'fa-spinner fa-spin' : 'fa-file-excel'"></i>
          {{ exporting() ? 'Generando…' : 'Descargar Excel' }}
        </button>
      </div>

      @if (report(); as rep) {
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="glass-card rounded-3xl p-5"><p class="text-[10px] font-black uppercase tracking-widest text-slate-400">Vendido</p><p class="text-2xl font-black text-yellow-400">$ {{ rep.totals.total_sold | number }}</p></div>
          <div class="glass-card rounded-3xl p-5"><p class="text-[10px] font-black uppercase tracking-widest text-slate-400">Números vendidos</p><p class="text-2xl font-black text-white">{{ rep.totals.numbers_sold | number }}</p></div>
          <div class="glass-card rounded-3xl p-5"><p class="text-[10px] font-black uppercase tracking-widest text-slate-400">Efectivo por entregar</p><p class="text-2xl font-black text-amber-400">$ {{ rep.totals.cash_to_settle | number }}</p></div>
          <div class="glass-card rounded-3xl p-5"><p class="text-[10px] font-black uppercase tracking-widest text-slate-400">En verificación</p><p class="text-2xl font-black text-indigo-300">{{ rep.totals.in_review }}</p></div>
        </div>

        <div class="glass-card rounded-[2rem] overflow-hidden border border-white/10">
          <div class="overflow-x-auto custom-scroll">
            <table class="min-w-full divide-y divide-white/5 text-left">
              <thead class="bg-black/20">
                <tr>
                  @for (h of ['Vendedor', 'Campaña', 'Ventas', 'Números', 'Total vendido', 'Efectivo / Transf.', 'Por entregar', 'En verificación', 'Cierre de caja']; track h) {
                    <th class="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">{{ h }}</th>
                  }
                </tr>
              </thead>
              <tbody class="divide-y divide-white/5">
                @for (row of rep.rows; track row.seller.id + '-' + row.raffle.id) {
                  <tr class="hover:bg-white/5">
                    <td class="px-6 py-4 whitespace-nowrap font-black text-white">{{ row.seller.name }}
                      @if (!row.seller.is_active) { <span class="text-[9px] text-rose-400 uppercase">inactivo</span> }
                    </td>
                    <td class="px-6 py-4 whitespace-nowrap text-slate-300">{{ row.raffle.name }}</td>
                    <td class="px-6 py-4 text-slate-200">{{ row.sales }}</td>
                    <td class="px-6 py-4 text-slate-200">{{ row.numbers_sold }}</td>
                    <td class="px-6 py-4 whitespace-nowrap font-black text-yellow-400">$ {{ row.total_sold | number }}</td>
                    <td class="px-6 py-4 whitespace-nowrap text-xs text-slate-300">$ {{ row.cash_total | number }} / $ {{ row.transfer_total | number }}</td>
                    <td class="px-6 py-4 whitespace-nowrap font-black" [class]="row.cash_to_settle ? 'text-amber-400' : 'text-slate-500'">$ {{ row.cash_to_settle | number }}</td>
                    <td class="px-6 py-4 whitespace-nowrap text-slate-300">{{ row.in_review }} · $ {{ row.in_review_total | number }}</td>
                    <td class="px-6 py-4 whitespace-nowrap text-right">
                      @if (row.cash_to_settle > 0) {
                        <button (click)="settle(row)" class="text-[10px] font-black uppercase tracking-widest text-emerald-400 hover:text-emerald-300">
                          <i class="fa-solid fa-cash-register"></i> Cierre de caja
                        </button>
                      } @else {
                        <!-- El cierre solo aplica al efectivo: las transferencias llegan directo a la cuenta. -->
                        <span class="text-[10px] font-black uppercase tracking-widest text-slate-500" title="Las ventas por transferencia no requieren cierre de caja">
                          <i class="fa-solid fa-check"></i> Caja al día
                        </span>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="9" class="px-6 py-10 text-center text-slate-400">No hay ventas de vendedores con estos filtros.</td></tr>
                }
              </tbody>
            </table>
          </div>
          <app-paginator [info]="rep.pagination" label="filas" [disabled]="loadingReport()"
            (pageChange)="reportPage = $event; loadReport()" (perPageChange)="reportPerPage = $event; reloadReport()" />
        </div>
      }
    </section>

    <!-- Vendedores -->
    <section class="glass-card rounded-[2rem] overflow-hidden border border-white/10">
      <div class="px-6 py-4 bg-black/20 text-[10px] font-black text-slate-400 uppercase tracking-widest">Vendedores ({{ sellers().length }})</div>
      <div class="divide-y divide-white/5">
        @for (s of sellers(); track s.id) {
          <div class="px-6 py-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p class="font-black text-white">{{ s.name }}</p>
              <p class="text-xs text-slate-400">{{ s.email }} · {{ s.phone || 'sin teléfono' }} · {{ s.paid_sales_count ?? 0 }} ventas pagadas</p>
            </div>
            <div class="flex items-center gap-4">
              <span class="px-3 py-1 text-[9px] font-black rounded-full uppercase tracking-widest border"
                [ngClass]="s.is_active ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-rose-500/20 text-rose-400 border-rose-500/30'">{{ s.is_active ? 'Activo' : 'Inactivo' }}</span>
              <button (click)="openForm(s)" class="text-slate-400 hover:text-yellow-500 text-sm"><i class="fa-solid fa-pen-to-square"></i> Editar</button>
              <button (click)="toggle(s)" class="text-sm" [class]="s.is_active ? 'text-rose-400 hover:text-rose-300' : 'text-emerald-400 hover:text-emerald-300'">
                {{ s.is_active ? 'Desactivar' : 'Activar' }}
              </button>
            </div>
          </div>
        } @empty {
          <p class="px-6 py-8 text-center text-slate-400">Aún no hay vendedores. Crea el primero con "Nuevo vendedor".</p>
        }
      </div>
    </section>

    <!-- Duración de las sesiones -->
    @if (sessions(); as s) {
      <section class="glass-card rounded-[2rem] border border-white/10 p-6 space-y-4">
        <div>
          <h3 class="text-[10px] font-black text-slate-400 uppercase tracking-widest"><i class="fa-solid fa-clock mr-1"></i> Duración de las sesiones</h3>
          <p class="text-xs text-slate-500 mt-1">Al vencer hay que volver a entrar. El vendedor solo puede tener una sesión: si entra en otro dispositivo, se cierra la anterior.</p>
        </div>
        <div class="grid sm:grid-cols-3 gap-4 items-end">
          <label class="space-y-1">
            <span class="text-xs font-bold text-slate-300">Vendedores (horas)</span>
            <input type="number" min="1" max="720" [(ngModel)]="s.seller_hours" class="w-full bg-black/30 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none focus:border-indigo-500" />
          </label>
          <label class="space-y-1">
            <span class="text-xs font-bold text-slate-300">Administradores (horas) <span class="text-slate-500 font-normal">· {{ s.admin_hours / 24 | number:'1.0-1' }} días</span></span>
            <input type="number" min="1" max="720" [(ngModel)]="s.admin_hours" class="w-full bg-black/30 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none focus:border-indigo-500" />
          </label>
          <button (click)="saveSessions()" [disabled]="savingSessions() || !validSessions()"
            class="btn-premium py-3 rounded-2xl text-white text-xs font-black uppercase tracking-widest disabled:opacity-40">
            {{ savingSessions() ? 'Guardando…' : 'Guardar' }}
          </button>
        </div>
        @if (!validSessions()) { <p class="text-rose-400 text-xs">Cada duración debe estar entre 1 y 720 horas (30 días).</p> }
      </section>
    }

    <!-- Confirmación (cierre de caja / activar o desactivar) -->
    @if (confirmation(); as c) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" (click)="confirmation.set(null)">
        <div (click)="$event.stopPropagation()" role="dialog" aria-modal="true"
          class="glass-card bg-slate-950 rounded-3xl p-8 w-full max-w-md space-y-5 border border-white/10 shadow-2xl">
          <div class="flex items-center gap-4">
            <div class="w-12 h-12 rounded-2xl flex items-center justify-center text-xl border"
              [ngClass]="c.tone === 'danger' ? 'bg-rose-500/15 border-rose-500/30 text-rose-400' : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'">
              <i class="fa-solid" [ngClass]="c.icon"></i>
            </div>
            <h3 class="text-xl font-black text-white uppercase tracking-tight">{{ c.title }}</h3>
          </div>

          @if (c.amount !== undefined) {
            <div class="rounded-2xl bg-black/30 border border-white/10 p-5 text-center">
              <p class="text-[10px] font-black uppercase tracking-widest text-slate-400">Efectivo a recibir</p>
              <p class="text-4xl font-black text-yellow-400 mt-1">$ {{ c.amount | number }}</p>
            </div>
          }

          <p class="text-slate-300 text-sm leading-relaxed">{{ c.message }}</p>

          <div class="flex justify-end gap-3 pt-1">
            <button type="button" (click)="confirmation.set(null)" class="px-5 py-3 rounded-2xl border border-white/10 text-slate-300 text-xs font-black uppercase hover:bg-white/5">Cancelar</button>
            <button type="button" (click)="runConfirmation()" [disabled]="confirming()"
              class="px-6 py-3 rounded-2xl text-white text-xs font-black uppercase disabled:opacity-40"
              [ngClass]="c.tone === 'danger' ? 'bg-rose-600 hover:bg-rose-500' : 'bg-emerald-600 hover:bg-emerald-500'">
              {{ confirming() ? 'Procesando…' : c.confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    }

    <!-- Formulario -->
    @if (formOpen()) {
      <div class="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" (click)="formOpen.set(false)">
        <form (click)="$event.stopPropagation()" (ngSubmit)="save()" class="glass-card bg-slate-950 rounded-3xl p-8 w-full max-w-md space-y-4 border border-white/10">
          <h3 class="text-xl font-black text-white uppercase tracking-tight">{{ editing() ? 'Editar vendedor' : 'Nuevo vendedor' }}</h3>
          <input name="name" [(ngModel)]="form.name" required placeholder="Nombre *" class="w-full bg-black/30 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none focus:border-indigo-500" />
          <input name="email" [(ngModel)]="form.email" type="email" required placeholder="Correo (usuario para entrar) *" class="w-full bg-black/30 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none focus:border-indigo-500" />
          <input name="phone" [(ngModel)]="form.phone" inputmode="tel" placeholder="Celular" class="w-full bg-black/30 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none focus:border-indigo-500" />
          <input name="password" [(ngModel)]="form.password" type="password" autocomplete="new-password"
            [placeholder]="editing() ? 'Nueva contraseña (vacío = no cambiar)' : 'Contraseña (mín. 8) *'"
            class="w-full bg-black/30 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none focus:border-indigo-500" />
          <p class="text-xs text-slate-400">El vendedor solo podrá registrar ventas en la campaña activa y ver sus propias ventas.</p>
          @if (formError()) { <p class="text-rose-400 text-sm font-bold">{{ formError() }}</p> }
          <div class="flex justify-end gap-3 pt-2">
            <button type="button" (click)="formOpen.set(false)" class="px-5 py-3 rounded-2xl border border-white/10 text-slate-300 text-xs font-black uppercase">Cancelar</button>
            <button type="submit" [disabled]="saving()" class="btn-premium px-6 py-3 rounded-2xl text-white text-xs font-black uppercase disabled:opacity-40">{{ saving() ? 'Guardando…' : 'Guardar' }}</button>
          </div>
        </form>
      </div>
    }
  </div>
  `
})
export class SellerAdminComponent implements OnInit {
  private readonly service = inject(SellerService);
  private readonly raffleService = inject(RaffleService);

  readonly sellers = signal<Seller[]>([]);
  readonly raffles = signal<Raffle[]>([]);
  readonly report = signal<SellerReport | null>(null);
  readonly formOpen = signal(false);
  readonly editing = signal<Seller | null>(null);
  readonly saving = signal(false);
  readonly formError = signal('');
  readonly notice = signal('');
  readonly noticeError = signal(false);
  readonly confirmation = signal<Confirmation | null>(null);
  readonly confirming = signal(false);
  readonly exporting = signal(false);
  readonly loadingReport = signal(false);
  reportPage = 1;
  reportPerPage = 20;
  readonly sessions = signal<SessionSettings | null>(null);
  readonly savingSessions = signal(false);

  filters = { raffle_id: '', seller_id: '', from: '', to: '' };
  form: SellerForm = this.emptyForm();

  ngOnInit(): void {
    this.raffleService.getRaffles().subscribe({ next: (r: any) => this.raffles.set(r ?? []) });
    this.loadSellers();
    this.loadReport();
    this.service.sessionSettings().subscribe(s => this.sessions.set(s));
  }

  validSessions(): boolean {
    const s = this.sessions();
    const ok = (h: number) => Number.isInteger(+h) && +h >= 1 && +h <= 720;
    return !!s && ok(s.admin_hours) && ok(s.seller_hours);
  }

  saveSessions(): void {
    const s = this.sessions();
    if (!s || !this.validSessions()) return;

    this.savingSessions.set(true);
    this.service.saveSessionSettings({ admin_hours: +s.admin_hours, seller_hours: +s.seller_hours }).subscribe({
      next: r => { this.sessions.set(r.data); this.savingSessions.set(false); this.flash(r.message); },
      error: () => { this.savingSessions.set(false); this.flash('No se pudo guardar la duración de las sesiones.', true); },
    });
  }

  loadSellers(): void {
    this.service.list().subscribe(s => this.sellers.set(s));
  }

  /** Pide a la API solo la página actual del reporte (los totales vienen de todo el filtro). */
  loadReport(): void {
    this.loadingReport.set(true);
    this.service.report({ ...this.filters, page: this.reportPage, per_page: this.reportPerPage }).subscribe({
      next: r => { this.report.set(r); this.loadingReport.set(false); },
      error: () => { this.loadingReport.set(false); this.flash('No se pudo cargar el reporte.', true); },
    });
  }

  /** Al cambiar un filtro se vuelve a la página 1. */
  reloadReport(): void {
    this.reportPage = 1;
    this.loadReport();
  }

  /** Descarga el reporte con los filtros actuales: hojas "Resumen" y "Ventas". */
  exportExcel(): void {
    if (this.exporting() || !this.report()?.pagination.total) return;
    this.exporting.set(true);
    this.service.exportReport(this.filters).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `reporte-vendedores-${new Date().toISOString().slice(0, 10)}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
        this.exporting.set(false);
      },
      error: () => { this.exporting.set(false); this.flash('No se pudo generar el Excel.', true); },
    });
  }

  openForm(seller?: Seller): void {
    this.editing.set(seller ?? null);
    this.form = seller
      ? { name: seller.name, email: seller.email, phone: seller.phone ?? '', password: '', is_active: seller.is_active }
      : this.emptyForm();
    this.formError.set('');
    this.formOpen.set(true);
  }

  save(): void {
    const seller = this.editing();
    const payload: Partial<SellerForm> = { ...this.form };
    if (seller && !payload.password) delete payload.password;

    this.saving.set(true);
    const request = seller ? this.service.update(seller.id, payload) : this.service.create(this.form);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.formOpen.set(false);
        this.flash(seller ? 'Vendedor actualizado.' : 'Vendedor creado. Ya puede entrar con su correo y contraseña.');
        this.loadSellers();
      },
      error: (e: HttpErrorResponse) => {
        this.saving.set(false);
        const fieldErrors = e.error?.data && typeof e.error.data === 'object' ? Object.values(e.error.data).flat() : [];
        this.formError.set((fieldErrors[0] as string) ?? e.error?.message ?? 'No se pudo guardar.');
      },
    });
  }

  toggle(seller: Seller): void {
    const deactivating = seller.is_active;

    this.confirmation.set({
      title: deactivating ? 'Desactivar vendedor' : 'Activar vendedor',
      message: deactivating
        ? `${seller.name} no podrá entrar ni registrar ventas, y se cerrará su sesión. Sus ventas siguen en los reportes.`
        : `${seller.name} podrá volver a entrar y registrar ventas.`,
      confirmLabel: deactivating ? 'Desactivar' : 'Activar',
      icon: deactivating ? 'fa-user-slash' : 'fa-user-check',
      tone: deactivating ? 'danger' : 'success',
      action: () => this.service.update(seller.id, { is_active: !deactivating }).pipe(
        tap(() => { this.flash(`Vendedor ${deactivating ? 'desactivado' : 'activado'}.`); this.loadSellers(); this.loadReport(); }),
      ),
      errorMessage: 'No se pudo cambiar el estado.',
    });
  }

  settle(row: SellerReportRow): void {
    const sales = row.cash_to_settle_count === 1 ? '1 venta' : `${row.cash_to_settle_count} ventas`;

    this.confirmation.set({
      title: 'Cierre de caja',
      amount: row.cash_to_settle,
      message: `Confirma que ${row.seller.name} te entregó el efectivo de ${sales} en "${row.raffle.name}". Esas ventas quedarán marcadas como entregadas.`,
      confirmLabel: 'Sí, lo recibí',
      icon: 'fa-cash-register',
      tone: 'success',
      action: () => this.service.settleCash(row.seller.id, row.raffle.id).pipe(
        tap(r => { this.flash(r.message); this.loadReport(); }),
      ),
      errorMessage: 'No se pudo registrar el cierre.',
    });
  }

  runConfirmation(): void {
    const c = this.confirmation();
    if (!c) return;

    this.confirming.set(true);
    c.action().subscribe({
      next: () => { this.confirming.set(false); this.confirmation.set(null); },
      error: () => { this.confirming.set(false); this.confirmation.set(null); this.flash(c.errorMessage, true); },
    });
  }

  private flash(message: string, isError = false): void {
    this.notice.set(message);
    this.noticeError.set(isError);
    setTimeout(() => this.notice.set(''), 6000);
  }

  private emptyForm(): SellerForm {
    return { name: '', email: '', phone: '', password: '', is_active: true };
  }
}
