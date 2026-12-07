import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Role } from '../models/erp.model';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isLoggedIn() ? true : inject(Router).createUrlTree(['/login']);
};

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isLoggedIn() ? inject(Router).createUrlTree(['/overview']) : true;
};

/** Usage: { canActivate: [roleGuard], data: { roles: ['Admin'] } } */
export const roleGuard: CanActivateFn = route => {
  const auth = inject(AuthService);
  const roles = (route.data['roles'] ?? []) as Role[];
  if (!auth.isLoggedIn()) return inject(Router).createUrlTree(['/login']);
  if (roles.length === 0 || auth.hasRole(...roles)) return true;
  return inject(Router).createUrlTree(['/overview']);
};

/** Users page: Admin or anyone with Can_Add_Users. */
export const usersGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.canManageUsers() ? true : inject(Router).createUrlTree(['/overview']);
};
