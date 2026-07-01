# TrendAtlas AI Research Workbench

![TrendAtlas AI Research Workbench hero](docs/brand/repo-hero.svg)

![TrendAtlas proof console](docs/brand/proof-console.svg)

![Status](https://img.shields.io/badge/status-local%20prototype-2A3B55)
![Sources](https://img.shields.io/badge/sources-public%20signals-0E7C66)
![Focus](https://img.shields.io/badge/focus-creator%20intelligence-2563EB)

TrendAtlas AI is a creator research workbench for turning public creator signals into practical content decisions for YouTube, podcast, and short-form teams.

![TrendAtlas local QA screenshot](docs/screenshots/trendatlas-local-shortform-qa.png)

## Product Snapshot

| Signal | Detail |
| --- | --- |
| User | Creator, podcast, or short-form team |
| Job | Decide what to make next using public evidence |
| Output | Research trace, competitor context, topic ideas, and content planning support |
| Current state | Local prototype with serverless API route and QA screenshot |

## What It Does

- Accepts a creator/video URL, niche, market, and competitor seeds.
- Shows a transparent research pipeline instead of a black-box output.
- Uses public-source boundaries for YouTube/news-style research.
- Produces creator intelligence, competitor context, topic ideas, podcast angles, and short-form planning support.
- Includes visible source boundaries for unsupported or unavailable data sources.

## Why This Exists

Creator strategy tools are most useful when they separate evidence from guesses. TrendAtlas is designed around a simple workflow: use public signals, show the trace, and make the limits clear before generating recommendations.

## Local Artifact

- App shell: `index.html`
- Client logic: `app.js`
- Styling: `styles.css`
- API route: `api/analyze.js`
- Package: `package.json`
- QA screenshot: `docs/screenshots/trendatlas-local-shortform-qa.png`

## Run Locally

```bash
npm install
npm run check
npm run start
```

Open the local server URL. Deploy with a serverless provider that supports `api/analyze.js`.

## Portfolio Proof

This project demonstrates AI product thinking across research UX, source transparency, content operations, creator workflow design, and serverless API structure.

## Build Queue

- Confirm the deployment URL before adding a live demo link.
- Add a short architecture section for the client and API flow.
- Add example research runs with saved public-source traces.
