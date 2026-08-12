# Happy Birthday, Kshama

Single-page birthday site. Plain HTML/CSS/JS — no build step, no framework,
no CDN. Open `index.html` and it works.

## Run it locally

```bash
cd ~/Desktop/birthday-site
python3 -m http.server 8787
# then open http://localhost:8787
```

A plain `file://` open mostly works too, but use the server — some browsers
block the audio fetch over `file://`.

## Deploy

Everything is static and self-contained, so any host works.

| Host | How |
|------|-----|
| **Netlify** | Drag the `birthday-site` folder onto [app.netlify.com/drop](https://app.netlify.com/drop). Instant URL; claim it with a free account to keep it. |
| **Vercel** | `npx vercel --prod` from this folder. |
| **GitHub Pages** | Push the folder, then Settings → Pages → deploy from branch root. |

Netlify Drop is the fastest path if you just need a link to send.

## Before you send it

Three things are intentionally left for you:

1. **Her Instagram handle** — `index.html`, search for `saving this space`.
   Replace with the real handle once she picks one, or leave it as the nudge
   it currently is.
2. **The date** — hero says `13 August`. Change if you're sending it another day.
3. **The signature** — the closing section signs off `Always / Ayush`. Change
   the name or the word above it if you want something different.

## Swapping the music

The current track is a 16-second instrumental loop generated offline, so the
page ships with working music and no API key. It's 129 KB and loads only when
she taps the button — nothing audio-related touches first paint.

To use a real song instead, drop in a file named `music-loop.m4a` (and
optionally `music-loop.mp3` as fallback):

```bash
ffmpeg -i your-song.mp3 -c:a aac -b:a 96k assets/music-loop.m4a
```

Keep it under ~1 MB and make sure it loops without an obvious seam. To
regenerate the built-in loop after editing the chord progression:

```bash
python3 tools/make-music.py
ffmpeg -y -i assets/music-loop.wav -c:a aac -b:a 64k assets/music-loop.m4a
ffmpeg -y -i assets/music-loop.wav -c:a libmp3lame -b:a 64k assets/music-loop.mp3
rm assets/music-loop.wav
```

## What's in here

```
index.html              five sections, all content lives here
styles/tokens.css       palette, type scale, spacing, motion
styles/base.css         reset, primitives, reveal states
styles/sections.css     per-section layout
styles/fonts.css        self-hosted Fraunces + Karla
js/main.js              GSAP reveals, confetti, Howler music toggle
vendor/                 GSAP, ScrollTrigger, canvas-confetti, Howler
assets/photos/          5 .webp on the page; .jpg are untouched originals
tools/make-music.py     build-time only, never runs in the browser
```

The `.jpg` originals in `assets/photos/` aren't referenced by the page. They're
kept as source files — safe to delete before deploying if you want the folder
1.3 MB lighter.

## Verified

Checked in Chromium at 320 / 390 / 768 / 1440 px:

- No horizontal overflow at any width, no console errors, no failed requests
- All scroll reveals fire; none stuck hidden
- Confetti on hero load; music play → pause → resume cycles correctly
- First load is **613 KB / 17 requests** with **zero** audio bytes (3 of the 5
  photos; the closing pair lazy-loads on scroll, reaching 737 KB total)
- `prefers-reduced-motion`: all content visible, no confetti, no animation
- JavaScript disabled: the full message still renders and reads

## Notes

- Fonts and libraries are vendored locally, so the page has no external
  dependencies and can't break because a CDN is slow or blocked.
- Photos are capped at 900px wide and converted to WebP. Five are on the page:
  three in "why today matters", two in the closing section.
- `family_moment.webp` is still in `assets/photos/` but **not used** — it was
  taken sideways, and no source photo has an EXIF orientation tag, so nothing
  auto-corrects it. To swap a new photo into that slot, drop the file in
  `assets/photos/` and add a third `<figure class="polaroid polaroid--c">` to
  the closing cluster in `index.html`, matching the two already there.
- The music button sits above the iOS home bar via `env(safe-area-inset-bottom)`.
