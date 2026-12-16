import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Paginated, Sale, SellerService } from '../../services/seller.service';

/** El vendedor ve solo sus ventas: estado, números y si ya entregó el efectivo. */
@Component({
  selector: 'app-my-sales',
  imports: [CommonModule],
  template: `
  <div class="space-y-8">
    <div>
      <h2 class="text-3xl font-black tracking-tighter uppercase text-slate-100">Mis <span class="text-indigo-400">ventas</span></h2>
      <p class="text-slate-400 text-sm font-medium mt-2">{{ page()?.total ?? 0 }} ventas registradas.</p>
    </div>

    <div class="glass-card rounded-[2rem] overflow-hidden border border-white/10">
      <div class="overflow-x-auto custom-scroll">
        <table class="min-w-full divide-y divide-white/5 text-left">
          <thead class="bg-black/20">
            <tr>
              @for (h of ['Orden', 'Comprador', 'Números', 'Valor', 'Pago', 'Estado']; track h) {
                <th class="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">{{ h }}</th>
              }
            </tr>
          </thead>
          <tbody class="divide-y divide-white/5">
            @for (s of page()?.data ?? []; track s.id) {
              <tr class="hover:bg-white/5">
                <td class="px-6 py-4 whitespace-nowrap">
                  <p class="font-black text-white">{{ s.code }}</p>
                  <p class="text-[10px] text-slate-500">{{ s.created_at | date:'dd/MM/yy HH:mm' }} · {{ s.raffle }}</p>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-slate-300">{{ s.buyer.name }}<br><span class="text-xs text-slate-500">{{ s.buyer.phone }}</span></td>
                <td class="px-6 py-4 text-slate-200 font-mono text-sm max-w-xs">{{ s.tickets.join(' · ') }}</td>
                <td class="px-6 py-4 whitespace-nowrap">
                  <p class="font-black text-yellow-400">$ {{ s.amount | number }}</p>
                  <p class="text-[10px] text-slate-500">{{ s.envelope ?? 'Precio base' }}</p>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-slate-300">
                  {{ s.payment_method === 'cash' ? 'Efectivo' : 'Transferencia' }}
                  @if (s.payment_method === 'cash' && s.status === 'paid') {
                    <p class="text-[10px]" [class]="s.cash_settled_at ? 'text-emerald-400' : 'text-amber-400'">
                      {{ s.cash_settled_at ? 'Entregado' : 'Por entregar' }}
                    </p>
                  }
                </td>
                <td class="px-6 py-4 whitespace-nowrap">
                  <span class="px-3 py-1 text-[9px] font-black rounded-full uppercase tracking-widest border" [ngClass]="badge(s.status)">{{ label(s.status) }}</span>
                  @if (s.rejection_reason) { <p class="text-[10px] text-rose-300 mt-1 max-w-[12rem] whitespace-normal">{{ s.rejection_reason }}</p> }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="px-6 py-10 text-center text-slate-400">Todavía no has registrado ventas.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    @if ((page()?.last_page ?? 1) > 1) {
      <div class="flex justify-center gap-3">
        <button (click)="load(page()!.current_page - 1)" [disabled]="page()!.current_page === 1" class="px-4 py-2 rounded-xl border border-white/10 text-slate-300 disabled:opacity-30">Anterior</button>
        <span class="text-slate-400 py-2 text-sm">{{ page()!.current_page }} / {{ page()!.last_page }}</span>
        <button (click)="load(page()!.current_page + 1)" [disabled]="page()!.current_page === page()!.last_page" class="px-4 py-2 rounded-xl border border-white/10 text-slate-300 disabled:opacity-30">Siguiente</button>
      </div>
    }
  </div>
  `
})
export class MySalesComponent implements OnInit {
  private readonly service = inject(SellerService);
  readonly page = signal<Paginated<Sale> | null>(null);

  ngOnInit(): void {
    this.load(1);
  }

  load(p: number): void {
    this.service.mySales(p).subscribe(r => this.page.set(r));
  }

  label(status: Sale['status']): string {
    return { paid: 'Pagada', in_review: 'En verificación', rejected: 'Rechazada', pending: 'Pendiente', expired: 'Anulada' }[status];
  }

  badge(status: Sale['status']): string {
    return {
      paid: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
      in_review: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
      rejected: 'bg-rose-500/20 text-rose-400 border-rose-500/30',
      pending: 'bg-white/5 text-slate-300 border-white/10',
      expired: 'bg-white/5 text-slate-400 border-white/10',
    }[status];
  }
}
