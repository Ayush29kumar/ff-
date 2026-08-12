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

Two things are intentionally left for you:

1. **Her Instagram handle** — `index.html`, search for `saving this space`.
   Replace with the real handle once she picks one, or leave it as the nudge
   it currently is.
2. **The date** — hero says `13 August`. Change if you're sending it another day.

There is no sign-off on the last slide — it ends on the birthday wish and the
replay button.

## Story mode

The page plays itself. Each slide holds for a few seconds, then fades to the
next, with progress bars across the top — like an Instagram story. Thirteen
slides, about **112 seconds** end to end.

Ways to move around:

- **tap anywhere** — next slide; the left third goes back
- **hold** — pauses while held, like a story
- **Pause button** (bottom left) — stops the clock until tapped again
- **← / →** to move, **Space** to pause
- side arrows appear only on screens wide enough to fit them beside the text
- it **holds on the last slide** rather than looping; "Play it again" restarts

**To change the pacing:** every `<section class="slide">` in `index.html`
carries `data-hold="7000"` — milliseconds on screen. Raise it to give her
longer with a slide; the progress bar and auto-advance both follow the number,
so nothing else needs touching. The text-heavy slides are already at 12000.

**It falls back to a normal scrolling page** when JavaScript is off or the
reader has reduced motion turned on — auto-advancing text is exactly what that
setting asks us not to do. Nothing is hidden in that mode.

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
index.html              13 story slides, all content lives here
styles/tokens.css       palette, type scale, spacing, motion
styles/base.css         reset, type + surface primitives
styles/sections.css     story layout, chrome, per-slide styling
styles/fonts.css        self-hosted Fraunces + Karla
js/main.js              story engine, confetti, Howler music toggle
vendor/                 GSAP, canvas-confetti, Howler
assets/photos/          8 .webp on the page; .jpg are the originals
tools/make-music.py     build-time only, never runs in the browser
```

The `.jpg` originals in `assets/photos/` aren't referenced by the page. They're
kept as source files — safe to delete before deploying if you want the folder
1.5 MB lighter.

## Verified

Checked in Chromium at 320×568, 390×844, 414×896, 768×1024, 1440×900 and
844×390 (landscape), walking all 13 slides at each size:

- No horizontal overflow at any width, no console errors, no failed requests
- Every slide advances on its own; progress bars fill; pause actually stops
  the clock; tap / arrows / keyboard all move between slides
- Holds on the last slide instead of looping; "Play it again" restarts it
- No photo is clipped at any width (checked 320 / 360 / 390 / 768 / 1440)
- Tapping the music or pause button does not also skip a slide
- Confetti on load; music play → pause → resume cycles correctly and keeps
  playing across slide changes
- First load is **824 KB / 21 requests** with **zero** audio bytes. All eight
  photos load upfront — in story mode every slide is already in the DOM, so
  lazy-loading them would mean a blank frame when a slide appears.
- `prefers-reduced-motion`: story mode is skipped entirely — it becomes a
  normal scrolling page with everything visible and no confetti
- JavaScript disabled: same scrolling fallback, full message still reads

## Notes

- Fonts and libraries are vendored locally, so the page has no external
  dependencies and can't break because a CDN is slow or blocked.
- Eight photos are on the page, all converted to WebP: three portrait prints
  in "why today matters", the three aquarium shots on their own slide, and two
  in the closing section.
- The aquarium photos are landscape (4:3) rather than portrait, so they use
  `.polaroid--wide`. On a phone the three of them side by side would be ~105px
  each — too small to see her in a dark photo — so under 46rem they stack into
  an overlapping pile instead and get ~2.5× wider.
- `family_moment.webp` is the one photo in `assets/photos/` **not** on the
  page — it was taken sideways, and none of the source photos carry an EXIF
  orientation tag, so nothing auto-corrects it. Worth knowing if you add more
  photos: check them after converting rather than trusting the filename.
- To add a third print to the closing cluster, drop the file in
  `assets/photos/` and add a `<figure class="polaroid polaroid--c">` beside the
  two already there in `index.html` — that slot is free.
- The music button sits above the iOS home bar via `env(safe-area-inset-bottom)`.
