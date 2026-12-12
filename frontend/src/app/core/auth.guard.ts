import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

type Role = 'Customer' | 'Admin';

export function authDestination(role: Role, requested: string | null): string {
  const home = role === 'Admin' ? '/admin' : '/customer';
  if (!requested || /[\\\u0000-\u001f\u007f]/.test(requested)) return home;
  const path = requested.split(/[?#]/, 1)[0];
  const allowed = role === 'Admin' ? /^\/admin(?:\/games)?$/ :
    /^\/customer(?:\/(?:bookings|games)(?:\/[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12})?|\/rewards)?$/i;
  if (!allowed.test(path)) return home;
  try { decodeURI(requested); return requested; }
  catch { return home; }
}

function portalGuard(role: Role): CanActivateFn {
  return (_, state) => {
    const user = inject(AuthService).currentUser();
    const router = inject(Router);
    if (user?.role === role) return true;
    if (user) return router.parseUrl(authDestination(user.role, null));
    return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  };
}

export const customerGuard = portalGuard('Customer');
export const adminGuard = portalGuard('Admin');

export const guestGuard: CanActivateFn = route => {
  const user = inject(AuthService).currentUser();
  return user ? inject(Router).parseUrl(authDestination(user.role, route.queryParamMap.get('returnUrl'))) : true;
};
