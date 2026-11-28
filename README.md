# Qrossborder Command Center v1
Single-admin CRM starter. Node 20+, Express, PostgreSQL, plain JavaScript frontend. No demo records.

## Railway
1. Extract this ZIP and upload its contents to a NEW private GitHub repository (not the public website repository).
2. In Railway create a new project, deploy from that repository, and add PostgreSQL.
3. In the application service Variables set `DATABASE_URL` to the PostgreSQL service reference (typically `${{Postgres.DATABASE_URL}}`) and `ADMIN_PASSWORD` to a unique strong password of at least 12 characters.
4. Generate a public domain under Networking. Use HTTPS only. Login username `admin`, password as configured.
5. Create your own partner profile, then your first companies, contacts and opportunities. Tables initialize automatically.

## Scope and limitations
Create/edit/search records, stage-based sales board (edit stage via record form), tasks, requirements, assignments, basic revenue projections, activity history and create/update audit log. No deletion UI, CSV import, automated acquisition, real recruitment assessments, multi-user authorization, MFA, portals or actual time tracking yet. Future navigation items disabled. Basic HTTP authentication is for a private single-admin prototype only; replace with proper identity, scoped permissions, CSRF protections, rate limiting and security review before onboarding external users or storing sensitive candidate documents. Agency income is estimated using commission percentage as margin. Validate invoicing and data protection arrangements. Backups and retention policies must be configured before live use. No external deployment or database integration test performed.
