# Coupons demo frontend

A single-page static demo client for the Coupons API. Two files, zero build,
no npm. Tailwind comes from a CDN.

## Run locally

The backend allows CORS from the dev origins listed in `application.yml`
(`http://localhost:5173`, `:3000`, `:5500`, `:8080`, `127.0.0.1:8080`).
The simplest options:

```bash
# from the project root
npx serve frontend                 # http://localhost:3000
python -m http.server 5500 -d frontend

# or from inside this folder
cd frontend
npx serve                          # note: no path argument
python -m http.server 5500
```

(If you run `npx serve frontend` from inside `frontend/`, the tool looks for a
nested `frontend/frontend/` directory and 404s every request - that's the only
gotcha.)

Then open the URL the server prints, make sure the API base box in the
header points at your running Spring app (default `http://localhost:8080`),
hit **Ping** to confirm reachability, then play with **Create** / **Redeem**.

> Opening `index.html` by double-clicking it works for layout preview but
> the browser will block the API calls because `file://` origins send
> `Origin: null`. Use one of the commands above instead.

## Deploy to Vercel

```bash
# from the project root
vercel deploy frontend --prod
```

On the backend, point the CORS allowlist at your Vercel URL:

```
CORS_ALLOWED_ORIGINS=https://your-app.vercel.app
```

The frontend has no env vars - paste the backend URL into the API base
input at the top of the page; it is saved in `localStorage`.

## Files

- `index.html` - layout + form markup, Tailwind via CDN
- `app.js`     - fetch helper, activity log, Idempotency-Key / X-Forwarded-For controls
- `vercel.json` - clean URLs, static deploy config
