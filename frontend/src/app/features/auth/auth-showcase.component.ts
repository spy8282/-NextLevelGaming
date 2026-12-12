import { Component } from '@angular/core';

@Component({
  selector: 'app-auth-showcase', styleUrl: './auth-showcase.component.scss',
  template: `
    <div class="auth-showcase" (pointermove)="moveController($event)" (pointerleave)="resetController($event)">
      <div class="auth-showcase-copy">
        <p class="eyebrow">NextLevel Gaming Lounge</p>
        <h1>Play beyond <span>the ordinary.</span></h1>
      </div>
      <div class="controller-position" aria-hidden="true">
        <img class="auth-controller" src="/images/auth-controller.webp" alt="" width="1020" height="680" fetchpriority="high" />
      </div>
    </div>
  `,
})
export class AuthShowcaseComponent {
  protected moveController(event: PointerEvent): void {
    if (event.pointerType !== 'mouse' || !window.matchMedia('(min-width: 901px) and (prefers-reduced-motion: no-preference)').matches) return;
    const panel = event.currentTarget as HTMLElement;
    const rect = panel.getBoundingClientRect();
    panel.style.setProperty('--art-x', `${((event.clientX - rect.left) / rect.width - .5) * 16}px`);
    panel.style.setProperty('--art-y', `${((event.clientY - rect.top) / rect.height - .5) * 12}px`);
  }

  protected resetController(event: PointerEvent): void {
    const panel = event.currentTarget as HTMLElement;
    panel.style.removeProperty('--art-x');
    panel.style.removeProperty('--art-y');
  }
}
