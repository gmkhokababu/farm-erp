import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard, usersGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'overview' },
      { path: 'overview', loadComponent: () => import('./features/dashboard/overview.component').then(m => m.OverviewComponent) },
      { path: 'transactions', loadComponent: () => import('./features/transactions/transactions.component').then(m => m.TransactionsComponent) },
      { path: 'batches', loadComponent: () => import('./features/batches/batches.component').then(m => m.BatchesComponent) },
      { path: 'dairy', loadComponent: () => import('./features/dairy/dairy.component').then(m => m.DairyComponent) },
      { path: 'land', loadComponent: () => import('./features/land/land.component').then(m => m.LandComponent) },
      {
        path: 'investors',
        canActivate: [roleGuard],
        data: { roles: ['Admin', 'ManagingPartner', 'Investor'] },
        loadComponent: () => import('./features/investors/investors.component').then(m => m.InvestorsComponent)
      },
      { path: 'users', canActivate: [usersGuard], loadComponent: () => import('./features/users/users.component').then(m => m.UsersComponent) },
      { path: 'changelog', loadComponent: () => import('./features/changelog/changelog.component').then(m => m.ChangelogComponent) }
    ]
  },
  { path: '**', redirectTo: '' }
];
