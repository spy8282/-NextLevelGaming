import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { BookingCardComponent } from './booking-card.component';
import { upcomingBookings } from './booking-display';
import { GameService } from '../../core/game.service';
import { LoyaltyService, LoyaltySummary } from '../../core/loyalty.service';
import { Availability, Booking, BookingService } from '../../core/booking.service';
import { BookingDropdownComponent, BookingOption } from './booking-dropdown.component';
import { ScreenAvailability, ScreenService, venueDateTime } from '../../core/screen.service';

@Component({ selector: 'app-customer-dashboard', imports: [FormsModule, BookingDropdownComponent, BookingCardComponent, RouterLink], template: `
  <section class="customer-hero">
    <div class="hero-copy">
      <div class="eyebrow">NextLevel Gaming Lounge</div>
      <h1>Level up your<br><span>gaming experience.</span></h1>
      <p class="hero-lede">Book your console. Choose your time. Own the game.</p>
      <div class="hero-actions"><a class="button" href="#booking">Book your slot <span>↗</span></a><a class="button secondary" href="#stations">Explore stations</a></div>
      <div class="hero-stats"><div><strong>4</strong><span>Premium screens</span></div><div><strong>4K</strong><span>Console gaming</span></div><div><strong>1 hr</strong><span>Session slots</span></div></div>
    </div>
    <div class="controller-stage" aria-label="PlayStation-inspired gaming setup illustration"><div class="ambient-orb orb-one"></div><div class="ambient-orb orb-two"></div><div class="console-glow"></div><div class="controller-visual"><div class="controller-light"></div><div class="controller-pad left-pad"></div><div class="controller-pad right-pad"></div><div class="controller-stick stick-one"></div><div class="controller-stick stick-two"></div><div class="controller-button button-triangle">△</div><div class="controller-button button-circle">○</div><div class="controller-button button-cross">×</div><div class="controller-button button-square">□</div><div class="controller-center">✦</div></div><div class="hero-chip">PLAY <span>•</span> BOOK <span>•</span> GAME</div></div>
  </section>

  @if (message) { <div class="success-toast" role="status"><strong>Booking successful</strong><span>{{ message }}</span><button type="button" (click)="message = ''">Dismiss</button></div> }

  <section class="section-block" id="stations">
    <div class="section-heading"><div><div class="eyebrow">Choose your arena</div><h2>Premium gaming stations</h2></div><span class="live-indicator"><i></i> Live availability</span></div>
    <div class="feature-heading station-filters">
      <a class="button secondary" routerLink="/customer/games">Browse games</a>
      @if (gameId) { <span>{{ gameTitle || 'Game filter' }} <button class="button secondary" type="button" (click)="clearGame()">Clear game filter</button></span> }
    </div>
    @if (screenError) { <p class="error" role="status">{{ screenError }}</p> }
    <div class="grid station-grid" [attr.aria-busy]="screens === null && !screenError">
      @if (screens === null && !screenError) { <div class="screen-skeleton" role="status">Loading stations…</div> }
      @if (screens?.length === 0) { <p class="muted">{{ gameId ? 'No stations have this game available.' : 'No stations are configured.' }}</p> }
      @for (screen of screens ?? []; track screen.screenNumber) {
        <article class="card station-card" [class.selected]="screenNumber === screen.screenNumber">
          <div class="station-top"><span class="station-number">{{ screen.screenNumber.toString().padStart(2, '0') }}</span><span class="screen-status-badge" [attr.data-status]="screen.status">{{ screen.status }}</span></div>
          <div class="station-art" aria-hidden="true"><span>PS</span><div class="station-ring"></div></div>
          <h3>Console station {{ screen.screenNumber }}</h3>
          @if (screen.activeSessionEndsAt; as end) { <p class="muted">Session ends in {{ remaining(end) }}</p> }
          <p class="muted">{{ screen.nextAvailableAt ? 'Next slot ' + formatVenueTime(screen.nextAvailableAt) : 'No slots in the next 14 days from your selected date' }}</p>
          @if (availability; as rates) { <div class="station-price"><span>From</span><strong>INR {{ rates.oneControllerHourlyRate }}<small>/hr</small></strong></div> }
          <button class="button secondary" type="button" [attr.aria-pressed]="screenNumber === screen.screenNumber" (click)="selectScreen(screen.screenNumber)">{{ screenNumber === screen.screenNumber ? 'Selected station' : 'Select station' }}</button>
        </article>
      }
    </div>
  </section>

  <section class="card booking-panel booking-card" id="booking"><div class="booking-card-header"><div><div class="eyebrow">Reserve your session</div><h2>Make your next move.</h2><p class="muted">Choose a screen, pick your slot, and get ready to play.</p></div><div class="booking-step"><span>01</span><small>of 01</small></div></div>
    <form (ngSubmit)="submit()"><div class="booking-form-grid">
      <label><span>Date</span><input type="date" name="date" [ngModel]="bookingDate" (ngModelChange)="loadAvailability($event)" [min]="minimumDate" required /></label>
      <app-booking-dropdown fieldId="booking-time" label="Start time" name="time" [(ngModel)]="startTime"
        [options]="timeOptions" [placeholder]="slotPlaceholder" required />
      <app-booking-dropdown fieldId="booking-controllers" label="Controllers" name="controllers" [(ngModel)]="controllerCount"
        [options]="controllerOptions" [controllerIcon]="true" required />
      <label><span>Controller 1 name</span><input type="text" name="playerOneName" [(ngModel)]="playerOneName" placeholder="Enter player name" required /></label>
      @if (controllerCount === 2) { <label><span>Controller 2 name</span><input type="text" name="playerTwoName" [(ngModel)]="playerTwoName" placeholder="Enter player name" required /></label> }
    </div>
      @if (bookingDate && !timeOptions.length && screenDate === bookingDate && availability && !screenError) {
        <div class="booking-slot-notice">
          <p class="muted" role="status">{{ availability.isClosed ? 'The venue is closed on this date.' : 'This screen has no bookable slots left on this date.' }}</p>
          @if (nextSlot; as slot) {
            <button class="button secondary" type="button" (click)="loadAvailability(slot.slice(0, 10))">Choose next slot · {{ formatVenueTime(slot) }}</button>
          } @else {
            <p class="muted">Choose another date or station to check for open slots.</p>
          }
        </div>
      }
      <div class="reward-choice"><a routerLink="/customer/rewards">Rewards{{ rewards ? ' · ' + rewards.balance + ' points' : '' }}</a>
        @if (rewards?.settings?.enabled && eligibleDiscount > 0) { <label class="check"><input type="checkbox" name="redeemReward" [(ngModel)]="redeemReward" /> Use {{ rewards?.settings?.redemptionPoints }} points for INR {{ eligibleDiscount }} off</label> }
      </div>
      <div class="booking-summary"><div><span class="muted">Your selection</span><strong>Screen {{ screenNumber }} <span>·</span> {{ bookingDate }} @if (startTime) { <span>·</span> {{ formatTime(startTime) }} }</strong></div><div class="summary-price"><span class="muted">Total</span><strong aria-live="polite">{{ price === undefined ? '—' : 'INR ' + price }}</strong></div></div>
      @if (message) { <p class="success">{{ message }}</p> } @if (error) { <p class="error">{{ error }}</p> }<button class="button booking-submit" type="submit" [disabled]="busy || !startTime">{{ busy ? 'Confirming...' : 'Confirm booking' }} <span>→</span></button>
    </form>
  </section>

  <section class="card booking-history">
    <div class="upcoming-heading"><h2>Upcoming sessions</h2>
      <div class="upcoming-actions">
        <a class="button secondary" routerLink="/customer/bookings">View all bookings</a>
        <a class="button" href="#booking">Book new session</a>
      </div>
    </div>
    @if (bookingsError) { <p class="error" role="status">Unable to load your bookings.</p> }
    @else if (bookings === null) { <div class="screen-skeleton" role="status">Loading upcoming sessions…</div> }
    @else {
      <div class="upcoming-grid">
        @for (booking of preview; track booking.id; let first = $first) {
          <app-customer-booking-card [booking]="booking" [now]="now" [showCountdown]="first" />
        } @empty { <div class="empty-state"><span aria-hidden="true">◷</span><p>No upcoming sessions.</p></div> }
      </div>
    }
  </section>
  ` })
export class CustomerDashboardComponent implements OnInit, OnDestroy {
  private readonly bookingsApi = inject(BookingService); private readonly cdr = inject(ChangeDetectorRef);
  private readonly screenApi = inject(ScreenService);
  private readonly loyaltyApi = inject(LoyaltyService);
  private readonly gameApi = inject(GameService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected gameId: string | undefined;
  protected gameTitle = '';
  protected rewards: LoyaltySummary | null = null;
  protected redeemReward = false;
  protected screens: ScreenAvailability[] | null = null;
  protected screenError = '';
  private availabilityError = false;
  protected readonly minimumDate = this.indiaDate();
  protected screenNumber = 1; protected controllerCount = 1; protected bookingDate = this.minimumDate; protected startTime = ''; protected playerOneName = ''; protected playerTwoName = ''; protected bookings: Booking[] | null = null; protected busy = false; protected message = ''; protected error = ''; protected availability: Availability | null = null;
  protected bookingsError = false;
  protected timeOptions: BookingOption[] = [];
  private availabilityRequest = 0;
  private screenRequest = 0;
  protected screenDate = '';
  private nextRefresh = 0;
  private timer?: number;
  protected now = Date.now();
  protected get preview(): Booking[] { return upcomingBookings(this.bookings ?? [], this.now).slice(0, 3); }

  protected get controllerOptions(): BookingOption[] {
    return [1, 2].map(count => {
      const rate = this.controllerRate(count);
      return { value: count, label: `${count} controller${count === 1 ? '' : 's'}`, detail: rate === undefined ? undefined : `INR ${rate}` };
    });
  }

  protected get price(): number | undefined {
    const rate = this.controllerRate(this.controllerCount);
    return rate === undefined ? undefined : rate - (this.redeemReward ? this.eligibleDiscount : 0);
  }

  protected get eligibleDiscount(): number {
    const rewards = this.rewards;
    const rate = this.controllerRate(this.controllerCount);
    return rewards?.settings.enabled && rewards.balance >= rewards.settings.redemptionPoints && rate !== undefined && rate >= rewards.settings.redemptionDiscount
      ? rewards.settings.redemptionDiscount : 0;
  }

  protected get slotPlaceholder(): string {
    if (!this.bookingDate) return 'Choose a date';
    if (this.screenError || this.availabilityError) return 'Unable to load times';
    return this.screenDate === this.bookingDate && this.availability ? 'No open slots on this date' : 'Checking availability…';
  }

  protected get nextSlot(): string | null {
    return this.screens?.find(screen => screen.screenNumber === this.screenNumber)?.nextAvailableAt ?? null;
  }

  private controllerRate(count: number): number | undefined {
    return count === 1 ? this.availability?.oneControllerHourlyRate : this.availability?.twoControllerHourlyRate;
  }
  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const screen = Number(params.get('screen'));
    if (Number.isSafeInteger(screen) && screen > 0) this.screenNumber = screen;
    if (params.get('controllers') === '2') this.controllerCount = 2;
    const game = this.route.snapshot.queryParamMap.get('game');
    if (game && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(game)) {
      this.gameId = game;
      void this.loadGameTitle(game);
    }
    this.loadBookings();
    void this.loadRewards();
    this.loadAvailability();
    this.timer = window.setInterval(() => {
      if (document.hidden) return;
      this.now = Date.now();
      if (this.now >= this.nextRefresh) void this.refreshScreens();
      this.cdr.markForCheck();
    }, 1000);
  }

  ngOnDestroy(): void {
    window.clearInterval(this.timer);
    this.screenRequest++;
    this.availabilityRequest++;
  }

  async submit(): Promise<void> {
    if (this.busy || !this.startTime) return;
    this.busy = true;
    this.error = '';
    this.message = '';
    const [hour, minute, second = '00'] = this.startTime.split(':');
    try {
      const booking = await this.bookingsApi.create({
        screenNumber: this.screenNumber, controllerCount: this.controllerCount, bookingDate: this.bookingDate,
        startTime: `${hour}:${minute}:${second}`, endTime: `${String(Number(hour) + 1).padStart(2, '0')}:${minute}:${second}`,
        playerOneName: this.playerOneName, playerTwoName: this.controllerCount === 2 ? this.playerTwoName : undefined,
        redeemReward: this.redeemReward && this.eligibleDiscount > 0,
        gameId: this.gameId,
      });
      this.message = `Booking confirmed for Screen ${booking.screenNumber}.`;
      this.redeemReward = false;
      void this.loadBookings();
    } catch (error: any) {
      this.error = error.name === 'TimeoutError' || error.status === 0 ? 'The API or database is unavailable.' : (error.error ?? 'Unable to create booking.');
    } finally {
      this.busy = false;
      this.cdr.markForCheck();
      void this.refreshScreens();
      void this.loadRewards();
    }
  }

  protected clearGame(): void {
    this.gameId = undefined;
    this.gameTitle = '';
    this.screenDate = '';
    this.screens = null;
    this.updateTimeOptions();
    void this.router.navigate([], { relativeTo: this.route, queryParams: { game: null }, queryParamsHandling: 'merge', preserveFragment: true, replaceUrl: true });
    void this.refreshScreens();
  }

  private async loadGameTitle(id: string): Promise<void> {
    try {
      const game = await firstValueFrom(this.gameApi.detail(id));
      if (this.gameId === id) this.gameTitle = game.title;
    } catch { /* A removed game produces an empty screen list. */ }
    this.cdr.markForCheck();
  }

  private async loadRewards(): Promise<void> {
    try { this.rewards = await firstValueFrom(this.loyaltyApi.mine()); }
    catch { this.rewards = null; }
    this.cdr.markForCheck();
  }

  formatTime(value: string): string {
    const hour = Number(value.slice(0, 2));
    return `${hour % 12 || 12}:${value.slice(3, 5)} ${hour >= 12 ? 'PM' : 'AM'}`;
  }

  protected formatVenueTime(value: string): string { return `${value.slice(0, 10)} · ${this.formatTime(value.slice(11))}`; }

  protected remaining(end: string): string {
    const seconds = Math.max(0, Math.ceil((venueDateTime(end).getTime() - this.now) / 1000));
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }

  protected selectScreen(number: number): void {
    this.screenNumber = number;
    this.updateTimeOptions();
  }
  private indiaDate(): string { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
  private async loadBookings(): Promise<void> {
    this.bookingsError = false;
    try { this.bookings = await this.bookingsApi.mine(); }
    catch { this.bookingsError = true; }
    this.cdr.markForCheck();
  }
  protected async loadAvailability(date = this.bookingDate): Promise<void> {
    const request = ++this.availabilityRequest;
    this.bookingDate = date;
    this.availability = null;
    this.availabilityError = false;
    this.timeOptions = [];
    this.startTime = '';
    this.error = '';
    void this.refreshScreens();
    if (!date) return;

    try {
      const availability = await this.bookingsApi.availability(date);
      if (request !== this.availabilityRequest) return;
      this.availability = availability;
      this.updateTimeOptions();
    } catch {
      if (request !== this.availabilityRequest) return;
      this.availabilityError = true;
      this.error = 'No availability is configured for this date.';
    }
    this.cdr.detectChanges();
  }

  private async refreshScreens(): Promise<void> {
    const request = ++this.screenRequest;
    const date = this.bookingDate;
    this.nextRefresh = Date.now() + 10000;
    try {
      const screens = await firstValueFrom(this.screenApi.availability(date || undefined, this.gameId));
      if (request !== this.screenRequest) return;
      this.screenError = '';
      this.screens = screens;
      this.screenDate = date;
      if (screens.length && !screens.some(screen => screen.screenNumber === this.screenNumber)) this.screenNumber = screens[0].screenNumber;
    } catch {
      if (request !== this.screenRequest) return;
      this.screenError = 'Live availability could not be loaded. Retrying automatically.';
      this.screens = null;
    }
    this.updateTimeOptions();
    this.cdr.markForCheck();
  }

  private updateTimeOptions(): void {
    const slots = this.availability && this.bookingDate && this.screenDate === this.bookingDate
      ? this.screens?.find(screen => screen.screenNumber === this.screenNumber)?.slots ?? []
      : [];
    this.timeOptions = slots.map(value => ({ value, label: this.formatTime(value) }));
    if (!slots.includes(this.startTime)) this.startTime = slots[0] ?? '';
  }
}
