# TrendAtlas AI Product Map And Prototype Brief

Date: 2026-06-16

## 1. Product Definition

TrendAtlas AI is a pre-production intelligence workspace for professional creators and podcast teams.

It does not replace creator taste. It reduces the research and ideation work that happens before recording:

- what topic should I make next?
- why does this topic matter now?
- what angle is still open?
- how should this fit my own voice?
- what hook, outline, or guest question map should I start from?
- which sources support the recommendation?

AuraMind is the parent brand. TrendAtlas AI is the first product.

## 2. Best First Wedge

The strongest first MVP is YouTube-first creator intelligence for AI, automation, SaaS, founder, and business creators or agencies.

Reason:

- YouTube has clearer public metadata than Instagram.
- Long-form creators feel the research and scripting pain more sharply.
- Transcripts and title patterns are useful signals.
- AI and tech niches move quickly, so "why now" matters.
- These buyers can understand paying EUR 49-99/month if the tool saves hours.

Podcast mode should be built as a visible module, but the first backend should not depend on unsafe scraping.

## 3. Real-Life Workflow

1. Creator signs up.
2. Creator enters niche, channel URL, target audience, content goals, disliked styles, and reference creators.
3. Creator connects owned YouTube account or uploads past scripts/transcripts.
4. TrendAtlas creates a "content DNA" profile:
   - tone
   - pacing
   - opening style
   - audience promise
   - recurring formats
   - topic boundaries
   - examples of approved and rejected outputs
5. Creator adds 5-25 competitor/reference channels.
6. System collects compliant public signals:
   - YouTube metadata
   - public transcripts where compliant
   - official RSS/news/product blogs
   - approved Reddit/API signals
   - user-pasted links
   - creator-owned data
7. System clusters signals into themes.
8. System scores topic opportunities.
9. Creator opens a daily or weekly brief.
10. Creator chooses an idea.
11. TrendAtlas generates:
   - why now
   - evidence notes
   - title paths
   - hook options
   - outline
   - short-form adaptation
   - optional script draft
12. Creator edits, approves, rejects, or marks "not my style."
13. Feedback updates creator memory and future scoring.

## 4. Source And Scraping Matrix

Use "scraping" carefully in public and funding language. The credible version is compliant signal collection, source extraction, and evidence summarization.

| Source | MVP use | Production path | Risk |
|---|---|---|---|
| Creator-owned YouTube channel | Analyze owned videos, metadata, captions, performance if granted | YouTube OAuth and YouTube Data API | Low with consent |
| Uploaded scripts/transcripts | Build creator voice and content DNA | File upload plus embeddings | Low |
| Competitor YouTube channels | Public video metadata, titles, descriptions, upload cadence | YouTube Data API plus manual competitor list | Low to medium |
| Public YouTube transcripts | Topic and hook analysis where available and terms-compliant | Terms review, approved transcript provider, or user-pasted transcript | Medium |
| YouTube comments | Audience questions and pain themes | YouTube Data API where allowed | Medium |
| RSS/news/product blogs | New launches, policy changes, tool updates | RSS, official blogs, search API, robots-aware extraction | Low |
| Reddit communities | Repeated audience questions | Official API or approved provider | Medium |
| Google Trends/search interest | Topic momentum | SerpAPI/DataForSEO/approved provider | Medium |
| Instagram owned account | Creator-owned insights and posts | Meta Graph API where eligible | Low to medium |
| Instagram competitor scraping | Avoid for MVP | Official APIs only; otherwise manual links | High |
| LinkedIn/X scraping | Avoid for MVP | Manual pasted links or approved APIs only | High |
| Podcast RSS feeds | Episodes, show notes, dates, guest names | RSS, Listen Notes/Podchaser APIs, Apple search metadata | Low to medium |
| Guest official site/articles | Guest profile, recent changes, owned claims | Robots-aware page extraction plus citations | Low |
| Prior guest interviews | Repeated topics and missed questions | Podcast RSS, YouTube metadata/transcripts where allowed, user-pasted links | Medium |

## 5. Core Agents

TrendAtlas should be built as a multi-agent workflow, not one giant chatbot.

### Creator Memory Agent

Inputs:

- owned channel data
- uploaded scripts/transcripts
- approved briefs
- rejected briefs
- explicit creator preferences

Outputs:

- content DNA profile
- voice instructions
- forbidden topics/styles
- preferred hook patterns

### Topic Scout Agent

Inputs:

- RSS/news/product blogs
- official changelogs
- selected keywords
- Reddit/API community signals
- search trend providers

Outputs:

- trend clusters
- "why now" summaries
- source-backed opportunity notes

### Competitor Monitor

Inputs:

- selected competitor/reference channels
- public metadata
- transcripts where compliant
- comments where allowed

Outputs:

- upload patterns
- hook patterns
- topic crowding
- underserved angles

### Relevance Orchestrator

Combines memory, topic scout, and competitor monitor output.

Scores each idea on:

- freshness
- audience demand
- creator fit
- competitor crowding
- angle gap
- evidence strength
- effort to produce
- urgency

### Brief Generator

Creates:

- ranked topic
- why now
- title options
- hook options
- outline
- research bullets
- short-form adaptation
- source notes

### Quality And Compliance Guard

Checks:

- unsupported claims
- missing source notes
- private-data risk
- platform terms risk
- over-generic AI writing
- whether human approval is required

## 6. Podcast Mode In Detail

Podcast mode is not just "write questions." It is a guest intelligence workflow.

### User Input

The host enters:

- guest name
- guest company/project
- guest website or profile URL
- show format
- audience level
- desired episode angle
- source links the host already trusts

### Source Queue

TrendAtlas collects or requests:

- guest official website
- recent articles
- podcast RSS episodes where guest appeared
- YouTube interviews where transcript access is compliant
- public talks or conference pages
- company blog/changelog
- books/newsletters/reports
- user-pasted social links for manual review

TrendAtlas should not automatically scrape private social profiles or logged-in pages.

### Extraction Fields

For each source, extract:

- source URL
- date
- source type
- guest role at the time
- main claim
- repeated talking point
- story/anecdote
- product/company milestone
- controversial or nuanced position
- topic already asked by another host
- unanswered follow-up opportunity

### Guest Dossier Output

The dossier should contain:

- one-paragraph guest summary
- current thesis
- recent changes since older interviews
- topics the guest repeats often
- topics hosts keep asking
- questions other hosts missed
- sensitive areas to avoid or handle carefully
- audience overlap with the show
- source confidence labels

### Question Map

Create question sets:

- warm opening questions
- origin/story questions
- technical depth questions
- contrarian or tension questions
- recent-change questions
- audience-practical questions
- follow-ups that depend on the guest answer
- closing questions

### Mock Interview Prep

The mock interview should use only the dossier and cited source notes. It should:

- answer as the guest might answer based on public material
- push back when the host asks a generic question
- suggest a sharper follow-up
- never invent private facts

## 7. Data Model

Recommended tables for MVP:

- users
- creator_profiles
- creator_sources
- competitor_channels
- source_items
- evidence_chunks
- trend_clusters
- creator_memory_profiles
- idea_candidates
- idea_scores
- generated_briefs
- feedback_events
- podcast_guests
- guest_sources
- guest_evidence_chunks
- interview_question_maps

Every generated recommendation should point back to evidence_chunks.

## 8. MVP Build Sequence

### Phase 0: Concierge Prototype

Goal: prove the workflow before automating everything.

- manually enter one creator niche
- manually add 10-25 competitor channels
- collect public metadata and a few transcripts where allowed
- collect 10-20 RSS/news/product sources
- generate 3 sample briefs
- ask 5 creators or agencies to review them

### Phase 1: Interactive Software Prototype

Goal: show the product experience.

- onboarding form
- source ledger
- simulated scan pipeline
- ranked ideas
- selected brief
- podcast guest dossier demo
- feedback buttons

### Phase 2: Real Data MVP

Goal: replace simulated data with real connectors.

- YouTube OAuth for owned channel
- manual competitor channel list
- YouTube Data API metadata
- RSS/news ingestion
- source ledger with citations
- embeddings for creator memory
- LLM-generated briefs from source chunks

### Phase 3: Beta

Goal: weekly usage by real users.

- beta creator workspace
- saved briefs
- edit/reject feedback loop
- email/Slack weekly brief
- podcast mode for selected testers
- basic billing or concierge beta invoicing

## 9. Prototype Built In This Folder

The included prototype demonstrates:

- actual workspace surface instead of a landing page
- creator setup
- source boundaries
- agent orchestration
- ranked idea scoring
- selected brief with hooks, outline, and evidence notes
- podcast guest source queue
- guest dossier
- question map
- 12-week build path

Open:

`outputs/trendatlas-prototype/index.html`

## 10. What Not To Claim Yet

Do not claim:

- finished AI agents
- paying customers
- product-market fit
- automated scraping of every platform
- compliant use of LinkedIn/Instagram/X competitor data at scale
- full script accuracy without human review

Safer claim:

TrendAtlas AI is being built as a privacy-conscious AI pre-production intelligence workspace that combines creator-owned data, compliant public signals, source-backed scoring, and human-approved briefs.
