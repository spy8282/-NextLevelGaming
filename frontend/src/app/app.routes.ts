import { Routes } from '@angular/router';
import { AdminDashboardComponent } from './features/admin/admin-dashboard.component';
import { CustomerDashboardComponent } from './features/customer/customer-dashboard.component';
import { AuthComponent } from './features/auth/auth.component';
import { adminGuard, customerGuard, guestGuard } from './core/auth.guard';
import { RewardsComponent } from './features/customer/rewards.component';
import { GameLibraryComponent } from './features/customer/game-library.component';
import { AdminGamesComponent } from './features/admin/admin-games.component';
import { MyBookingsComponent } from './features/customer/my-bookings.component';

export const routes: Routes = [
  { path: '', redirectTo: 'customer', pathMatch: 'full' },
  { path: 'login', component: AuthComponent, canActivate: [guestGuard], data: { mode: 'login' } },
  { path: 'register', component: AuthComponent, canActivate: [guestGuard], data: { mode: 'register' } },
  { path: 'customer', component: CustomerDashboardComponent, canActivate: [customerGuard] },
  { path: 'customer/bookings', component: MyBookingsComponent, canActivate: [customerGuard] },
  { path: 'customer/bookings/:bookingId', component: MyBookingsComponent, canActivate: [customerGuard] },
  { path: 'customer/rewards', component: RewardsComponent, canActivate: [customerGuard] },
  { path: 'customer/games', component: GameLibraryComponent, canActivate: [customerGuard] },
  { path: 'customer/games/:gameId', component: GameLibraryComponent, canActivate: [customerGuard] },
  { path: 'admin', component: AdminDashboardComponent, canActivate: [adminGuard] },
  { path: 'admin/games', component: AdminGamesComponent, canActivate: [adminGuard] },
  { path: '**', redirectTo: 'customer' },
];
