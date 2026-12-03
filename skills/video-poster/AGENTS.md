# Video Poster

Build a poster that is both a still image and a short video loop. Instagram Reels, TikTok, YouTube Shorts, feed, square, and landscape.

## Structure

- `SKILL.md` — workflow, sizes, safe areas, and the one animation rule
- `render.js` — frame renderer (Firefox + ffmpeg)
- `scripts/new.js` — scaffold `poster/index.html` in the target project
- `templates/poster.html` — layout. Edit the `CONFIG` block only
- `metadata.json` — version and abstract

## Usage

Apply when the user wants a poster, flyer, announcement, event card, launch graphic, or title card that must work as a PNG and as an MP4.

Install this folder at `~/.agents/skills/video-poster/`. The skill calls that path. Do not copy the renderer into the project being designed. Scaffold with `scripts/new.js`, then render from the skill directory.

Requires Node 22+, Firefox, and ffmpeg on `PATH`.

## Priority

The frame function is **CRITICAL**: every visual property is a pure function of `t`. No CSS `animation`, no `transition`, no `Date.now()`, no `Math.random()`.
