import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export interface AuthResponse { token: string; name: string; email: string; role: 'Customer' | 'Admin'; }

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly storageKey = 'nextlevel-auth';
  readonly currentUser = signal<AuthResponse | null>(this.readStoredUser());

  register(name: string, email: string, password: string): Promise<AuthResponse> { return this.request('/api/auth/register', email, password, name); }

  login(email: string, password: string): Promise<AuthResponse> { return this.request('/api/auth/login', email, password); }

  logout(): void { localStorage.removeItem(this.storageKey); this.currentUser.set(null); }
  hasRole(role: AuthResponse['role']): boolean { return this.currentUser()?.role === role; }

  private setSession(response: AuthResponse): void { localStorage.setItem(this.storageKey, JSON.stringify(response)); this.currentUser.set(response); }
  private async request(url: string, email: string, password: string, name?: string): Promise<AuthResponse> {
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(name ? { name, email, password } : { email, password }), signal: AbortSignal.timeout(8000) });
    const body = await response.json().catch(() => null);
    if (!response.ok) { const error = new Error(body ?? 'Unable to complete request.'); Object.assign(error, { status: response.status, error: body }); throw error; }
    const result = body as AuthResponse;
    this.setSession(result);
    return result;
  }
  private readStoredUser(): AuthResponse | null {
    try { return JSON.parse(localStorage.getItem(this.storageKey) ?? 'null') as AuthResponse | null; }
    catch { return null; }
  }
}
