# V1.4.0 — commercial workflow increment
- Agenda: today/overdue, next seven days, unscheduled, all actions; complete tasks directly; open source records to reschedule.
- Refresh CRM data on navigation; close mobile navigation after selection.
- Default new sales opportunities to New lead and tasks to Open.
- Mobile layout refinements and red primary actions.
- Existing schema and operational modules unchanged.

Known limitations: finance.js is present in the uploaded source but not registered in server.js, PDFKit is absent from dependencies, and invoice issuance UI is absent. Finance remains a later increment; do not issue production invoices from this build. Candidate photo/profile integration and deeper commercial workflow refinements remain outstanding. JavaScript syntax checked only; no live database or browser tests. Back up database and test in staging before deployment.
