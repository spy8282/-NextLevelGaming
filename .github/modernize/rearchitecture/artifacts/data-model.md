# Existing Data Model

## Persisted entities

- `UserAccount`: customer/admin identity, email, password hash, role, active status, and display name.
- `Booking`: user reference, screen number, controller count, booking date, start/end time, player names, amount, status, soft-delete flag, and creation timestamp.
- `PricingRule`: weekday/weekend controller-based hourly rates.
- `OperatingHour`: day-of-week opening/closing times and closed state.
- `GamingZone`: domain entity present in the backend model.

## Relationships

- One `UserAccount` can have many `Booking` records through `Booking.UserAccountId`.
- `Booking` uses pricing and operating-hour records by business rules in the controller; no direct persisted foreign key is shown in the inspected frontend contract.

## UI implications

The redesign must display real booking, pricing, availability, identity, status, and revenue values from the existing APIs. Tournament, payment-status, cancellation-policy, and screen-inventory UI should remain planned/placeholder-only until corresponding backend contracts exist.
