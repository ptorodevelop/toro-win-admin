import { Component, computed, input, output } from '@angular/core';
import { DecimalPipe } from '@angular/common';

export interface PageInfo {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

/**
 * Paginación de tablas que cargan del servidor: ‹ 1 2 3 … 40 › y selector 20/50/100.
 * Solo avisa la página o el tamaño elegido; quien la usa vuelve a pedir los datos a la API.
 */
@Component({
  selector: 'app-paginator',
  template: `
    @if (info(); as p) {
      <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-white/10 text-xs text-slate-400">
        <span>
          @if (p.total > 0) {
            {{ from() | number }}–{{ to() | number }} de <b class="text-slate-200">{{ p.total | number }}</b> {{ label() }}
          } @else {
            Sin {{ label() }}
          }
        </span>

        <div class="flex items-center gap-1">
          <button type="button" (click)="go(p.current_page - 1)" [disabled]="p.current_page <= 1 || disabled()"
            class="w-9 h-9 rounded-xl border border-white/10 hover:bg-white/5 disabled:opacity-30" aria-label="Página anterior">‹</button>
          @for (n of pages(); track $index) {
            @if (n === null) {
              <span class="w-9 text-center">…</span>
            } @else {
              <button type="button" (click)="go(n)" [disabled]="disabled()"
                class="min-w-9 h-9 px-2 rounded-xl border font-bold"
                [class]="n === p.current_page ? 'border-indigo-500 bg-indigo-500/20 text-white' : 'border-white/10 hover:bg-white/5'">{{ n }}</button>
            }
          }
          <button type="button" (click)="go(p.current_page + 1)" [disabled]="p.current_page >= p.last_page || disabled()"
            class="w-9 h-9 rounded-xl border border-white/10 hover:bg-white/5 disabled:opacity-30" aria-label="Página siguiente">›</button>
        </div>

        <label class="flex items-center gap-2">
          Por página
          <select [value]="p.per_page" (change)="perPageChange.emit(+$any($event.target).value)" [disabled]="disabled()"
            class="bg-slate-900 border border-white/10 rounded-lg px-2 py-1 text-slate-200 outline-none">
            @for (size of sizes; track size) { <option [value]="size" [selected]="size === p.per_page">{{ size }}</option> }
          </select>
        </label>
      </div>
    }
  `,
  imports: [DecimalPipe],
})
export class PaginatorComponent {
  readonly info = input<PageInfo | null>(null);
  readonly label = input('registros');
  readonly disabled = input(false);
  readonly pageChange = output<number>();
  readonly perPageChange = output<number>();

  readonly sizes = [20, 50, 100];

  readonly from = computed(() => { const p = this.info(); return p ? (p.current_page - 1) * p.per_page + 1 : 0; });
  readonly to = computed(() => { const p = this.info(); return p ? Math.min(p.current_page * p.per_page, p.total) : 0; });

  /** 1 … 4 5 [6] 7 8 … 40: la primera, la última y dos a cada lado de la actual. */
  readonly pages = computed<(number | null)[]>(() => {
    const p = this.info();
    if (!p || p.last_page <= 1) return p?.last_page === 1 ? [1] : [];

    const wanted = new Set([1, p.last_page]);
    for (let n = p.current_page - 2; n <= p.current_page + 2; n++) if (n >= 1 && n <= p.last_page) wanted.add(n);

    const sorted = [...wanted].sort((a, b) => a - b);
    return sorted.flatMap((n, i) => (i > 0 && n - sorted[i - 1] > 1 ? [null, n] : [n]));
  });

  go(page: number): void {
    const p = this.info();
    if (p && page >= 1 && page <= p.last_page && page !== p.current_page) this.pageChange.emit(page);
  }
}
