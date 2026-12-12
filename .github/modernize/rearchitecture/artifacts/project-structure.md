# Existing Project Structure

## Project type

Full-stack application: Angular standalone frontend plus ASP.NET Core Web API, EF Core, and SQL Server backend.

## Frontend entrypoints and layers

- `frontend/src/main.ts`: Angular bootstrap entrypoint.
- `frontend/src/app/app.config.ts`: router, HTTP client, and auth interceptor providers.
- `frontend/src/app/app.routes.ts`: route definitions and role guards.
- `frontend/src/app/app.html` / `app.scss`: global shell, navigation, and page container.
- `frontend/src/app/features/auth/auth.component.ts`: login and registration page.
- `frontend/src/app/features/customer/customer-dashboard.component.ts`: customer booking and booking history page.
- `frontend/src/app/features/admin/admin-dashboard.component.ts`: admin dashboard, bookings, revenue, pricing, and hours page.
- `frontend/src/app/core/`: auth, guards, interceptor, booking API, and admin API services.
- `frontend/src/styles.scss`: global design tokens and shared layout primitives.

## Functional areas

1. Authentication and role routing.
2. Customer screen selection, availability, booking creation, and booking history.
3. Admin booking operations, revenue summary, pricing, and operating hours.

## Backend boundaries

- `NextLevelGaming.Api`: HTTP controllers, JWT security, email notifications, and runtime configuration.
- `NextLevelGaming.Domain`: booking, user, gaming zone, pricing, and operating-hour entities.
- `NextLevelGaming.Infrastructure`: EF Core DbContext and migrations.
- `NextLevelGaming.Application`: repository abstraction placeholder.

## Current UI evidence

The frontend has 18 source files under `frontend/src`, three route-level components, no shared UI component library, and one global stylesheet. The current customer and admin pages combine template, state, API orchestration, and presentation in single components.
