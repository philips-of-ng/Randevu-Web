# Randévu web

The Randévu web app: event discovery and tickets for attendees, the organizer
dashboard, the door-staff scanner and the admin console. React, TypeScript and
Vite, talking to the Randévu API (`randevu-api`).

## Run it locally

```bash
npm ci
npm run dev        # http://localhost:3000
```

Put your settings in `.env` (it is git-ignored).

## Settings

All settings are read at build time, so changing one needs a rebuild.
Anything starting with `VITE_` ends up in the public JavaScript bundle; never put
a secret in one.

| Variable | Required | What it is |
| --- | --- | --- |
| `VITE_API_URL` | Yes | The API base URL, including `/api`, e.g. `https://api.example.com/api`. The build stops if it is missing. |
| `VITE_ADMIN_LOGIN_PATH` | For admins | Path of the admin sign-in page, e.g. `/something-hard-to-guess/login`. |
| `VITE_ADMIN_BASE_PATH` | For admins | Path the admin console lives under, e.g. `/something-hard-to-guess/console`. |

The admin console is only mounted when both admin paths are set. The paths keep
it out of sight; access is enforced by the API, which only lets `ADMIN`
accounts use admin endpoints.

## Build and deploy

```bash
npm run build      # outputs dist/
```

The app must be served from the **root of its own domain** (for example
`https://randevu.example.com/`, not a sub-folder). Every route has to fall back
to `index.html`:

- Netlify and Cloudflare Pages: `public/_redirects` handles it.
- Vercel: `vercel.json` handles it.
- GitHub Pages: `.github/workflows/deploy.yml` builds on every push to `main`
  and copies `index.html` to `404.html`. Use a custom domain. In the repository
  settings add the variable `VITE_API_URL` and the secrets
  `VITE_ADMIN_LOGIN_PATH` and `VITE_ADMIN_BASE_PATH`.
- Anything else (nginx, S3 + CloudFront…): send unknown paths to `/index.html`
  with status 200.

On the API, set `FRONTEND_URL` to this site's origin (e.g.
`https://randevu.example.com`, no sub-folder) so CORS, links in emails and payment
return pages point here. Put any other address the site is served from, such as
the `www.` variant, in the API's `CORS_ORIGINS` (comma-separated).

## Pages anyone can open

These work without an account:

| Path | What it is |
| --- | --- |
| `/events`, `/events/:id` | Browse events and buy tickets. Checkout asks guests for a name, email and optional mobile number. |
| `/t/:token` | A buyer's tickets, QR codes and receipt. The link is emailed (and texted, if SMS is on) after every order. A guest can turn it into an account from here. |
| `/tickets/find` | Re-sends ticket links to an email address. |
| `/hosts/:id`, `/u/:username` | Host and member profiles. |
| `/help`, `/help/contact` | Help Center and the support form. |

Signed-in attendees also get `/messages` (talking to hosts), `/help/requests`
(their support history) and `/notifications` (new events from hosts they follow,
changes to events they have tickets for, and support replies; the bell in the
header shows the unread count). Organizers have messages under `/organizer/messages`,
and admins answer support requests in the console under `support`.

## Features that need the API configured

The web app asks the API's `GET /config/public` what is switched on and hides
what isn't:

- **Apple Wallet:** needs an Apple Developer Program membership and a Pass Type
  ID certificate set on the API (`APPLE_*` settings). Until then the
  "Add to Apple Wallet" button stays hidden.
- **Text messages:** needs a Twilio number on the API (`TWILIO_PHONE_NUMBER`).
  Without it, guests get their tickets by email only.
- **Support email:** shown in the Help Center when the API sets one.

After deploying a new API version, run `npx prisma migrate deploy` on it before
using these pages; guest orders, profiles, messages, support and notifications
all add tables.
