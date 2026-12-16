import { Component, HostListener, inject, input, output } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
    selector: 'app-sidebar',
    imports: [RouterLink, RouterLinkActive],
    template: `
    @if (open()) {
      <div class="fixed inset-0 z-30 bg-black/60 md:hidden" (click)="closed.emit()"></div>
    }
    <aside class="w-64 h-dvh glass-nav md:flex flex-col fixed left-0 top-0 z-40"
      [class.hidden]="!open()" [class.flex]="open()" [class.max-md:!bg-slate-950]="open()">
      <div class="h-20 flex items-center justify-center border-b border-white/5">
        <div class="flex items-center gap-3 cursor-pointer">
           <div class="w-8 h-8 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg">
               <i class="fa-solid fa-gem text-sm"></i>
           </div>
           <span class="text-lg font-black tracking-tighter uppercase text-slate-100">Toro<span class="text-indigo-400">Admin</span></span>
        </div>
      </div>
      <nav (click)="closed.emit()" class="flex-1 p-6 space-y-3 overflow-y-auto custom-scroll">
        @if (auth.isSeller()) {
        <a routerLink="/sell" routerLinkActive="bg-white/10 text-white font-bold border-indigo-500" class="flex items-center gap-3 py-3 px-4 rounded-xl text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 border border-transparent transition-all">
          <i class="fa-solid fa-cash-register"></i> Vender
        </a>
        <a routerLink="/my-sales" routerLinkActive="bg-white/10 text-white font-bold border-indigo-500" class="flex items-center gap-3 py-3 px-4 rounded-xl text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 border border-transparent transition-all">
          <i class="fa-solid fa-list-check"></i> Mis ventas
        </a>
        } @else {
        <a routerLink="/dashboard" routerLinkActive="bg-white/10 text-white font-bold border-indigo-500" class="flex items-center gap-3 py-3 px-4 rounded-xl text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 border border-transparent transition-all">
          <i class="fa-solid fa-chart-pie"></i> Cuadro de Mando
        </a>
        <a routerLink="/raffles" routerLinkActive="bg-white/10 text-white font-bold border-indigo-500" class="flex items-center gap-3 py-3 px-4 rounded-xl text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 border border-transparent transition-all">
          <i class="fa-solid fa-ticket"></i> Catálogo de Sobres
        </a>
        <a routerLink="/payments" routerLinkActive="bg-white/10 text-white font-bold border-indigo-500" class="flex items-center gap-3 py-3 px-4 rounded-xl text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 border border-transparent transition-all">
          <i class="fa-solid fa-receipt"></i> Pagos por verificar
        </a>
        <a routerLink="/partners" routerLinkActive="bg-white/10 text-white font-bold border-indigo-500" class="flex items-center gap-3 py-3 px-4 rounded-xl text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 border border-transparent transition-all">
          <i class="fa-solid fa-handshake"></i> Partners/Afiliados
        </a>
        <a routerLink="/customers" routerLinkActive="bg-white/10 text-white font-bold border-indigo-500" class="flex items-center gap-3 py-3 px-4 rounded-xl text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 border border-transparent transition-all">
          <i class="fa-solid fa-users"></i> Clientes
        </a>
        <a routerLink="/sellers" routerLinkActive="bg-white/10 text-white font-bold border-indigo-500" class="flex items-center gap-3 py-3 px-4 rounded-xl text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 border border-transparent transition-all">
          <i class="fa-solid fa-user-tie"></i> Vendedores
        </a>
        <a routerLink="/settings" routerLinkActive="bg-white/10 text-white font-bold border-indigo-500" class="flex items-center gap-3 py-3 px-4 rounded-xl text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 border border-transparent transition-all">
          <i class="fa-solid fa-gear"></i> Configuración
        </a>
        }
      </nav>
      <div class="p-6 border-t border-white/5 text-center">
        <p class="text-[9px] font-black uppercase tracking-widest text-slate-500">© 2026 Sobre de Fortuna Digital Premium</p>
      </div>
    </aside>
  `
})
export class SidebarComponent {
  readonly auth = inject(AuthService);

  /** Solo aplica en celular: en escritorio el menú siempre está visible. */
  open = input(false);
  closed = output<void>();

  @HostListener('document:keydown.escape')
  onEscape() {
    if (this.open()) this.closed.emit();
  }
}
