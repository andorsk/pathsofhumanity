# Path for Humanity

Twenty years from now, which world do we wake up in? Hosted at https://pathsofhumanity.com (GitHub Pages).

You walk a road through 2026–2046 in 3D. At ten forks (how fast AI comes, what people live on, whether we live past 150 and who gets to, minds, children,
power, alignment) you say what you think will most likely happen; the city changes with every answer. Your road ends in one of 36 worlds, which you stand in through a
street view. Then you choose the world you actually *want*, and see humanity's answers: what people want, where
people's roads end, and what forecasters give. Every answer is counted.

## What's here
- `index.html`: the whole experience (built from `app/`).
- `w/<world>.jpg`: one image per world. `w/<world>/`: a share page per world (Open Graph card, then opens that world).
- `cards/`: 1200×630 share cards: `home.jpg` and `w-<world>.jpg`.
- `r/<road>/`: share pages from the earlier Road of AI; they now open the home page.
- `votes/`: the vote counter (Cloudflare Worker + D1).
- `app/`: the sources.
  - `roadmap.json` is the one source of content: a graph of questions (built by `build_roadmap.py`), 36 worlds, their looks, street details and reading lists.
    Rebuild it with `python3 app/build_roadmap.py`; check it with `node app/check-roadmap.js`
    (36 worlds all reachable, 6–10 questions per road, increasing years, odds sum to 1).
  - `src.html` (page), `journey.js` (the roadmap logic), `road3d.js` (the 3D road and street view, Three.js 0.160),
    `sound.js` (Web Audio, all generated). `python3 app/build.py` writes `app/index.html`.
  - `python3 app/site2.py` writes the site (page with share tags, world pages, cards). Cards need the full-size
    window renders: set `PFH_SCENES` to that folder.

## Counting
On pathforhumanity.com the page posts each answer to `https://votes.pathforhumanity.com` and reads the tally.
Anywhere else, or until the counter is deployed, it shows labelled sample counts.
- One answer per browser per question (random id, nothing personal); changing your answer replaces it.
- Forecasts count as the first 100 answers on each question, so early results lean on the forecasts.

Deploy (needs a Cloudflare account; the token lives in gopass):
```
cd votes
npx wrangler d1 create pfh-votes            # paste the id into wrangler.toml
npx wrangler d1 execute pfh-votes --remote --file schema.sql
npx wrangler deploy                         # then route votes.pathforhumanity.com to it
```
Test locally with no account: `node --test votes/test.mjs`, or `node votes/dev.mjs` for a local counter on :8836.
