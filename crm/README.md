# Fly Connect CRM (version 1)

A single-user CRM for contacts, a deal pipeline, an activity log (including WhatsApp conversations you log by hand), and follow-up tasks.

Plain HTML, CSS and JavaScript, with no build step. Data lives in Supabase and is protected by row-level security, so each signed-in user sees only their own rows.

## Files

- `index.html`: the app shell (sidebar, pipeline, contacts, tasks, dialogs)
- `app.js`: all the app logic
- `styles.css`: design system with light and dark themes, in Fly Connect navy and gold
- `demo-client.js`: sample data stored in the browser, used until Supabase is configured
- `config.js`: your Supabase URL and anon key
- `schema.sql`: tables, indexes and security policies
- `manifest.webmanifest`, `sw.js`, `icon.svg`: make it installable to a phone home screen

## Demo mode

While `config.js` still has the placeholder values, the CRM runs on sample data saved in your browser. Nothing is sent to a server. A banner at the top says so. Once you add real keys, demo mode switches off automatically.

## Setup (one time)

1. **Create a Supabase project** at supabase.com, or reuse the existing Fly Connect project. A separate project is cleaner.
2. **Run the schema.** Open SQL Editor, paste the contents of `schema.sql`, and run it.
3. **Create your login.** Go to Authentication > Users > Add user, and enter your email and a strong password. Then go to Authentication > Providers > Email and turn off "Allow new users to sign up", so nobody else can register.
4. **Add your keys.** In Project Settings > API, copy the Project URL and the `anon` public key into `config.js`. Don't use the `service_role` key here; it bypasses security.
5. **Open the page.** Visit `/crm/` on the site, or open `index.html` locally. Sign in with the account from step 3.

## Important: deployment

The Fly Connect site deploys to Vercel, and this folder would be published with it at `/crm/`. The data is protected by login and RLS, but I'd still rather the CRM not sit on a public domain. Options:

- Keep it in the repo but add a Vercel rule or `.vercelignore` entry so it isn't deployed, or
- Host it on a separate Vercel project from a folder or branch that only you can reach.

Decide this before going live.

## Using it

- **Dashboard:** pipeline value, won this month, tasks due, pipeline by stage, and recent activity.
- **Pipeline:** drag deals between stages on a computer. On a phone, open a deal and change its stage.
- **Contacts:** search, open a contact to see its history, log WhatsApp messages or calls, add follow-up tasks, and use the WhatsApp, call and email buttons.
- **Tasks:** grouped into Overdue, Today, Upcoming and No date. Tick a box to complete a task.
- **+ New:** creates a deal, contact or task, depending on the page you're on.
- **Theme:** the toggle in the sidebar switches light and dark. The app follows your device setting by default.
- **Phone:** open the site in your phone browser and choose "Add to Home Screen" to install it.

## Planned next

- WhatsApp Business Cloud API integration (inbound messages logged automatically), needing a Vercel API route for the webhook
- Invoices and Paystack payment links
- Reporting on pipeline value and win rate
