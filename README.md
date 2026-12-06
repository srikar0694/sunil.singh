# Sunil Singh — Photography Portfolio

A parallax-scrolling photography portfolio in React. It has a password-protected editor. Photos and videos are stored in **Amazon S3** and served through **CloudFront**.

```
frontend/   React (Vite) site: GSAP ScrollTrigger + Lenis smooth scroll
backend/    AWS SAM stack: S3 bucket, CloudFront CDN, Lambda editor API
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

**Editor (`/login` → `/admin`)**
- Profile and home page: name, tagline, intro, bio, passions, links, hero image and portrait.
- Per section: drag-and-drop upload of many photos and videos at once, with progress bars. Uploads go straight from the browser to S3 using short-lived signed URLs.
- Paste any Instagram post or reel link to embed it.
- Edit captions, reorder, set the cover, move an item to another section, or delete it.
- Add, rename, reorder or delete sections.
- **Publish** writes `content/site.json` to S3 and refreshes CloudFront. A dated backup is kept in `content/history/` on every publish.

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

With no `VITE_API_URL` set, the editor runs in **demo mode**:
- the password is `demo`
- uploads stay in your browser
- Publish saves to localStorage

## Deploy to AWS

You need the AWS CLI and the AWS SAM CLI, both signed in to your account. Mumbai (`ap-south-1`) is a good region.

```bash
cd backend

# 1. Choose the editor password and hash it (only the hash is stored)
node scripts/hash-password.mjs "a-long-password-for-uncle"

# 2. Deploy the stack (bucket, CloudFront, API)
sam build
sam deploy --guided --stack-name sunil-portfolio --region ap-south-1
#   AdminPasswordHash = <output of step 1>
#   JwtSecret         = <output of: openssl rand -hex 32>
#   AllowedOrigin     = *   (change to https://your-domain once you have one)

# 3. Build the site and upload it
./scripts/deploy-site.sh sunil-portfolio
```

The script prints the CloudFront URL. Open `<url>/login` to sign in to the editor.

To change the password later, hash a new one and run `sam deploy` again with the new `AdminPasswordHash`.

### Custom domain (optional)
1. Request a certificate in **ACM in us-east-1** for your domain.
2. Add `Aliases` and a `ViewerCertificate` to the `Distribution` in `template.yaml`, then redeploy.
3. Point your DNS at the CloudFront domain.
4. Set `AllowedOrigin` to `https://your-domain`.

### Rough monthly cost
For a personal portfolio with a few thousand visits, S3 + CloudFront + Lambda usually costs well under US$2 a month. Large video files are the main cost driver.

## Bringing in his existing photos

Instagram only shows full profiles to signed-in users, and it doesn't allow downloading other people's media. Use one of these routes instead:

1. **Originals from his phone or camera.** This gives the best quality. Drag them into the right section in the editor.
2. **His Instagram data export.** In the Instagram app: *Settings → Accounts Centre → Your information and permissions → Download your information*. Choose Instagram, then media, then high quality. Unzip the export and drag the `media/posts` and `media/reels` folders' files into the editor.
3. **Embed reels directly.** Paste a post or reel link into *Add from Instagram*.

Twelve of his recent reels are already embedded across the Cycling, Travel, Wildlife, Fit Life and Kitchen sections.

## Security notes
- There is one editor account. The password is checked against a scrypt hash, and the editor session lasts 8 hours.
- The API is rate limited by API Gateway, and login responses are deliberately slowed to make guessing harder.
- The bucket is private. Only CloudFront can read it, through Origin Access Control.
- Uploads only accept common image and video types, up to 1 GB each, and can only be written under `media/`.
- Bucket versioning keeps overwritten or deleted files for 30 days.
