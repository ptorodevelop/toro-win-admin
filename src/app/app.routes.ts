import { Routes } from '@angular/router';
import { LoginComponent } from './features/auth/login/login.component';
import { LayoutComponent } from './shared/components/layout/layout.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { authGuard } from './core/guards/auth.guard';
import { homeRedirectGuard, roleGuard } from './core/guards/role.guard';
import { RaffleListComponent } from './features/raffles/raffle-list/raffle-list.component';
import { RaffleFormComponent } from './features/raffles/raffle-form/raffle-form.component';
import { RaffleDetailComponent } from './features/raffles/raffle-detail/raffle-detail.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  {
    path: '',
    component: LayoutComponent,
    canActivate: [authGuard],
    children: [
      // Cada rol entra a su propio inicio.
      { path: '', pathMatch: 'full', canActivate: [homeRedirectGuard], children: [] },

      // ── Vendedor: solo vender y ver sus ventas ──
      {
        path: '',
        canActivateChild: [roleGuard('seller')],
        children: [
          {
            path: 'sell',
            loadComponent: () => import('./features/sellers/pages/sell/sell.component').then(m => m.SellComponent)
          },
          {
            path: 'my-sales',
            loadComponent: () => import('./features/sellers/pages/my-sales/my-sales.component').then(m => m.MySalesComponent)
          },
        ]
      },

      // ── Administrador ──
      {
        path: '',
        canActivateChild: [roleGuard('admin')],
        children: [
          { path: 'dashboard', component: DashboardComponent },
          { path: 'raffles', component: RaffleListComponent },
          { path: 'raffles/new', component: RaffleFormComponent },
          { path: 'raffles/:id', component: RaffleDetailComponent },
          { path: 'raffles/:id/edit', component: RaffleFormComponent },
          {
            path: 'payments',
            loadComponent: () => import('./features/payments/pages/payment-reviews/payment-reviews.component').then(m => m.PaymentReviewsComponent)
          },
          // La configuración de pagos ahora vive en Configuración; el enlace viejo sigue sirviendo.
          { path: 'payments/settings', redirectTo: 'settings' },
          {
            path: 'settings',
            loadComponent: () => import('./features/settings/pages/settings/settings.component').then(m => m.SettingsComponent)
          },
          {
            path: 'customers',
            loadComponent: () => import('./features/customers/pages/customer-list/customer-list.component').then(m => m.CustomerListComponent)
          },
          {
            path: 'partners',
            loadComponent: () => import('./features/partners/pages/partner-list/partner-list.component').then(m => m.PartnerListComponent)
          },
          {
            path: 'sellers',
            loadComponent: () => import('./features/sellers/pages/seller-admin/seller-admin.component').then(m => m.SellerAdminComponent)
          },
        ]
      },
    ]
  },
  { path: '**', redirectTo: '' }
];
