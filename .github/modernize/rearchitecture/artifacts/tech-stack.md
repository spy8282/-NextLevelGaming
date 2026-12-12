# Existing Technology Stack

- Angular `^22.3.0`, standalone components and Angular Router.
- TypeScript `^6.0.3`.
- SCSS via Angular CLI `@angular/build`.
- RxJS `~7.8.0` for admin service observables.
- Native `fetch` for auth and booking service calls; Angular `HttpClient` is also configured.
- ASP.NET Core Web API targeting `net10.0`.
- Entity Framework Core with SQL Server.
- JWT bearer authentication with Customer and Admin roles.
- SMTP email delivery using `System.Net.Mail.SmtpClient`.
- Development frontend proxy: `/api` to `http://localhost:5028`.

## Existing constraints

- Preserve existing REST paths and JSON shapes.
- Preserve local-storage key `nextlevel-auth` and JWT role guards.
- Preserve the current SQL Server schema and booking rules.
- Current production build budget has a 500 kB warning and 1 MB error threshold.
