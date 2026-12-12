import { HttpInterceptorFn } from '@angular/common/http';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  try {
    const session = JSON.parse(localStorage.getItem('nextlevel-auth') ?? 'null') as { token?: string } | null;
    if (session?.token) request = request.clone({ setHeaders: { Authorization: `Bearer ${session.token}` } });
  } catch { /* Ignore malformed local storage. */ }
  return next(request);
};
