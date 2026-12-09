# Sunil Singh — Photography Portfolio

A parallax-scrolling photography portfolio in React. It has a password-protected editor. The site and its small Node API run on **Vercel** (free Hobby plan); photos, videos and the published content live in **Cloudflare R2** (free tier).

```
frontend/          React (Vite) site: GSAP ScrollTrigger + Lenis smooth scroll
frontend/api/      Node editor API (Vercel Functions): login, uploads, publish, delete
frontend/scripts/  hash-password.mjs
```

## What's in it

**Public site**
- Full-screen hero. The name animates in letter by letter, and the image zooms and drifts on scroll.
- An About section. The intro paragraph lights up word by word as you scroll.
- A "passions" marquee that speeds up with scroll velocity.
- A work index. Hovering a section name shows a floating preview of its cover.
- One "chapter" per category, with a large masked image and scattered thumbnails moving at different parallax speeds.
- Category pages use an editorial scatter layout (in the style of marioschmitt.com). Tiles have different widths and offsets, and each drifts at its own speed.
- A pinned horizontal strip of Instagram reels, using Instagram's official embed.
- A full-screen viewer for photos, videos and reels, with keyboard arrow navigation.
- A custom cursor, a grain overlay, and a reduced-motion fallback. The layout works on phones.

**Admin editor (`/login` → `/admin`)**

There's no link to it on the site. Go to `https://<your-site>/login` and sign in with the admin username and password.

- **Photos and videos:** upload from the device (drag in several at once), or paste a **YouTube, Instagram or Facebook** link. YouTube links pick up their thumbnail automatically. For other links, upload a cover image.
- **Rearrange:** drag cards, type a position number, or use the ↑ ↓ buttons. Sections and menu items can be dragged too.
- **Resize:** each item can be set to Auto, Small, Medium, Large, Extra large or Full width on its section page.
- **Edit:** captions, links, replace a photo or video file, set a video poster, choose the section cover, move an item to another section, delete it.
- **Sections:** add, rename, reorder, delete, hide from the site, or leave out of the Index menu.
- **Events:** add upcoming events with dates, time, place, image and a link. Ongoing events get a highlighted card and a **Live now** banner at the top of every page. Upcoming ones are listed by date. Past ones drop off the site automatically. The section sits right after the opening image by default; that can be changed.
- **Menu & index:** add, edit, remove and reorder the top menu links and extra Index menu links.
- **Labels & text:** every fixed label on the site (headings, buttons, footer and so on).
- **Profile:** name, tagline, intro, bio, passions, links, opening image and portrait.
- **Publish:** writes `content/site.json` to R2. A dated backup is kept in `content/history/` on every publish.

Tiles without a photo show generated landscape art in the section's colour. This lets you review the layout before the real photos are uploaded.

## Starting sections

Wildlife · From the Sky (drone) · On Two Wheels (cycling) · Roads & Journeys (travel/biking) · The Gentleman's Game (cricket) · Fit Life · The Kitchen (chef) · Rails & Legacy (ICF)

All section names and text can be edited in the editor.

## Run locally (demo mode)

```bash
cd frontend
npm install
npm run dev
```

Add `VITE_DEMO=1` to `frontend/.env.local` to try the editor without any accounts:
- any username and password open the editor
- uploads stay in your browser
- Publish saves to localStorage

Never set `VITE_DEMO` on the live site. Without `VITE_API_URL` the live site keeps the login switched off.

## Deploy (Vercel + Cloudflare R2, both free)

```
Browser ──► Vercel: the site + /api/* (Node functions: login, publish, delete, upload links)
   │
   └─────► Cloudflare R2: media/* and content/site.json
           (uploads go straight from the browser to R2, so big videos never pass through Vercel)
```

### 1. Cloudflare R2
1. Create a free Cloudflare account. Open **R2** and create a bucket, for example `sunil-portfolio`. R2 asks for a card even on the free tier; nothing is charged inside the free limits.
2. Make the bucket public: **Settings → Custom Domains** and connect a domain you manage in Cloudflare, e.g. `media.yourdomain.com`. If you have no domain yet, turn on the **r2.dev subdomain** instead. It is rate-limited and meant for testing, so switch to a custom domain before sharing the site widely.
3. **Settings → CORS policy**, paste this (put your real site address in), so the editor can upload and the site can read `site.json`:
   ```json
   [
     {
       "AllowedOrigins": ["https://sunil-singh-portfolio-pied.vercel.app", "http://localhost:3000"],
       "AllowedMethods": ["GET", "PUT"],
       "AllowedHeaders": ["Content-Type"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
4. **R2 → Manage API tokens → Create API token**, permission **Object Read & Write**, limited to this bucket. Keep the Access Key ID, Secret Access Key and your Account ID.

### 2. Vercel
1. Import the GitHub repo and set **Root Directory** to `frontend`. Vercel picks up the Vite build and deploys everything in `frontend/api` as Node functions. `frontend/vercel.json` makes links such as `/login` and `/work/wildlife` load the app without touching `/api`.
2. **Settings → Environment Variables** (see `frontend/.env.example`):

   | Name | Value |
   |---|---|
   | `VITE_CDN_URL` | the bucket's public URL, e.g. `https://media.yourdomain.com` |
   | `ADMIN_USERNAME` | the admin username |
   | `ADMIN_PASSWORD_HASH` | output of `node scripts/hash-password.mjs "<password>"` (run inside `frontend`) |
   | `JWT_SECRET` | output of `openssl rand -hex 32` |
   | `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | from step 1.4 |
   | `R2_BUCKET` | the bucket name |

   Only `VITE_CDN_URL` reaches the browser. The rest stay on the server. Only the password's hash is stored; the password itself is never saved anywhere.
3. Redeploy. Open `https://<your-site>/login` to sign in. The first **Publish** copies the starting content into R2.

To change the password, hash a new one, replace `ADMIN_PASSWORD_HASH` in Vercel and redeploy.

### Running the API locally
`npm run dev` runs only the site. To run the `/api` functions too, use `npx vercel dev` inside `frontend` with the variables above in `frontend/.env.local`.

### What the free tiers cover
- **Cloudflare R2:** 10 GB of storage, 1 million uploads/changes and 10 million reads a month, and no charge for bandwidth. 10 GB holds several thousand photos; long videos fill it fastest, so post those to YouTube and add the link.
- **Vercel Hobby:** the site, plus the API calls the editor makes. Visitors never call the API; they read photos and `site.json` from R2 directly.
- Uploads are capped at 300 MB per file in `api/uploads.js`.

## Bringing in his existing photos

Instagram only shows full profiles to signed-in users, and it doesn't allow downloading other people's media. Use one of these routes instead:

1. **Originals from his phone or camera.** This gives the best quality. Drag them into the right section in the editor.
2. **His Instagram data export.** In the Instagram app: *Settings → Accounts Centre → Your information and permissions → Download your information*. Choose Instagram, then media, then high quality. Unzip the export and drag the `media/posts` and `media/reels` folders' files into the editor.
3. **Embed reels directly.** Paste a post or reel link into *Add from Instagram*.

Twelve of his recent reels are already embedded across the Cycling, Travel, Wildlife, Fit Life and Kitchen sections.

## Security notes
- There is one admin account (username + password). The password is checked against a scrypt hash on the server and is never stored or shipped to the browser. A session lasts 8 hours.
- Login responses are deliberately slowed to make guessing harder. A long random password matters more than anything else here.
- The R2 API keys live only in Vercel's server settings. The browser gets a one-off upload link valid for 15 minutes, for one file under `media/`.
- Uploads only accept common image and video types, up to 300 MB each.
- Every publish keeps a dated copy in `content/history/` in the bucket, so an older version can be restored by copying it over `content/site.json`.
