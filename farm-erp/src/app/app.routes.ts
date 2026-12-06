// ManagingPartner role ke dashboard ebong admin route e access dewar jonno roles list update kora holo
import { Routes } from '@angular/router';
import { Login } from './features/login/login';
import { roleGuard } from './core/guards/role-guard';

export const routes: Routes = [
  // default route khule login e niye jabe
  { path: '', redirectTo: 'login', pathMatch: 'full' },

  // login page sobar jonno open
  { path: 'login', component: Login },

  // dashboard route - logged-in sob role (Admin, ManagingPartner, Investor, Staff) dhukte parbe
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./features/dashboard/dashboard').then((m) => m.Dashboard),
    canActivate: [roleGuard],
    data: { roles: ['Admin', 'ManagingPartner', 'Investor', 'Staff'] }
  },

  // admin & managing partner route - profit share ebong high-level management er jonno
  {
    path: 'admin',
    loadComponent: () =>
      import('./features/dashboard/dashboard').then((m) => m.Dashboard),
    canActivate: [roleGuard],
    data: { roles: ['Admin', 'ManagingPartner'] }
  },

  // fallback route - vul URL dile login e pathabe
  { path: '**', redirectTo: 'login' }
];