---
name: video-poster
description: Use when the user wants a poster, flyer, announcement, event card, launch graphic, or title card that must work as a static image AND as a short video loop for Instagram Reels, TikTok, YouTube Shorts, or a website. Covers event posters, app/product launches, and generic announcements in any aspect ratio (9:16, 4:5, 1:1, 16:9). Builds an HTML/CSS poster where every frame is a pure function of time, then renders frame-accurate PNG stills or an MP4.
license: MIT
---

# Video Poster

One HTML file becomes a still **and** a video. No design app, no stock footage,
no assets — system fonts, CSS, and a frame renderer.

Canonical location: `~/.agents/skills/video-poster/`
It works from **any** project; never copy the engine into a project.

## The one rule

Every visual property must be a **pure function of `t`** (seconds). No CSS
`animation`, no `transition`, no `Date.now()`, no `Math.random()`.

```js
window.renderFrame = (t) => { /* set styles from t */ };
```

This is what makes a frame seekable. Break it and the video stutters, skips,
or renders identical frames.

## Workflow

1. **Gather** — subject, headline (1–3 short lines), date/time, 0–4 list items
   (lineup, speakers, features), footer, CTA, and the target size.
2. **Scaffold** into the project:
   ```bash
   node ~/.agents/skills/video-poster/scripts/new.js
   ```
   Creates `poster/index.html` from the template.
3. **Edit only the `CONFIG` block** at the top of the script. Everything else
   is layout — leave it alone unless the design needs to change.
4. **Preview** — `open poster/index.html`. Add `?safe` to see the Instagram UI
   bands, or `?t=3.5` to freeze on one frame: `open "poster/index.html?t=3.5&safe"`.
5. **Check a frame before rendering the whole thing**:
   ```bash
   node ~/.agents/skills/video-poster/render.js --still 3.2
   ```
   Look at the PNG. Fix overflow, orphans, or collisions. Repeat.
6. **Render**:
   ```bash
   node ~/.agents/skills/video-poster/render.js --out out/reel-9x16.mp4
   ```

## Sizes

| Target | Size | Use |
|---|---|---|
| Reels / TikTok / Shorts | 1080×1920 | the video |
| Instagram feed | 1080×1350 | the still |
| Square | 1080×1080 | carousel, avatar |
| YouTube thumbnail | 1920×1080 | landscape layout |

Set `width`/`height` in `CONFIG`. The 4:5, 1:1, and 16:9 sizes automatically use
a compact two-column layout. Render one MP4 per size; never scale a 9:16 render
to 4:5.

## Safe areas

Platform UI covers the edges. Keep all text inside:

- **9:16** — top 128px, bottom 340px
- **4:5** — top 84px, bottom 180px
- **1:1** — top 80px, bottom 160px
- **16:9** — top and bottom 56px
- Side margin 64px at 1080 wide

`?safe` draws the bands. Verify with `--still` and `--safe` before posting.

## Style rules

- **One accent colour.** Everything else is paper + ink.
- **Type does the work.** The 9:16 headline is 180–200px with tight tracking
  (−0.045em); compact layouts scale it down automatically.
- **Two or three type sizes maximum** per poster.
- **Left-aligned.** Centring flattens hierarchy.
- **Restraint in motion.** Stagger letters, then hold. The default 6-second loop
  is composed by 4s and clears in the final 0.6s for a clean restart. Set
  `loop: false` or `outro: 0` in `CONFIG` to keep the final frame composed.
- **No webfonts.** System stack only: `Helvetica Neue, Helvetica, Arial`.

## Verify before delivering

- [ ] Still at the final timestamp looks composed, not mid-animation
- [ ] No text in the safe-area bands
- [ ] Longest list item does not overflow
- [ ] Headline fits the width at its largest
- [ ] MP4 plays, and the loop does not jump

## Notes

- Requires Node 22+, Firefox, and ffmpeg on PATH (`ffmpeg -version`).
- Firefox is detected automatically on macOS; set `FIREFOX_BIN` elsewhere if needed.
- No npm packages or browser downloads are required.
- Never enable network access in the page. It is a local file.
- Do not add analytics, fonts, or CDN links to the template.
