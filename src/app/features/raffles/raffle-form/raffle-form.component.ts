import { Component, OnInit, inject } from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { RaffleService } from '../../../core/services/raffle.service';
import { RaffleEnvelopeSetting } from '../../../core/models/raffle.interface';
import { environment } from '../../../../environments/environment';

/** Valor para FormData: los interruptores viajan como "1"/"0" (Laravel no acepta "true"/"false") y null como vacío. */
function toFormValue(value: unknown): string {
  if (typeof value === 'boolean') return value ? '1' : '0';
  return value === null || value === undefined ? '' : String(value);
}

/** Convierte una fecha ISO al valor "YYYY-MM-DDTHH:mm" de un input datetime-local en hora de Colombia. */
export function toBogotaInputValue(iso: string): string {
  const date = new Date(iso);
  if (isNaN(date.getTime())) return '';
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Bogota',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(date).map(p => [p.type, p.value]),
  );
  return `${parts['year']}-${parts['month']}-${parts['day']}T${parts['hour']}:${parts['minute']}`;
}

@Component({
    selector: 'app-raffle-form',
    imports: [CommonModule, ReactiveFormsModule, RouterLink],
    template: `
    <div class="space-y-8 max-w-4xl mx-auto">
      <div class="flex items-center justify-between">
        <h2 class="text-3xl font-black tracking-tighter uppercase text-white">
          {{ isEditing ? 'Configurar' : 'Crear' }} <span class="text-indigo-400">Sorteo Digital</span>
        </h2>
        <a routerLink="/raffles" class="text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-white transition flex items-center gap-2">
          <i class="fa-solid fa-arrow-left"></i> Retornar
        </a>
      </div>
    
      <div class="glass-card rounded-[2.5rem] p-10 relative overflow-hidden">
        <div class="absolute top-0 right-0 w-64 h-64 bg-indigo-600/10 blur-3xl rounded-full pointer-events-none"></div>
    
        <form [formGroup]="raffleForm" (ngSubmit)="onSubmit()" class="space-y-8 relative z-10">
    
          <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
            <!-- Name -->
            <div class="md:col-span-2">
              <label for="name" class="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Denominación Oficial</label>
              <input id="name" formControlName="name" type="text" class="block w-full rounded-2xl bg-black/40 text-white placeholder-slate-600 focus:border-indigo-500 focus:ring-indigo-500 text-sm px-6 py-4 border border-white/10 outline-none transition-all">
            </div>
    
            <!-- Type -->
            <div>
              <label for="type" class="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Clase de Activo</label>
              <select id="type" formControlName="type" class="block w-full rounded-2xl bg-black/80 text-white placeholder-slate-600 focus:border-indigo-500 focus:ring-indigo-500 text-sm px-6 py-4 border border-white/10 outline-none transition-all cursor-pointer">
                <option value="product">Bien Físico</option>
                <option value="money">Capital</option>
              </select>
            </div>
    
            <!-- Prize Description -->
            <div class="md:col-span-1">
              <label for="prize_description" class="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Garantía / Premio</label>
              <input id="prize_description" formControlName="prize_description" type="text" class="block w-full rounded-2xl bg-black/40 text-white placeholder-slate-600 focus:border-indigo-500 focus:ring-indigo-500 text-sm px-6 py-4 border border-white/10 outline-none transition-all">
            </div>
    
            <!-- Description -->
            <div class="md:col-span-2">
              <label for="description" class="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Condiciones Particulares</label>
              <textarea id="description" formControlName="description" rows="3" class="block w-full rounded-2xl bg-black/40 text-white placeholder-slate-600 focus:border-indigo-500 focus:ring-indigo-500 text-sm px-6 py-4 border border-white/10 outline-none transition-all custom-scroll"></textarea>
            </div>
    
            <!-- Price (ticket_price) -->
            <div>
              <label for="ticket_price" class="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Cotización por Token ($)</label>
              <input id="ticket_price" formControlName="ticket_price" type="number" min="0" step="0.01" class="block w-full rounded-2xl bg-black/40 text-white placeholder-slate-600 focus:border-indigo-500 focus:ring-indigo-500 text-sm px-6 py-4 border border-white/10 outline-none transition-all">
            </div>
    
            <!-- Rango de boletas (number_from / number_to) -->
            <div class="grid grid-cols-2 gap-4">
              <div>
                <label for="number_from" class="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Número Inicial</label>
                <input id="number_from" formControlName="number_from" type="number" min="0" class="block w-full rounded-2xl bg-black/40 text-white placeholder-slate-600 focus:border-indigo-500 focus:ring-indigo-500 text-sm px-6 py-4 border border-white/10 outline-none transition-all disabled:opacity-50">
              </div>
              <div>
                <label for="number_to" class="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Número Final</label>
                <input id="number_to" formControlName="number_to" type="number" min="1" class="block w-full rounded-2xl bg-black/40 text-white placeholder-slate-600 focus:border-indigo-500 focus:ring-indigo-500 text-sm px-6 py-4 border border-white/10 outline-none transition-all disabled:opacity-50">
              </div>
              <p class="col-span-2 text-[10px] text-slate-500 -mt-2">
                {{ totalTickets }} boletas. Usa 0 a 999 para jugar con las 3 últimas cifras de la lotería.
                @if (isEditing) {
                  <span>El rango no se puede cambiar después de crear la rifa.</span>
                }
              </p>
            </div>
    
            <!-- End Date (draw_at) -->
            <div class="md:col-span-2">
              <label for="draw_at" class="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Programación del Sorteo</label>
              <input id="draw_at" formControlName="draw_at" type="datetime-local" class="block w-full rounded-2xl bg-black/40 text-white placeholder-slate-600 focus:border-indigo-500 focus:ring-indigo-500 text-sm px-6 py-4 border border-white/10 outline-none transition-all [color-scheme:dark]">
            </div>
    
            <!-- Experiencia del cliente: cada campaña decide qué funciones usa -->
            <div class="md:col-span-2 rounded-3xl border border-white/10 bg-white/[0.03] p-6 space-y-4">
              <div>
                <h3 class="text-[10px] font-black uppercase tracking-widest text-indigo-300">Experiencia del cliente</h3>
                <p class="text-xs text-slate-400 mt-1">Activa o desactiva estas funciones solo para esta campaña.</p>
              </div>

              <div>
                <label for="lottery_name" class="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Lotería con la que juega</label>
                <input id="lottery_name" formControlName="lottery_name" type="text" maxlength="120" placeholder="Ej: Lotería de Risaralda"
                  class="block w-full rounded-2xl bg-black/40 text-white placeholder-slate-600 text-sm px-6 py-4 border border-white/10 outline-none focus:border-indigo-500">
                <p class="text-[11px] text-slate-500 mt-1">Aparece en el resultado de la tienda y en el aviso por WhatsApp.</p>
              </div>

              <div class="grid gap-3 md:grid-cols-2">
                <label class="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/20 p-4 cursor-pointer hover:border-indigo-500/40">
                  <input type="checkbox" formControlName="show_countdown" class="mt-0.5 h-5 w-5 shrink-0 accent-indigo-500">
                  <span>
                    <span class="block text-sm font-bold text-white">Contador regresivo</span>
                    <span class="block text-xs text-slate-400 mt-0.5">Muestra en la tienda cuánto falta para el sorteo.</span>
                  </span>
                </label>
                <label class="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/20 p-4 cursor-pointer hover:border-indigo-500/40">
                  <input type="checkbox" formControlName="show_result_publicly" class="mt-0.5 h-5 w-5 shrink-0 accent-indigo-500">
                  <span>
                    <span class="block text-sm font-bold text-white">Resultado en la tienda</span>
                    <span class="block text-xs text-slate-400 mt-0.5">Muestra el número ganador en la tienda después del sorteo.</span>
                  </span>
                </label>
                <label class="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/20 p-4 cursor-pointer hover:border-indigo-500/40">
                  <input type="checkbox" formControlName="show_winner_name" class="mt-0.5 h-5 w-5 shrink-0 accent-indigo-500">
                  <span>
                    <span class="block text-sm font-bold text-white">Nombre del ganador</span>
                    <span class="block text-xs text-slate-400 mt-0.5">Muestra solo su nombre e inicial, por ejemplo "Pedro T.".</span>
                  </span>
                </label>
                <label class="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/20 p-4 cursor-pointer hover:border-indigo-500/40">
                  <input type="checkbox" formControlName="announce_result_to_participants" class="mt-0.5 h-5 w-5 shrink-0 accent-indigo-500">
                  <span>
                    <span class="block text-sm font-bold text-white">Avisar el resultado por WhatsApp</span>
                    <span class="block text-xs text-slate-400 mt-0.5">Envía el número ganador a todos los que compraron, también a quienes no ganaron. Apagado por defecto.</span>
                  </span>
                </label>
                <label class="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/20 p-4 cursor-pointer hover:border-indigo-500/40">
                  <input type="checkbox" formControlName="payment_reminder_enabled" class="mt-0.5 h-5 w-5 shrink-0 accent-indigo-500">
                  <span>
                    <span class="block text-sm font-bold text-white">Recordatorio de pago</span>
                    <span class="block text-xs text-slate-400 mt-0.5">Avisa por WhatsApp a quien reservó y no ha subido el comprobante. Apagado por defecto.</span>
                  </span>
                </label>
              </div>

              <div class="grid gap-4 md:grid-cols-2">
                <div>
                  <label for="payment_reminder_minutes_before" class="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Recordar minutos antes de vencer</label>
                  <input id="payment_reminder_minutes_before" formControlName="payment_reminder_minutes_before" type="number" min="1" max="30"
                    class="block w-full rounded-2xl bg-black/40 text-white text-sm px-6 py-4 border border-white/10 outline-none focus:border-indigo-500">
                  <p class="text-[11px] text-slate-500 mt-1">Entre 1 y 30. La reserva dura lo configurado en Medios de pago.</p>
                </div>
                <div>
                  <label for="result_display_days" class="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Días que se muestra el resultado</label>
                  <input id="result_display_days" formControlName="result_display_days" type="number" min="1" max="60"
                    class="block w-full rounded-2xl bg-black/40 text-white text-sm px-6 py-4 border border-white/10 outline-none focus:border-indigo-500">
                  <p class="text-[11px] text-slate-500 mt-1">Entre 1 y 60 días después del sorteo.</p>
                </div>
              </div>
            </div>

            <!-- Image Path Upload -->
            <div class="md:col-span-2">
              <label for="image_path" class="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-4">Arte Promocional Oficial</label>
              <!-- Thumbnail Preview -->
              @if (fullImageUrl && !selectedFile) {
                <div class="mt-2 mb-6 p-4 rounded-3xl border border-white/10 bg-black/20 text-center relative max-w-sm mx-auto overflow-hidden">
                  <div class="absolute inset-0 bg-indigo-500/5 z-0"></div>
                  <img [src]="fullImageUrl" alt="Vista previa de la Rifa" class="h-40 object-contain rounded-xl shadow-2xl relative z-10 mx-auto" />
                </div>
              }
              <div class="relative w-full">
                <input id="image_path" type="file" (change)="onFileSelected($event)" accept="image/png, image/jpeg, image/jpg, image/webp"
                  class="block w-full text-sm text-slate-400 file:mr-4 file:py-3 file:px-6 file:rounded-2xl file:border-0 file:text-[10px] file:font-black file:uppercase file:tracking-widest file:bg-white/10 file:text-white hover:file:bg-indigo-500 file:transition-all file:cursor-pointer cursor-pointer border border-white/5 rounded-2xl bg-black/20 p-2">
                </div>
              </div>
            </div>
    
            <!-- Paquetes (sobres) de la rifa: mínimo y % de descuento -->
            <div class="pt-8 border-t border-white/10">
              <div class="flex items-center justify-between mb-2">
                <h3 class="text-[10px] font-black uppercase tracking-widest text-slate-400">Paquetes de la Rifa</h3>
                <span class="text-[10px] text-slate-500">Precio base: $ {{ ticketPrice | number:'1.0-2' }} c/u</span>
              </div>
              <p class="text-xs text-slate-500 mb-6">Activa los paquetes que se venden en esta rifa y define el mínimo de boletas y el descuento de cada uno. Las boletas extra se cobran al mismo precio con descuento.</p>
    
              @if (envelopes.length === 0) {
                <div class="text-xs text-slate-500 italic">No hay paquetes activos para configurar.</div>
              }
    
              <div formArrayName="envelopes" class="space-y-4">
                @for (group of envelopes.controls; track group; let i = $index) {
                  <div [formGroupName]="i"
                    class="rounded-2xl border p-5 transition-all"
                    [ngClass]="group.get('included')?.value ? 'border-indigo-500/40 bg-indigo-500/5' : 'border-white/10 bg-black/20 opacity-60'">
                    <div class="flex flex-col md:flex-row md:items-center gap-4">
                      <label class="flex items-center gap-3 md:w-1/3 cursor-pointer">
                        <input type="checkbox" formControlName="included" class="h-5 w-5 accent-indigo-500 cursor-pointer" [attr.aria-label]="'Incluir ' + group.get('name')?.value">
                        <i class="fa-solid {{ group.get('icon')?.value }} text-indigo-300"></i>
                        <span class="text-sm font-black text-white">{{ group.get('name')?.value }}</span>
                      </label>
                      @if (group.get('included')?.value) {
                        <div class="grid grid-cols-2 gap-4 flex-1">
                          <div>
                            <label [for]="'min_tickets_' + i" class="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Mínimo de boletas</label>
                            <input [id]="'min_tickets_' + i" formControlName="min_tickets" type="number" min="1" step="1" class="block w-full rounded-xl bg-black/40 text-white text-sm px-4 py-3 border border-white/10 outline-none focus:border-indigo-500">
                          </div>
                          <div>
                            <label [for]="'discount_' + i" class="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Descuento (%)</label>
                            <input [id]="'discount_' + i" formControlName="discount_percent" type="number" min="0" max="100" step="0.5" class="block w-full rounded-xl bg-black/40 text-white text-sm px-4 py-3 border border-white/10 outline-none focus:border-indigo-500">
                          </div>
                        </div>
                      }
                    </div>
                    @if (group.get('included')?.value) {
                      <div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span class="text-slate-300">
                          {{ group.get('min_tickets')?.value || 0 }} × $ {{ unitPrice(group) | number:'1.0-2' }} =
                          <strong class="text-white">$ {{ packTotal(group) | number:'1.0-0' }}</strong>
                          @if (discountOf(group) > 0) {
                            <span class="text-slate-500 line-through ml-2">$ {{ (group.get('min_tickets')?.value || 0) * ticketPrice | number:'1.0-0' }}</span>
                          }
                        </span>
                        <label class="flex items-center gap-2 text-slate-400 cursor-pointer">
                          <input type="checkbox" formControlName="is_active" class="accent-emerald-500"> Visible para la venta
                        </label>
                        @if (group.invalid) {
                          <span class="w-full text-red-400 font-bold">El mínimo debe ser al menos 1 y el descuento entre 0 y 100.</span>
                        }
                      </div>
                    }
                  </div>
                }
              </div>
    
              @if (envelopes.length > 0 && includedCount === 0) {
                <p class="mt-4 text-xs font-bold text-amber-400">
                  <i class="fa-solid fa-triangle-exclamation mr-1"></i> Incluye al menos un paquete: sin paquetes no se pueden vender boletas.
                </p>
              }
            </div>
    
            @if (successMessage) {
              <div class="rounded-2xl bg-emerald-500/10 p-6 border border-emerald-500/30">
                <div class="text-[10px] text-emerald-400 font-black tracking-widest uppercase"><i class="fa-solid fa-check-circle mr-2"></i> {{ successMessage }}</div>
              </div>
            }
    
            @if (errorMessage) {
              <div class="rounded-2xl bg-red-500/10 p-6 border border-red-500/30">
                <div class="text-xs font-bold text-red-400 whitespace-pre-wrap"><i class="fa-solid fa-triangle-exclamation mr-2"></i> {{ errorMessage }}</div>
              </div>
            }
    
            <div class="flex justify-end pt-8 border-t border-white/10">
              <button type="submit" [disabled]="raffleForm.invalid || isSaving || includedCount === 0" class="inline-flex justify-center items-center px-10 py-5 btn-premium shadow-xl rounded-2xl text-white font-black text-xs uppercase tracking-widest disabled:opacity-50 transition-all">
                @if (!isSaving) {
                  <i class="fa-solid fa-floppy-disk mr-3 text-lg"></i>
                }
                @if (isSaving) {
                  <svg class="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                }
                {{ isSaving ? 'Guardando Registro...' : (isEditing ? 'Sellar Cambios' : 'Acuñar Oficialmente') }}
              </button>
            </div>
    
          </form>
        </div>
      </div>
    `
})
export class RaffleFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private raffleService = inject(RaffleService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  isEditing = false;
  isSaving = false;
  raffleId: string | null = null;
  errorMessage = '';
  successMessage = '';
  selectedFile: File | null = null;
  fullImageUrl: string | null = null;

  raffleForm: FormGroup = this.fb.group({
    name: ['', Validators.required],
    type: ['product', Validators.required],
    description: [''],
    prize_description: ['', Validators.required],
    ticket_price: [0, [Validators.required, Validators.min(0)]],
    number_from: [1, [Validators.required, Validators.min(0)]],
    number_to: [100, [Validators.required, Validators.min(1)]],
    draw_at: ['', Validators.required],
    // Experiencia del cliente (por campaña); los valores iniciales son los mismos de la API.
    lottery_name: [''],
    show_countdown: [true],
    show_result_publicly: [true],
    show_winner_name: [true],
    // Apagados por defecto: por WhatsApp no se avisa a quienes no ganaron ni se recuerda el pago.
    announce_result_to_participants: [false],
    payment_reminder_enabled: [false],
    payment_reminder_minutes_before: [5, [Validators.required, Validators.min(1), Validators.max(30)]],
    result_display_days: [7, [Validators.required, Validators.min(1), Validators.max(60)]],
    envelopes: this.fb.array([])
  });

  get envelopes(): FormArray {
    return this.raffleForm.get('envelopes') as FormArray;
  }

  get ticketPrice(): number {
    return Number(this.raffleForm.get('ticket_price')?.value) || 0;
  }

  get totalTickets(): number {
    const from = Number(this.raffleForm.get('number_from')?.value) || 0;
    const to = Number(this.raffleForm.get('number_to')?.value) || 0;
    return Math.max(0, to - from + 1);
  }

  get includedCount(): number {
    return this.envelopes.controls.filter(g => g.get('included')?.value).length;
  }

  discountOf(group: AbstractControl): number {
    return Math.min(Math.max(Number(group.get('discount_percent')?.value) || 0, 0), 100);
  }

  /** Mismo cálculo que el backend (RaffleEnvelope::unitPriceFor / priceFor). */
  unitPrice(group: AbstractControl): number {
    return Math.round(this.ticketPrice * (1 - this.discountOf(group) / 100) * 100) / 100;
  }

  packTotal(group: AbstractControl): number {
    return Math.round((Number(group.get('min_tickets')?.value) || 0) * this.unitPrice(group));
  }

  ngOnInit() {
    this.raffleId = this.route.snapshot.paramMap.get('id');
    if (this.raffleId) {
      this.isEditing = true;
      // El rango define las boletas ya generadas: no se edita.
      this.raffleForm.get('number_from')?.disable();
      this.raffleForm.get('number_to')?.disable();
      this.loadRaffle(this.raffleId);
    } else {
      this.raffleService.getEnvelopeOptions().subscribe({
        next: (options) => this.setEnvelopes(options),
        error: () => this.errorMessage = 'No se pudieron cargar los paquetes.'
      });
    }
  }

  private setEnvelopes(settings: RaffleEnvelopeSetting[]) {
    this.envelopes.clear();
    settings.forEach(s => this.envelopes.push(this.fb.group({
      envelope_id: [s.envelope_id],
      name: [s.name],
      icon: [s.icon || 'fa-envelope'],
      included: [this.isEditing ? s.included : true],
      is_active: [s.is_active ?? true],
      min_tickets: [s.min_tickets || 1, [Validators.required, Validators.min(1)]],
      discount_percent: [Number(s.discount_percent) || 0, [Validators.required, Validators.min(0), Validators.max(100)]],
    })));
  }

  loadRaffle(id: string) {
    this.raffleService.getRaffle(id).subscribe({
      next: (r: any) => {
        // La API envía la fecha en UTC (p. ej. 2027-01-01T01:00:00Z) y la guarda como
        // hora de Colombia. El input datetime-local debe mostrar la hora de Colombia;
        // con toISOString() mostraba la hora UTC y cada guardado corría el sorteo 5 horas.
        const safeFormatDate = (d: string) => d ? toBogotaInputValue(d) : '';
        
        if (r.image_path) {
           // We derive the storage URL from the apiUrl (e.g. replacing /api with /storage/)
           const baseStorageUrl = environment.apiUrl.replace(/\/api\/?$/, '/storage/');
           this.fullImageUrl = baseStorageUrl + r.image_path;
        }

        this.raffleForm.patchValue({
          name: r.name,
          type: r.type || 'product',
          description: r.description,
          prize_description: r.prize_description,
          ticket_price: r.ticket_price,
          number_from: r.number_from ?? 1,
          number_to: r.number_to,
          draw_at: safeFormatDate(r.draw_at),
          lottery_name: r.lottery_name ?? '',
          show_countdown: r.show_countdown ?? true,
          show_result_publicly: r.show_result_publicly ?? true,
          show_winner_name: r.show_winner_name ?? true,
          announce_result_to_participants: r.announce_result_to_participants ?? false,
          payment_reminder_enabled: r.payment_reminder_enabled ?? false,
          payment_reminder_minutes_before: r.payment_reminder_minutes_before ?? 5,
          result_display_days: r.result_display_days ?? 7,
        });
        this.setEnvelopes(r.envelopes || []);
      },
      error: () => this.errorMessage = 'No se pudo cargar la rifa'
    });
  }

  onFileSelected(event: any) {
    const file: File = event.target.files[0];
    if (file) {
      this.selectedFile = file;
    }
  }

  onSubmit() {
    if (this.raffleForm.invalid) {
       this.errorMessage = 'Por favor completa todos los campos requeridos.';
       return;
    }
    this.isSaving = true;
    this.errorMessage = '';
    this.successMessage = '';

    // Utilizando FormData para soportar la subida del archivo (image_path) y los inputs de texto
    const formData = new FormData();
    const formVals = this.raffleForm.value;

    Object.keys(formVals).filter(key => key !== 'envelopes').forEach(key => {
      formData.append(key, toFormValue(formVals[key]));
    });

    // Paquetes incluidos con su mínimo y descuento (multipart: envelopes[i][campo])
    (formVals.envelopes as any[]).filter(e => e.included).forEach((e, i) => {
      formData.append(`envelopes[${i}][envelope_id]`, String(e.envelope_id));
      formData.append(`envelopes[${i}][min_tickets]`, String(e.min_tickets));
      formData.append(`envelopes[${i}][discount_percent]`, String(e.discount_percent));
      formData.append(`envelopes[${i}][is_active]`, e.is_active ? '1' : '0');
    });

    if (this.selectedFile) {
       // La API rule para el input dice req->file('image_path')
       formData.append('image_path', this.selectedFile);
    }
    
    // Si estamos editando y usando FormData, a veces Laravel requiere un spoffing "_method=PUT"
    if (this.isEditing) {
       formData.append('_method', 'PUT');
    }

    const obs$ = this.isEditing 
      ? this.raffleService.updateRaffle(this.raffleId!, formData)
      : this.raffleService.createRaffle(formData);

    obs$.subscribe({
      next: (res) => {
        this.isSaving = false;
        this.successMessage = res.message || 'La rifa se guardó exitosamente.';
        // Wait gracefully so the user reads the message before leaving
        setTimeout(() => this.router.navigate(['/raffles']), 1800);
      },
      error: (err) => {
        this.isSaving = false;
        // Transformar Laravel Validation Error a un mensaje legible
        // La API devuelve los errores de validación en `data` (BaseFormRequest); otras versiones en `errors`
        const validationErrors = err.error?.errors || (err.status === 422 ? err.error?.data : null);
        if (validationErrors) {
            const errs = Object.values(validationErrors).flat().join('\n');
            this.errorMessage = errs;
        } else {
            this.errorMessage = err.error?.message || err.message || 'Error grave al comunicarse con el servidor.';
        }
      }
    });
  }
}
