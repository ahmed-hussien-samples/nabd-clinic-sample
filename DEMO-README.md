# nabd-clinic-sample  (Nabd clinic management)
Static browser-only demo. Nothing is published. Fictional data only.
- Repo name: nabd-clinic-sample
- Vite base: /nabd-clinic-sample/   (hash routing, no 404 fallback needed)
- Build output folder: dist/   (deploy workflow in .github/workflows/deploy.yml, Pages)
- Pages: /login, /appointments, /patients, /patients/:id, /billing, /billing/:id, /staff, /services, /settings
- Demo logins: admin@clinic.demo/admin1234, sherif@clinic.demo/doctor1234, reception@clinic.demo/reception1234
- How it works: the original Express API code runs inside the page (in-page router + sql.js). Data is saved in this browser's localStorage only; clearing site data resets it.
- Not functional in demo mode: No real email/SMS/payments, no server, no multi-device sync, passwords are checked with a fake hash, data lives only in this browser
- A SAMPLE / DEMO banner is shown on every page. EN/AR and light/dark work.
