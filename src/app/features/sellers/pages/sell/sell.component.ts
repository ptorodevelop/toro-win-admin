import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { Sale, SaleContext, SalePaymentMethod, SellerService } from '../../services/seller.service';

/**
 * El vendedor digita los números del comprador, elige pack o precio base y cómo le pagaron.
 * Nada se aparta hasta "Registrar venta": antes puede quitar o agregar números libremente.
 */
@Component({
  selector: 'app-sell',
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
  <div class="space-y-8 max-w-3xl">
    <div>
      <h2 class="text-3xl font-black tracking-tighter uppercase text-slate-100">Registrar <span class="text-indigo-400">venta</span></h2>
      @if (ctx()?.raffle; as r) {
        <p class="text-slate-400 text-sm font-medium mt-2">
          Campaña <b class="text-white">{{ r.name }}</b> · números del {{ pad(r.number_from) }} al {{ pad(r.number_to) }} · $ {{ r.ticket_price | number }} c/u
        </p>
      }
    </div>

    @if (loading()) {
      <p class="text-slate-400">Cargando…</p>
    } @else if (!ctx()?.raffle) {
      <div class="glass-card rounded-3xl p-8 text-slate-300">No hay una campaña activa en este momento.</div>
    } @else if (done(); as sale) {
      <!-- Venta registrada -->
      <div class="glass-card rounded-3xl p-8 border border-emerald-500/30 space-y-4">
        <p class="text-emerald-400 font-black uppercase tracking-widest text-xs">
          <i class="fa-solid fa-circle-check"></i> {{ sale.status === 'paid' ? 'Venta pagada' : 'Comprobante en verificación' }}
        </p>
        <p class="text-3xl font-black text-white">{{ sale.code }} · $ {{ sale.amount | number }}</p>
        <p class="text-slate-300">{{ sale.buyer.name }} · {{ sale.buyer.phone }} {{ sale.envelope ? '· ' + sale.envelope : '· Precio base' }}</p>
        <div class="flex flex-wrap gap-2">
          @for (t of sale.tickets; track t) {
            <span class="px-3 py-1.5 rounded-lg bg-indigo-500/20 border border-indigo-500/30 text-indigo-200 font-mono font-black">✉️ {{ t }}</span>
          }
        </div>
        <p class="text-xs text-slate-400">
          {{ sale.status === 'paid'
            ? 'El comprador recibe sus números por WhatsApp. Recuerda entregar el efectivo en el cierre de caja.'
            : 'El administrador revisará el comprobante; el comprador recibe sus números cuando se apruebe.' }}
        </p>
        <div class="flex gap-3">
          <button (click)="reset()" class="btn-premium text-white font-black text-[10px] uppercase tracking-widest py-3.5 px-6 rounded-2xl">
            <i class="fa-solid fa-plus"></i> Nueva venta
          </button>
          <a routerLink="/my-sales" class="text-slate-300 font-black text-[10px] uppercase tracking-widest py-3.5 px-6 rounded-2xl border border-white/10">Ver mis ventas</a>
        </div>
      </div>
    } @else {
      <form (ngSubmit)="submit()" class="space-y-6">
        <!-- 1. Pack -->
        <section class="glass-card rounded-3xl p-6 space-y-4">
          <h3 class="text-xs font-black uppercase tracking-widest text-slate-400">1. Pack</h3>
          <div class="grid sm:grid-cols-2 gap-3">
            <label class="flex items-center gap-3 p-4 rounded-2xl border cursor-pointer" [ngClass]="envelopeId() === null ? 'border-indigo-500 bg-indigo-500/10' : 'border-white/10'">
              <input type="radio" name="envelope" [checked]="envelopeId() === null" (change)="choosePack(null)" />
              <span class="text-white font-bold">Precio base <span class="text-slate-400 font-normal">· $ {{ ctx()!.raffle!.ticket_price | number }} c/u</span></span>
            </label>
            @for (e of ctx()!.envelopes; track e.id) {
              <label class="flex items-center gap-3 p-4 rounded-2xl border cursor-pointer" [ngClass]="envelopeId() === e.id ? 'border-indigo-500 bg-indigo-500/10' : 'border-white/10'">
                <input type="radio" name="envelope" [checked]="envelopeId() === e.id" (change)="choosePack(e.id)" />
                <span class="text-white font-bold">{{ e.name }}
                  <span class="block text-xs text-slate-400 font-normal">$ {{ e.unit_price | number }} c/u · {{ e.discount_percent }}% dto · mín. {{ e.min_tickets }}</span>
                </span>
              </label>
            }
          </div>
        </section>

        <!-- 2. Números -->
        <section class="glass-card rounded-3xl p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-xs font-black uppercase tracking-widest text-slate-400">2. Números</h3>
            @if (numbers().length) {
              <button type="button" (click)="clear()" class="text-xs font-bold text-slate-400 hover:text-white">
                <i class="fa-solid fa-eraser"></i> Limpiar
              </button>
            }
          </div>

          <!-- Generar al azar -->
          <div class="flex flex-wrap items-center gap-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 p-4">
            <i class="fa-solid fa-shuffle text-indigo-300"></i>
            <span class="text-sm text-slate-200 font-bold">Generar al azar</span>
            <input type="number" name="generateCount" min="1" [max]="maxNumbers - numbers().length" [(ngModel)]="generateCount"
              class="w-20 bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-white font-mono text-center outline-none focus:border-indigo-500" />
            <button type="button" (click)="generate(generateCount)" [disabled]="busy() || generateCount < 1 || numbers().length >= maxNumbers"
              class="btn-premium text-white font-black text-[10px] uppercase tracking-widest py-2.5 px-4 rounded-xl disabled:opacity-40">
              {{ generating() ? 'Generando…' : 'Generar ' + (generateCount || 0) }}
            </button>
            @if (missing() > 0) {
              <button type="button" (click)="generate(missing())" [disabled]="busy()"
                class="px-4 py-2.5 rounded-xl border border-amber-400/40 text-amber-300 text-[10px] font-black uppercase tracking-widest hover:bg-amber-400/10 disabled:opacity-40">
                Completar {{ envelope()!.name }} (faltan {{ missing() }})
              </button>
            }
          </div>

          <div>
            <input name="numbers" [value]="numbersText" (input)="onNumbersInput($event)" (keydown)="onNumbersKeydown($event)"
              autocomplete="off" inputmode="decimal" placeholder="O escríbelos: 12, 345, 678"
              class="w-full bg-black/30 border border-white/10 rounded-2xl px-4 py-3 text-white font-mono text-lg focus:border-indigo-500 outline-none" />
            <p class="mt-1 text-[11px] text-slate-500">Se verifican solos mientras escribes. Toca ↻ para cambiar un número por otro libre.</p>
          </div>

          @if (numbers().length) {
            <div class="flex flex-wrap gap-2">
              @for (n of numbers(); track n) {
                <span class="inline-flex items-center gap-1 pl-3 pr-1.5 py-1 rounded-lg font-mono font-black border"
                  [ngClass]="isBad(n) ? 'bg-rose-500/20 border-rose-500/40 text-rose-300' : isFree(n) ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200' : 'bg-white/5 border-white/10 text-slate-200'"
                  [title]="isBad(n) ? (isOutOfRange(n) ? 'No existe en la campaña' : 'Ya vendido o apartado') : ''">
                  <span [class.line-through]="isBad(n)">{{ pad(n) }}</span>
                  @if (isBad(n)) {
                    <button type="button" (click)="replace(n)" [disabled]="busy()" class="px-1 text-rose-200 hover:text-white" aria-label="Cambiar por otro libre" title="Cambiar por otro libre">↻</button>
                  }
                  <button type="button" (click)="remove(n)" class="px-1 text-slate-400 hover:text-white" aria-label="Quitar">×</button>
                </span>
              }
            </div>
          }

          <div class="flex flex-wrap items-center gap-3 text-sm">
            @if (checking()) {
              <span class="text-slate-400"><i class="fa-solid fa-spinner fa-spin"></i> Verificando…</span>
            } @else if (badNumbers().length) {
              <span class="text-rose-400">
                {{ badNumbers().length }} {{ badNumbers().length === 1 ? 'número no está disponible' : 'números no están disponibles' }}: {{ formatList(badNumbers()) }}
              </span>
              <button type="button" (click)="replaceAllBad()" [disabled]="busy()"
                class="px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-200 text-[10px] font-black uppercase tracking-widest hover:bg-rose-500/30 disabled:opacity-40">
                ↻ Cambiar {{ badNumbers().length === 1 ? 'por otro libre' : 'todos por libres' }}
              </button>
            } @else if (availability() && numbers().length) {
              <span class="text-emerald-400"><i class="fa-solid fa-circle-check"></i> Todos los números están libres.</span>
            }
            @if (notice()) { <span class="text-amber-300">{{ notice() }}</span> }
          </div>
          @if (minError(); as m) { <p class="text-amber-300 text-sm">{{ m }}</p> }
        </section>

        <!-- 3. Comprador -->
        <section class="glass-card rounded-3xl p-6 grid sm:grid-cols-2 gap-4">
          <h3 class="sm:col-span-2 text-xs font-black uppercase tracking-widest text-slate-400">3. Comprador</h3>
          <input name="name" [(ngModel)]="buyer.name" required placeholder="Nombre *" class="bg-black/30 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none focus:border-indigo-500" />
          <input name="phone" [(ngModel)]="buyer.phone" required inputmode="tel" placeholder="Celular (WhatsApp) *" class="bg-black/30 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none focus:border-indigo-500" />
          <input name="email" [(ngModel)]="buyer.email" type="email" placeholder="Correo (opcional)" class="bg-black/30 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none focus:border-indigo-500" />
          <input name="document" [(ngModel)]="buyer.document" placeholder="Documento (opcional)" class="bg-black/30 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none focus:border-indigo-500" />
        </section>

        <!-- 4. Pago -->
        <section class="glass-card rounded-3xl p-6 space-y-4">
          <h3 class="text-xs font-black uppercase tracking-widest text-slate-400">4. Pago</h3>
          <div class="grid grid-cols-2 gap-3">
            <label class="p-4 rounded-2xl border cursor-pointer text-center font-bold" [ngClass]="method() === 'cash' ? 'border-emerald-500 bg-emerald-500/10 text-white' : 'border-white/10 text-slate-300'">
              <input type="radio" name="method" class="hidden" [checked]="method() === 'cash'" (change)="method.set('cash')" />
              <i class="fa-solid fa-money-bill-wave"></i> Efectivo
            </label>
            <label class="p-4 rounded-2xl border cursor-pointer text-center font-bold" [ngClass]="method() === 'transfer' ? 'border-indigo-500 bg-indigo-500/10 text-white' : 'border-white/10 text-slate-300'">
              <input type="radio" name="method" class="hidden" [checked]="method() === 'transfer'" (change)="method.set('transfer')" />
              <i class="fa-solid fa-building-columns"></i> Transferencia
            </label>
          </div>
          @if (method() === 'transfer') {
            <div class="grid sm:grid-cols-2 gap-4">
              <select name="transfer_method" [(ngModel)]="transferMethod" class="bg-black/30 border border-white/10 rounded-2xl px-4 py-3 text-white outline-none">
                <option value="" class="bg-slate-900">¿Por dónde llegó?</option>
                @for (m of ctx()!.transfer_methods; track m) { <option [value]="m" class="bg-slate-900">{{ m }}</option> }
              </select>
              <input type="file" accept="image/jpeg,image/png,image/webp" (change)="onFile($event)"
                class="text-sm text-slate-300 file:mr-3 file:rounded-xl file:border-0 file:bg-white/10 file:px-4 file:py-2 file:text-white" />
            </div>
            <p class="text-xs text-slate-400">La venta queda en verificación hasta que el administrador apruebe el comprobante.</p>
          } @else {
            <p class="text-xs text-slate-400">La venta queda pagada de inmediato. El efectivo queda a tu cargo hasta el cierre de caja.</p>
          }
        </section>

        <!-- Total y registrar -->
        <div class="glass-card rounded-3xl p-6 flex items-center justify-between gap-4">
          <div>
            <p class="text-[10px] font-black uppercase tracking-widest text-slate-400">{{ numbers().length }} números</p>
            <p class="text-3xl font-black text-yellow-400">$ {{ total() | number }}</p>
          </div>
          <button type="submit" [disabled]="!canSubmit() || saving()"
            class="btn-premium text-white font-black text-xs uppercase tracking-widest py-4 px-8 rounded-2xl disabled:opacity-40">
            {{ saving() ? 'Registrando…' : 'Registrar venta' }}
          </button>
        </div>
        @if (error()) { <p class="text-rose-400 text-sm font-bold">{{ error() }}</p> }
      </form>
    }
  </div>
  `
})
export class SellComponent implements OnInit, OnDestroy {
  private readonly service = inject(SellerService);

  readonly ctx = signal<SaleContext | null>(null);
  readonly loading = signal(true);
  readonly checking = signal(false);
  readonly generating = signal(false);
  readonly notice = signal('');
  readonly busy = computed(() => this.generating() || this.checking());
  readonly maxNumbers = 200;
  generateCount = 1;
  private checkTimer?: ReturnType<typeof setTimeout>;
  private checkSeq = 0;
  readonly saving = signal(false);
  readonly error = signal('');
  readonly done = signal<Sale | null>(null);
  readonly availability = signal<{ available: number[]; unavailable: number[] } | null>(null);
  readonly envelopeId = signal<number | null>(null);
  readonly method = signal<SalePaymentMethod>('cash');
  private readonly text = signal('');

  buyer = { name: '', phone: '', email: '', document: '' };
  transferMethod = '';
  proof: File | null = null;

  get numbersText(): string { return this.text(); }
  set numbersText(v: string) { this.text.set(v); }

  /** "12, 345 678" → [12, 345, 678] sin repetidos. */
  readonly numbers = computed(() => [...new Set((this.text().match(/\d+/g) ?? []).map(Number))]);

  readonly outOfRange = computed(() => {
    const r = this.ctx()?.raffle;
    return r ? this.numbers().filter(n => n < r.number_from || n > r.number_to).map(n => this.pad(n)) : [];
  });

  readonly envelope = computed(() => this.ctx()?.envelopes.find(e => e.id === this.envelopeId()) ?? null);

  readonly total = computed(() => {
    const unit = this.envelope()?.unit_price ?? this.ctx()?.raffle?.ticket_price ?? 0;
    return Math.round(this.numbers().length * unit);
  });

  /** Cuántos faltan para el mínimo del pack elegido. */
  readonly missing = computed(() => {
    const e = this.envelope();
    return e ? Math.max(0, e.min_tickets - this.numbers().length) : 0;
  });

  /** Ocupados o fuera del rango de la campaña. */
  readonly badNumbers = computed(() => this.numbers().filter(n => this.isBad(n)));

  readonly minError = computed(() => {
    const e = this.envelope();
    return e && this.numbers().length < e.min_tickets ? `${e.name} exige al menos ${e.min_tickets} números.` : '';
  });

  ngOnInit(): void {
    this.service.context().subscribe({
      next: c => { this.ctx.set(c); this.loading.set(false); },
      error: () => { this.loading.set(false); this.error.set('No se pudo cargar la campaña.'); },
    });
  }

  /**
   * Solo dígitos y comas (los espacios se aceptan para leer mejor).
   * Limpia también lo que se pega o dicta: "12-34;56" → "12,34,56".
   */
  onNumbersInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value
      .replace(/[^\d, ]+/g, ',')    // cualquier otro separador se vuelve coma
      .replace(/(\d)\s+(?=\d)/g, '$1,') // "100 200" (o un salto de línea pegado) → "100,200"
      .replace(/\s*,[\s,]*/g, ', ') // comas repetidas → una sola ", "
      .replace(/^[,\s]+/, '');      // sin coma al inicio

    if (clean !== input.value) {
      const caret = Math.max(0, (input.selectionStart ?? clean.length) - (input.value.length - clean.length));
      input.value = clean;
      input.setSelectionRange(caret, caret);
    }

    this.text.set(clean);
    this.notice.set('');
    this.scheduleCheck();
  }

  /**
   * Bloquea letras al teclear. Los símbolos (; - / .) no se bloquean: onNumbersInput los
   * convierte en coma, así "34;5" queda "34, 5" y no "345". Deja pasar atajos y flechas.
   */
  onNumbersKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey || event.key.length > 1) return;
    if (/\p{L}/u.test(event.key)) event.preventDefault();
  }

  pad(n: number): string {
    return String(n).padStart(this.ctx()?.raffle?.digits ?? 3, '0');
  }

  formatList(ns: number[]): string {
    return ns.map(n => this.pad(n)).join(', ');
  }

  ngOnDestroy(): void {
    clearTimeout(this.checkTimer);
  }

  isOutOfRange(n: number): boolean {
    const r = this.ctx()?.raffle;
    return !!r && (n < r.number_from || n > r.number_to);
  }

  isBad(n: number): boolean {
    return this.isOutOfRange(n) || !!this.availability()?.unavailable.includes(n);
  }

  isFree(n: number): boolean {
    return !!this.availability()?.available.includes(n);
  }

  /** Al elegir un pack, el generador propone lo que falta para su mínimo. */
  choosePack(id: number | null): void {
    this.envelopeId.set(id);
    const missing = this.missing();
    this.generateCount = missing > 0 ? missing : Math.max(1, this.envelope()?.min_tickets ?? 1);
  }

  remove(n: number): void {
    this.setNumbers(this.numbers().filter(x => x !== n));
  }

  clear(): void {
    this.setNumbers([]);
    this.notice.set('');
  }

  /** Agrega N números libres al azar (la API no repite los que ya están). */
  generate(count: number): void {
    const room = this.maxNumbers - this.numbers().length;
    const wanted = Math.min(Math.floor(count), room);
    if (wanted < 1) return;

    this.fetchRandom(wanted, this.numbers(), fresh => this.setNumbers([...this.numbers(), ...fresh], fresh));
  }

  /** Cambia un número ocupado o inexistente por otro libre, en el mismo lugar. */
  replace(n: number): void {
    this.fetchRandom(1, this.numbers(), ([fresh]) =>
      this.setNumbers(this.numbers().map(x => (x === n ? fresh : x)), [fresh]));
  }

  /** Cambia de una vez todos los no disponibles por libres. */
  replaceAllBad(): void {
    const bad = this.badNumbers();
    if (!bad.length) return;

    this.fetchRandom(bad.length, this.numbers(), fresh => {
      const swap = new Map(bad.map((b, i) => [b, fresh[i]]));
      // Si quedaban menos libres que los pedidos, los que no tienen reemplazo se quitan.
      this.setNumbers(this.numbers().flatMap(x => (swap.has(x) ? (swap.get(x) === undefined ? [] : [swap.get(x)!]) : [x])), fresh);
    });
  }

  check(): void {
    clearTimeout(this.checkTimer);
    const numbers = this.numbers().filter(n => !this.isOutOfRange(n));
    const seq = ++this.checkSeq;
    if (!numbers.length) {
      this.availability.set(this.numbers().length ? { available: [], unavailable: [] } : null);
      this.checking.set(false);
      return;
    }

    this.checking.set(true);
    this.service.check(numbers).subscribe({
      next: a => {
        if (seq !== this.checkSeq) return; // llegó tarde: ya se pidió otra verificación
        this.availability.set(a);
        this.checking.set(false);
      },
      error: () => { if (seq === this.checkSeq) this.checking.set(false); },
    });
  }

  /** Verifica medio segundo después de dejar de escribir. */
  private scheduleCheck(): void {
    clearTimeout(this.checkTimer);
    this.availability.set(null);
    this.checkSeq++;
    this.checking.set(false);
    if (this.numbers().length) this.checkTimer = setTimeout(() => this.check(), 500);
  }

  /**
   * Reemplaza la lista. Los números que la API acaba de dar como libres se pintan en verde al instante;
   * igual se vuelve a verificar todo por si alguien vendió algo mientras tanto.
   */
  private setNumbers(list: number[], knownFree: number[] = []): void {
    this.text.set(list.map(n => this.pad(n)).join(', '));
    const prev = this.availability();
    this.availability.set(list.length ? {
      available: [...new Set([...(prev?.available ?? []), ...knownFree])].filter(n => list.includes(n)),
      unavailable: (prev?.unavailable ?? []).filter(n => list.includes(n)),
    } : null);
    if (list.length) this.check();
  }

  private fetchRandom(count: number, exclude: number[], done: (numbers: number[]) => void): void {
    this.generating.set(true);
    this.notice.set('');
    this.error.set('');
    this.service.random(count, exclude).subscribe({
      next: r => {
        this.generating.set(false);
        if (r.numbers.length < count) this.notice.set(r.message);
        if (r.numbers.length) done(r.numbers);
      },
      error: (e: HttpErrorResponse) => {
        this.generating.set(false);
        this.error.set(e.error?.message ?? 'No se pudieron generar números.');
      },
    });
  }

  onFile(event: Event): void {
    this.proof = (event.target as HTMLInputElement).files?.[0] ?? null;
  }

  canSubmit(): boolean {
    return this.numbers().length > 0
      && !this.outOfRange().length
      && !this.minError()
      && !this.badNumbers().length
      && !!this.availability() && !this.checking()
      && !!this.buyer.name.trim() && !!this.buyer.phone.trim()
      && (this.method() === 'cash' || (!!this.transferMethod && !!this.proof));
  }

  submit(): void {
    if (!this.canSubmit()) return;

    const data = new FormData();
    this.numbers().forEach(n => data.append('numbers[]', String(n)));
    if (this.envelopeId() !== null) data.append('envelope_id', String(this.envelopeId()));
    data.append('payment_method', this.method());
    Object.entries(this.buyer).forEach(([k, v]) => { if (v.trim()) data.append(`buyer[${k}]`, v.trim()); });
    if (this.method() === 'transfer') {
      data.append('transfer_method', this.transferMethod);
      data.append('proof', this.proof!);
    }

    this.saving.set(true);
    this.error.set('');
    this.service.sell(data).subscribe({
      next: r => { this.done.set(r.data); this.saving.set(false); },
      error: (e: HttpErrorResponse) => {
        this.saving.set(false);
        const fieldErrors = e.error?.data && typeof e.error.data === 'object' ? Object.values(e.error.data).flat() : [];
        this.error.set((fieldErrors[0] as string) ?? e.error?.message ?? 'No se pudo registrar la venta.');
        // Si alguien más tomó un número, se vuelve a verificar para marcarlo.
        if (e.status === 409) this.check();
      },
    });
  }

  reset(): void {
    this.done.set(null);
    this.text.set('');
    this.availability.set(null);
    this.notice.set('');
    this.generateCount = 1;
    this.envelopeId.set(null);
    this.method.set('cash');
    this.buyer = { name: '', phone: '', email: '', document: '' };
    this.transferMethod = '';
    this.proof = null;
    this.error.set('');
  }
}
