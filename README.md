# Montagu Square Day Nursery portal

A private web app for running the nursery. It is built from **modules**; the first
is **Staff**, and more (e.g. children's onboarding) can be added alongside it.

Built with Next.js 16, Supabase (Postgres database, logins, file storage) and
Tailwind CSS. Designed to be hosted on Vercel, with Supabase's London region.

## Who sees what

Only the owner and managers log in. Staff don't have accounts: new starters fill
in their details through a one-off emailed link.

| | Owner | Manager |
|---|---|---|
| Two-step sign-in (authenticator app) | Required | Required |
| Staff records, training, contracts, onboarding | ✔ | ✔ |
| Bank details | View and change | Only sees whether they're on file |
| Training types and new starter checklist | Edit | — |
| New children (starter checklists) | ✔ | ✔ |
| Children's checklist template | Edit | View |
| Wages (record hours, sickness, holiday) | ✔ | ✔ |
| Finalise, reopen, archive or delete a wages month | ✔ | — |
| Users (invite, roles, deactivate, reset 2FA) | ✔ | — |

These rules are enforced **in the database** (Postgres row-level security), not
just by hiding pages, and nobody gets any access until they've completed
two-step sign-in. Bank details are also **encrypted** by the app before they're
stored (AES-256-GCM, key in `BANK_DETAILS_KEY`). Contract PDFs live in private
storage and are only handed out as one-minute links.

## What's in the Staff module

- **Import bank details** (owner only, under Admin) – upload the QuickBooks
  "Employee details" export (.xlsx) and each person's bank details are stored
  encrypted, matched by employee ID. People who already have bank details, or
  are paid by cash or cheque, are skipped.
- **Pay rates** (owner only, under Admin) – hourly rates by age band (under 18
  or apprentice, 18 to 20, 21 and over) and qualification level, flat rates for
  Room Leaders, Senior Practitioners and Chefs, and DSL and SENCo extras. Each hourly
  person's rate is worked out from these and their date of birth, so it moves
  on the birthday that takes them into a new band. Apprentices move to the rate
  for their age once they are 19 and past their first year; the dashboard
  flags this. Managers and Deputy Managers are salaried; Directors have no pay.
  Rates under the minimum wage are flagged (update `MINIMUM_WAGE` in
  `src/lib/pay.ts` each April).
- **Directory** – current staff with length of service (years and months)
  and how long until their next major work anniversary (1, 5, 10, 15 or 20
  years). Former staff are in the **Archive**, with leave date and reason.
- **Staff records** – the details managers enter (name, email, job title, start
  date, contract type / end date / notice period / probation, working pattern,
  contracted hours, salary for managers, qualification level and date, DSL and
  SENCo, apprenticeship start), the details the
  employee gives on their form (name, nickname, gender, date of birth,
  nationality, place of birth, mobile and home phone, home address, emergency
  contact, NI number, passport and driving licence numbers, medical details,
  bank details, additional information) and their employee ID.
  Bank details are owner-only; ID numbers and medical details are for owners
  and managers. Bank details and ID numbers are encrypted.
  The record lists anything still to add. Employment is ended from the record
  (leave date and reason), which moves them to the archive after that date.
- **Training** – first aid, safeguarding, FGM awareness and so on, with
  completion and expiry dates. The expiry is worked out from the course length
  if left blank, and expired or soon-to-expire training is flagged on the
  record and the dashboard. The owner edits the list of training types.
- **Signed documents** – a checklist of the documents each person should have
  on file (contract, policy acknowledgements, right to work evidence, DBS
  certificate and so on), showing which are missing. Upload each as a PDF.
- **Onboarding** – *New starter*: enter their name and email and the portal
  creates their record and checklist and emails them the **Important information
  form** (a one-off link, valid for 14 days). What they submit goes straight into
  their record. Checklist steps record who ticked them and when; these tick
  themselves: form sent, form returned, employment details completed, signed
  contract uploaded, right to work checked and DBS check completed (from the
  matching upload under Signed documents, which the step then links to). New starters (including Famly imports marked as new
  starters) get the next employee ID automatically: 070, 071
  and so on. If email isn't set up, the manager is shown the link to send
  another way.
- **Famly** – *Import from Famly* lists Famly staff who aren't in the portal yet;
  tick who to bring across (optionally as new starters, with the checklist).
  Anyone already in the portal with the same email is linked, not duplicated.
  On a staff record, *Add to Famly* creates them in Famly (you choose their
  room). Once linked, *Send changes to Famly* and *Get changes from Famly* sync
  their name (first, middle, last), email, job title, date of birth, gender,
  mobile, address, room, qualification level and start/leave dates; a blank
  field never wipes the other side. Their Famly app role and holiday allowance
  are never touched. Qualification levels match Famly qualification types by
  name (e.g. "Level 3"). Nickname, nationality, medical details, ID numbers and
  special notes stay in the portal. The "Added to Famly" checklist step ticks
  itself. Needs `FAMLY_API_TOKEN`, with permission to read and update
  employees and to see sensitive staff information (for gender).
- **Dashboard** – major anniversaries and training to renew in the next 60
  days, who is being onboarded, and an **email list**: tick current staff (or
  select all) to get their addresses ready to paste into an email.

## What's in the Children module

- **New children** – add each new child (name and provisional start date) and
  they get the standard starter checklist, based on the Early Years enrolment
  checklist (tour booked, registration form, deposit, contract, key person,
  settling-in and so on). Managers tick steps off; each tick records who did it
  and when, and every step has a notes box. The list shows how far each child
  has got and the next step due. Admins edit the standard steps. Famly still
  holds the child's full registration details.

## What's in the Wages module

- **Shift patterns** – each staff record has a shift pattern: the days worked,
  start and finish times, and whether an unpaid break is taken and how long.
  Tick "Has a second pattern" for alternating weeks (week A / week B). Each
  pattern applies from a date, so a change part-way through a month is used
  from that day.
- **Timesheets** (under Staff) – months are grouped by year, with a tab for each month.
  Starting a month adds everyone employed during it, with contracted hours for
  each working day from their shift patterns (only from the start date and up to
  the leave date; the row notes when someone started or left that month).
  Managers then record extra minutes worked (+/− in 5-minute steps), part-day
  sickness (hours and minutes), full sick days and holiday days (by date), and
  overtime. Bank holidays (England and Wales, listed in `src/lib/wages.ts`)
  count as holiday hours automatically. **Closure days**, such as between
  Christmas and New Year, are added to the month, and each person's are taken
  as holiday or unpaid.
- **For QuickBooks** – each person's hours worked, holiday hours, SSP days
  (with dates) and overtime, on the page and as a CSV download. Hours worked =
  contracted hours + extra minutes − sick hours − hours on sick days, holiday
  days, bank holidays and closure days.
- **Finalise and archive** – the owner finalises the month, which locks it, and
  archives it once payroll has run. A finalised month can be reopened; an
  archived one can't be changed.

## Running it locally

Needs Node 20.9+ and Docker.

```bash
npm install
npx supabase start            # local database, auth, storage and a test mailbox
npx supabase status -o env    # copy the keys into .env.local (see .env.example)
npm run dev
node --env-file=.env.local scripts/create-admin.mjs you@example.com "Your Name"
```

Invitation and password emails appear in the local mailbox at
http://127.0.0.1:54324. Open the invite link, set a password, then set up
two-step sign-in with an authenticator app.

## Checks

```bash
npm run lint
npm run typecheck
npm test          # unit tests (dates, anniversaries, NI and bank checks, encryption)
npm run test:db   # access-rule tests against a throwaway Postgres (needs initdb/pg_ctl)
```

After changing the database, regenerate the TypeScript types with
`npm run db:types` (local Supabase must be running).

## Going live

1. **Supabase** – create a project in the **London (eu-west-2)** region. Then:
   ```bash
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
   In the Supabase dashboard:
   - *Authentication → Sign In / Providers*: turn **off** "Allow new users to sign up";
     keep the **Email** provider **on** (turning it off blocks all logins).
   - *Authentication → Multi-Factor*: enable **TOTP (authenticator app)**.
   - *Authentication → URL Configuration*: set **Site URL** to the portal's
     address, and add `https://<your-domain>/auth/confirm` to Redirect URLs.
   - *Authentication → Emails*: paste in `supabase/templates/invite.html` and
     `recovery.html` (the links must point to `/auth/confirm`), and set up
     custom SMTP so invitations come from the nursery's domain.
2. **Email** – create a [Resend](https://resend.com) account, verify the
   nursery's domain and create an API key (used for the Important information form).
3. **Vercel** – import the repository and set the environment variables from
   `.env.example` (`SUPABASE_SECRET_KEY`, `BANK_DETAILS_KEY` and `RESEND_API_KEY`
   are secrets). Generate `BANK_DETAILS_KEY` with `openssl rand -base64 32` and
   keep a copy somewhere safe: without it, stored bank details can't be read.
   `vercel.json` pins the app to the London region.
4. Create the first owner account:
   `node --env-file=.env.production scripts/create-admin.mjs owner@… "Name"`,
   then invite everyone else from **Admin → Users**.

## Adding a module

1. Add tables and their access rules in a new file in `supabase/migrations/`,
   using `is_admin()` (owner) and `is_manager_or_admin()`.
   Add tests for the rules to `supabase/tests/access_rules.sql`.
2. Run `npm run db:types`.
3. Add pages under `src/app/(portal)/<module>/`, calling `requireSession(...)`
   at the top of every page and server action.
4. Add the links to `src/modules/registry.ts` with the roles that should see them.

## Not done yet

- **Famly token** – the Famly buttons are built and tested against a stand-in
  for Famly's API; they switch on once `FAMLY_API_TOKEN` is set in Vercel.
