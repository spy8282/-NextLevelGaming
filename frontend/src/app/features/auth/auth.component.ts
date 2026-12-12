import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { authDestination } from '../../core/auth.guard';
import { AuthService } from '../../core/auth.service';
import { AuthShowcaseComponent } from './auth-showcase.component';

@Component({
  selector: 'app-auth', imports: [FormsModule, RouterLink, AuthShowcaseComponent],
  templateUrl: './auth.component.html', styleUrl: './auth.component.scss',
})
export class AuthComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly registerMode = this.route.snapshot.data['mode'] === 'register';
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly showPassword = signal(false);
  protected readonly showConfirmation = signal(false);
  protected name = '';
  protected email = '';
  protected password = '';
  protected confirmation = '';

  protected get strength(): number {
    if (!this.password) return 0;
    if (this.password.length < 8) return 1;
    const mixed = /[a-z]/.test(this.password) && /[A-Z]/.test(this.password) && /[^a-z]/i.test(this.password);
    return this.password.length >= 12 && mixed ? 3 : 2;
  }

  protected get strengthLabel(): string { return ['Not entered', 'Weak', 'Fair', 'Strong'][this.strength]; }

  protected async submit(form: NgForm): Promise<void> {
    if (this.busy()) return;
    this.error.set('');
    if (form.invalid || (this.registerMode && (this.name.trim().length < 2 || this.password !== this.confirmation))) return;

    this.busy.set(true);
    try {
      const result = this.registerMode
        ? await this.auth.register(this.name.trim(), this.email.trim(), this.password)
        : await this.auth.login(this.email.trim(), this.password);
      await this.router.navigateByUrl(authDestination(result.role, this.route.snapshot.queryParamMap.get('returnUrl')));
    } catch (error: unknown) {
      const failure = error as { name?: string; status?: number; error?: unknown };
      if (failure?.name === 'TimeoutError' || failure?.name === 'TypeError' || failure?.status === 0) {
        this.error.set('The sign-in service is unavailable. Try again in a moment.');
      } else if (failure?.status === 401) {
        this.error.set('The email or password is incorrect.');
      } else if (failure?.status === 409 && this.registerMode) {
        this.error.set('An account already exists for this email.');
      } else {
        this.error.set(typeof failure?.error === 'string' ? failure.error : 'Unable to continue. Check your details and try again.');
      }
    } finally { this.busy.set(false); }
  }
}
