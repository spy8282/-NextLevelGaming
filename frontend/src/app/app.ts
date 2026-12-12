import { Component, inject } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { AuthService } from './core/auth.service';

@Component({
  imports: [RouterLink, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly authPage = toSignal(this.router.events.pipe(
    filter(event => event instanceof NavigationEnd),
    map(event => /^\/(login|register)(?:[?#]|$)/.test(event.urlAfterRedirects)),
  ), { initialValue: /^\/(login|register)(?:[?#]|$)/.test(this.router.url) });

  protected logout(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}
