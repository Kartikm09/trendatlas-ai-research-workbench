const $ = (selector) => document.querySelector(selector);

function escapeHTML(value = "") {
  return String(value ?? "").replace(/[&<>"']/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[char];
  });
}

function safeUrl(value = "") {
  if (String(value).startsWith("/")) return value;

  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "#";
  } catch {
    return "#";
  }
}

function compactNumber(value) {
  if (value === null || value === undefined || value === "") return "not public";
  const number = Number(value);
  if (!Number.isFinite(number)) return "not public";
  return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(number);
}

function setText(selector, value) {
  const element = $(selector);
  if (element) element.textContent = value;
}

function platformLabel(value) {
  return (
    {
      youtube: "YouTube research",
      instagram: "Instagram manual brief only",
      podcast: "Podcast brief from web signals",
    }[value] || value
  );
}

function parseCompetitors(value = "") {
  return String(value)
    .split(/\n|,/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 24);
}

function getPayload() {
  return {
    creatorUrl: $("#creatorUrl").value.trim(),
    platform: $("#platform").value,
    niche: $("#niche").value.trim() || "AI creator content",
    market: $("#market").value,
    depth: Number($("#depth").value),
    competitors: parseCompetitors($("#competitors").value),
  };
}

function buildFallbackResult(payload, reason = "The live API was not reachable from this preview.") {
  return {
    mode: "fallback",
    platform: payload.platform,
    creator: {
      url: payload.creatorUrl,
      label: payload.creatorUrl || "Creator link",
    },
    niche: payload.niche,
    market: payload.market,
    requestedDepth: payload.depth,
    actualCompetitorCount: 0,
    competitorVideoCount: 0,
    competitors: [],
    competitorVideos: [],
    videos: [],
    news: [],
    ideas: [
      {
        score: 0,
        title: "No live research completed",
        why: "The app could not reach the analysis endpoint from this environment, so it is not showing fake competitor data.",
        format: "error state",
        hook: "Connect the live API before judging research output.",
        evidence: [reason],
      },
    ],
    podcast: {
      thesis: "No live research completed.",
      questions: ["Why did the live API fail?", "Which source should be retried first?"],
      rehearsal: "Retry on the deployed Vercel URL where the serverless API can run.",
    },
    shortFormPlan: [
      {
        source: "No ranked video yet",
        hook: "No short-form plan was generated because the live API did not return evidence.",
        clipIdea: "Retry the live endpoint before cutting clips.",
        editPattern: "No edit plan until source evidence is available.",
        caption: "No fake short-form plan generated.",
        duration: "0s",
        proof: reason,
      },
    ],
    brain: {
      mode: "blocked",
      connected: false,
      provider: "none",
      model: "",
      status: "Live API did not run, so no brain synthesis was produced.",
      summary: "No live research completed.",
      strategicRead: "No source evidence was available.",
      hotTake: "Do not trust a brief without source evidence.",
      titleDirections: [],
      nextResearchActions: ["Retry on the deployed Vercel URL."],
      evidenceUsed: [],
    },
    decisionBrief: {
      recommendation: "No decision generated because no live research completed.",
      makeNext: "Retry the deployed API before judging output quality.",
      whyNow: "No live source, competitor, news, or transcript evidence was available.",
      competitorGap: "No competitor benchmark was ranked.",
      proof: [reason],
      nextActions: ["Retry on the deployed Vercel URL.", "Check whether /api/analyze is reachable."],
    },
    researchIntegrity: {
      counts: {
        sourceVideos: 0,
        competitorVideos: 0,
        competitorChannels: 0,
        unresolvedCompetitors: 0,
        newsSignals: 0,
        publicTranscriptSamples: 0,
      },
      scanned: ["No live sources scanned."],
      working: ["Fallback mode only."],
      limited: ["No source, competitor, news, or transcript rows are fabricated."],
      modes: {
        watch: [],
        source: [],
        competitor: "not-run",
        news: "not-run",
        brain: "blocked",
      },
    },
    trace: [
      {
        status: "complete",
        title: "Read form input",
        detail: `Platform ${platformLabel(payload.platform)}, market ${payload.market}, target depth ${payload.depth}.`,
        code: "app.js:getPayload",
      },
      {
        status: "error",
        title: "POST /api/analyze did not return live data",
        detail: reason,
        code: "app.js:fetchAnalysis",
      },
      {
        status: "blocked",
        title: "No fake replacement data rendered",
        detail: "The UI is intentionally empty instead of pretending it scraped competitor metadata.",
        code: "app.js:buildFallbackResult",
      },
    ],
    adapters: [
      {
        name: "Analysis API",
        status: "error",
        detail: reason,
        sourceUrl: "/api/analyze",
      },
      {
        name: "Research data",
        status: "blocked",
        detail: "No source, competitor, or news rows are fabricated in fallback mode.",
      },
    ],
    limitations: ["Static preview mode cannot run the Vercel API.", "No fake competitor data is shown."],
    sourceNote: `No live research completed: ${reason}`,
  };
}

function renderTrace(trace = []) {
  const steps = trace.length
    ? trace
    : [
        {
          status: "idle",
          title: "No request sent yet",
          detail: "Paste a source, choose a niche, and run the transparent research action.",
          code: "waiting",
        },
      ];

  $("#operationLog").innerHTML = steps
    .map(
      (step, index) => `
        <li class="log-step ${escapeHTML(step.status || "complete")}">
          <div class="log-index">${index + 1}</div>
          <div>
            <span>${escapeHTML(step.status || "complete")}</span>
            <strong>${escapeHTML(step.title || "Operation")}</strong>
            <p>${escapeHTML(step.detail || "")}</p>
            ${step.code ? `<code>${escapeHTML(step.code)}</code>` : ""}
          </div>
        </li>
      `
    )
    .join("");
}

function renderAdapters(adapters = []) {
  const visibleAdapters = adapters.length
    ? adapters
    : [
      {
        name: "Brain gateway",
        status: "idle",
        detail:
            "Will use ZenMux Kimi if configured. Otherwise it returns deterministic evidence synthesis and says so clearly.",
        },
        {
          name: "YouTube metadata extractor",
          status: "idle",
          detail: "Will fetch RSS, then enrich public watch pages with views, likes, duration, keywords, and descriptions.",
        },
        {
          name: "Transcript and claim extractor",
          status: "idle",
          detail: "Will pull public caption samples when YouTube exposes caption tracks on the watch page.",
        },
        {
          name: "Competitor ranking",
          status: "idle",
          detail: "Will resolve seed channels and rank their videos by performance plus niche fit.",
        },
        {
          name: "Live trend search",
          status: "idle",
          detail: "Will run a niche plus market Google News RSS query.",
        },
      ];

  $("#adapterGrid").innerHTML = visibleAdapters
    .map((adapter) => {
      const href = adapter.sourceUrl ? safeUrl(adapter.sourceUrl) : "";
      const source = href && href !== "#" ? `<a href="${escapeHTML(href)}" target="_blank" rel="noreferrer">Source</a>` : "";
      return `
        <article class="adapter ${escapeHTML(adapter.status || "idle")}">
          <span>${escapeHTML(adapter.status || "idle")}</span>
          <strong>${escapeHTML(adapter.name || "Adapter")}</strong>
          <p>${escapeHTML(adapter.detail || "")}</p>
          ${source}
        </article>
      `;
    })
    .join("");
}

function renderDecisionBrief(brief = {}) {
  const proof = Array.isArray(brief.proof) ? brief.proof : [];
  const nextActions = Array.isArray(brief.nextActions) ? brief.nextActions : [];

  $("#decisionBrief").innerHTML = `
    <div class="decision-hero">
      <span>Recommendation</span>
      <h3>${escapeHTML(brief.recommendation || "Run a live research audit to generate the decision.")}</h3>
    </div>
    <div class="decision-grid">
      <article>
        <span>Make next</span>
        <strong>${escapeHTML(brief.makeNext || "Waiting for evidence.")}</strong>
      </article>
      <article>
        <span>Why now</span>
        <strong>${escapeHTML(brief.whyNow || "Waiting for live trend or competitor timing.")}</strong>
      </article>
      <article>
        <span>Competitor gap</span>
        <strong>${escapeHTML(brief.competitorGap || "Waiting for ranked competitor proof.")}</strong>
      </article>
    </div>
    <div class="decision-evidence">
      <article>
        <span>Proof used</span>
        <ul>
          ${proof.length ? proof.map((item) => `<li>${escapeHTML(item)}</li>`).join("") : "<li>No proof rows yet.</li>"}
        </ul>
      </article>
      <article>
        <span>Next actions</span>
        <ul>
          ${
            nextActions.length
              ? nextActions.map((item) => `<li>${escapeHTML(item)}</li>`).join("")
              : "<li>Run a live research audit first.</li>"
          }
        </ul>
      </article>
    </div>
  `;
}

function renderIntegrity(integrity = {}) {
  const counts = integrity.counts || {};
  const scanned = Array.isArray(integrity.scanned) ? integrity.scanned : [];
  const working = Array.isArray(integrity.working) ? integrity.working : [];
  const limited = Array.isArray(integrity.limited) ? integrity.limited : [];
  const modes = integrity.modes || {};

  $("#integrityOutput").innerHTML = `
    <div class="integrity-counts">
      <article><span>Sources</span><strong>${escapeHTML(counts.sourceVideos ?? 0)}</strong></article>
      <article><span>Competitor videos</span><strong>${escapeHTML(counts.competitorVideos ?? 0)}</strong></article>
      <article><span>Channels</span><strong>${escapeHTML(counts.competitorChannels ?? 0)}</strong></article>
      <article><span>Transcripts</span><strong>${escapeHTML(counts.publicTranscriptSamples ?? 0)}</strong></article>
      <article><span>News</span><strong>${escapeHTML(counts.newsSignals ?? 0)}</strong></article>
    </div>
    <div class="integrity-grid">
      <article>
        <span>Scanned</span>
        <ul>${(scanned.length ? scanned : ["No scan has run yet."]).map((item) => `<li>${escapeHTML(item)}</li>`).join("")}</ul>
      </article>
      <article>
        <span>Working</span>
        <ul>${(working.length ? working : ["Waiting for adapters."]).map((item) => `<li>${escapeHTML(item)}</li>`).join("")}</ul>
      </article>
      <article>
        <span>Limits</span>
        <ul>${(limited.length ? limited : ["Limits will appear after a run."]).map((item) => `<li>${escapeHTML(item)}</li>`).join("")}</ul>
      </article>
    </div>
    <div class="mode-row">
      ${(modes.watch || []).map((mode) => `<span>${escapeHTML(mode)}</span>`).join("")}
      ${(modes.transcript || []).map((mode) => `<span>${escapeHTML(`transcript: ${mode}`)}</span>`).join("")}
      ${modes.competitor ? `<span>${escapeHTML(`competitor: ${modes.competitor}`)}</span>` : ""}
      ${modes.news ? `<span>${escapeHTML(`news: ${modes.news}`)}</span>` : ""}
      ${modes.brain ? `<span>${escapeHTML(`brain: ${modes.brain}`)}</span>` : ""}
    </div>
  `;
}

function metricsLine(item) {
  const metrics = [
    item.channelTitle || item.source,
    item.published,
    item.durationLabel,
    item.viewCount !== undefined && item.viewCount !== null ? `${compactNumber(item.viewCount)} views` : "views unavailable",
    item.likeCount !== undefined && item.likeCount !== null ? `${compactNumber(item.likeCount)} likes` : "likes unavailable",
    item.commentCount !== undefined && item.commentCount !== null ? `${compactNumber(item.commentCount)} comments` : "comments not public",
    item.watchTime ? `${item.watchTime} watch time` : "watch time not public",
    item.transcriptSample ? `${item.transcriptStatus || "caption"} pulled` : item.transcriptStatus ? item.transcriptStatus : "",
    Number.isFinite(Number(item.topicScore)) ? `${item.topicScore}% niche fit` : "",
    Number.isFinite(Number(item.rankScore)) ? `rank ${item.rankScore}` : "",
  ].filter(Boolean);

  return metrics.join(" - ");
}

function renderSignals(container, items, emptyLabel) {
  container.innerHTML = items.length
    ? items
        .slice(0, 8)
        .map(
          (item) => `
            <article class="signal-item ${item.viewCount !== undefined ? "video-signal" : ""}">
              <a href="${escapeHTML(safeUrl(item.url))}" target="_blank" rel="noreferrer">${escapeHTML(item.title)}</a>
              <small>${escapeHTML(metricsLine(item) || `${item.source || "Source"} - ${item.published || "recent"}`)}</small>
              ${
                item.descriptionSample
                  ? `<p class="source-excerpt">${escapeHTML(item.descriptionSample)}</p>`
                  : ""
              }
              ${
                item.transcriptSample
                  ? `<p class="transcript-excerpt"><strong>Transcript signal:</strong> ${escapeHTML(item.transcriptSample)}</p>`
                  : ""
              }
              ${
                item.keywords?.length
                  ? `<div class="keyword-row">${item.keywords
                      .slice(0, 6)
                      .map((keyword) => `<span>${escapeHTML(keyword)}</span>`)
                      .join("")}</div>`
                  : ""
              }
              ${
                item.transcriptStatus
                  ? `<div class="pill-row"><span class="pill">${escapeHTML(item.transcriptStatus)}</span>${
                      item.transcriptSource ? `<span class="pill cyan">${escapeHTML(item.transcriptSource)}</span>` : ""
                    }</div>`
                  : ""
              }
            </article>
          `
        )
        .join("")
    : `<article class="signal-item"><strong>${escapeHTML(emptyLabel)}</strong><small>No public source returned yet.</small></article>`;
}

function renderCompetitors(result) {
  const competitorVideos = result.competitorVideos || [];
  const competitors = result.competitors || [];
  const grid = $("#competitorGrid");
  grid.classList.toggle("video-ranking", competitorVideos.length > 0);
  $("#competitorCount").textContent = competitorVideos.length
    ? `${competitorVideos.length} ranked videos`
    : `${competitors.length} channels`;

  if (competitorVideos.length) {
    grid.innerHTML = competitorVideos
      .slice(0, 18)
      .map(
        (video, index) => `
          <article class="competitor video-card">
            <div class="rank-badge">#${index + 1}</div>
            <strong><a href="${escapeHTML(safeUrl(video.url))}" target="_blank" rel="noreferrer">${escapeHTML(video.title)}</a></strong>
            <small>${escapeHTML(metricsLine(video))}</small>
            <p>${escapeHTML(video.descriptionSample || "No description sample returned.")}</p>
            ${
              video.transcriptSample
                ? `<p class="transcript-excerpt"><strong>Transcript signal:</strong> ${escapeHTML(video.transcriptSample)}</p>`
                : ""
            }
            <div class="pill-row">
              <span class="pill">${escapeHTML(video.channelTitle || video.source || "Competitor")}</span>
              <span class="pill cyan">${escapeHTML(video.metadataMode || "metadata")}</span>
              <span class="pill green">${escapeHTML(video.sourceMode || "source")}</span>
              ${video.transcriptStatus ? `<span class="pill">${escapeHTML(video.transcriptStatus)}</span>` : ""}
            </div>
          </article>
        `
      )
      .join("");
    return;
  }

  grid.innerHTML = competitors.length
    ? competitors
        .map(
          (item) => `
            <article class="competitor">
              <strong>${escapeHTML(item.name)}</strong>
              <small>${escapeHTML(item.status || "channel")}</small>
              <div class="pill-row">
                <span class="pill">${escapeHTML(`${item.matchedVideos || 0} videos`)}</span>
                <span class="pill cyan">${escapeHTML(item.avgViews ? `${compactNumber(item.avgViews)} avg views` : "views unavailable")}</span>
              </div>
            </article>
          `
        )
        .join("")
    : `<article class="competitor"><strong>No competitor videos</strong><small>Run the live endpoint with YouTube handles.</small></article>`;
}

function renderIdeas(ideas = []) {
  $("#ideaCount").textContent = `${ideas.length} briefs`;
  $("#ideaList").innerHTML = ideas.length
    ? ideas
        .map(
          (idea) => `
            <article class="idea">
              <div class="idea-score">${escapeHTML(idea.score)}</div>
              <div>
                <h3>${escapeHTML(idea.title)}</h3>
                <p>${escapeHTML(idea.why)}</p>
                <small>${escapeHTML(idea.format)} - Hook: ${escapeHTML(idea.hook)}</small>
                ${
                  idea.evidence?.length
                    ? `<ul class="evidence-list">${idea.evidence
                        .map((item) => `<li>${escapeHTML(item)}</li>`)
                        .join("")}</ul>`
                    : ""
                }
              </div>
            </article>
          `
        )
        .join("")
    : `<article class="idea"><div class="idea-score">0</div><div><h3>No evidence brief yet</h3><p>Run a live source request first.</p></div></article>`;
}

function renderBrain(brain = {}) {
  const connected = Boolean(brain.connected);
  const providerLabel = brain.provider && brain.provider !== "no-provider" ? brain.provider : "Kimi/OpenRouter";
  const statusLabel = connected
    ? `${providerLabel} connected`
    : brain.mode && brain.mode !== "not-ready"
      ? "Evidence engine"
      : "Kimi route not connected";
  const statLabel = connected ? `${providerLabel}` : "Evidence engine";

  setText("#brainStatus", statusLabel);
  setText("#statBrain", statLabel);

  const titleDirections = Array.isArray(brain.titleDirections) ? brain.titleDirections : [];
  const nextActions = Array.isArray(brain.nextResearchActions) ? brain.nextResearchActions : [];
  const evidenceUsed = Array.isArray(brain.evidenceUsed) ? brain.evidenceUsed : [];

  $("#brainOutput").innerHTML = `
    <article class="brain-read ${connected ? "connected" : "deterministic"}">
      <div class="brain-meta">
        <span>${escapeHTML(brain.mode || "not-ready")}</span>
        <span>${escapeHTML(brain.provider || "no-provider")}${brain.model ? ` / ${escapeHTML(brain.model)}` : ""}</span>
      </div>
      <h3>${escapeHTML(brain.hotTake || brain.summary || "No brain synthesis yet")}</h3>
      <p>${escapeHTML(brain.strategicRead || brain.summary || "Run a live research pass first.")}</p>
      ${brain.audienceTension ? `<p><strong>Audience tension:</strong> ${escapeHTML(brain.audienceTension)}</p>` : ""}
      ${brain.competitorPlaybook ? `<p><strong>Competitor playbook:</strong> ${escapeHTML(brain.competitorPlaybook)}</p>` : ""}
      ${brain.openGap ? `<p><strong>Open gap:</strong> ${escapeHTML(brain.openGap)}</p>` : ""}
      <small>${escapeHTML(brain.status || "")}</small>
    </article>
    ${
      titleDirections.length
        ? `<div class="brain-columns">
            ${titleDirections
              .slice(0, 4)
              .map(
                (item) => `
                  <article>
                    <strong>${escapeHTML(item.title || "Untitled direction")}</strong>
                    <p>${escapeHTML(item.why || "")}</p>
                  </article>
                `
              )
              .join("")}
          </div>`
        : ""
    }
    ${
      nextActions.length || evidenceUsed.length
        ? `<div class="brain-evidence">
            ${
              nextActions.length
                ? `<article><strong>Next research actions</strong><ul>${nextActions
                    .map((item) => `<li>${escapeHTML(item)}</li>`)
                    .join("")}</ul></article>`
                : ""
            }
            ${
              evidenceUsed.length
                ? `<article><strong>Evidence used</strong><ul>${evidenceUsed
                    .map((item) => `<li>${escapeHTML(item)}</li>`)
                    .join("")}</ul></article>`
                : ""
            }
          </div>`
        : ""
    }
  `;
}

function renderPodcast(podcast = {}, limitations = []) {
  const questions = Array.isArray(podcast.questions) ? podcast.questions : [];
  const limitationsMarkup = limitations.length
    ? `
      <article class="podcast-block">
        <strong>Current limits shown to the user</strong>
        <ul>
          ${limitations.map((item) => `<li>${escapeHTML(item)}</li>`).join("")}
        </ul>
      </article>
    `
    : "";

  $("#podcastOutput").innerHTML = `
    <article class="podcast-block">
      <strong>Host thesis</strong>
      <p>${escapeHTML(podcast.thesis || "Run a research pass to generate the host thesis.")}</p>
    </article>
    <article class="podcast-block">
      <strong>Question map</strong>
      <ul>
        ${
          questions.length
            ? questions.map((question) => `<li>${escapeHTML(question)}</li>`).join("")
            : "<li>No questions generated yet.</li>"
        }
      </ul>
    </article>
    <article class="podcast-block">
      <strong>Mock interview stance</strong>
      <p>${escapeHTML(podcast.rehearsal || "Waiting for source evidence.")}</p>
    </article>
    ${limitationsMarkup}
  `;
}

function renderShortFormPlan(plan = []) {
  const items = Array.isArray(plan) ? plan : [];
  $("#shortFormCount").textContent = `${items.length} clips`;
  $("#shortFormOutput").innerHTML = items.length
    ? items
        .map(
          (item) => `
            <article class="short-card">
              <div class="short-card-head">
                <strong>${escapeHTML(item.duration || "short")}</strong>
                ${item.url ? `<a href="${escapeHTML(safeUrl(item.url))}" target="_blank" rel="noreferrer">Source</a>` : ""}
              </div>
              <h3>${escapeHTML(item.hook || "Short-form hook")}</h3>
              <p>${escapeHTML(item.clipIdea || "")}</p>
              <small>${escapeHTML(item.editPattern || "")}</small>
              <div class="caption-box">${escapeHTML(item.caption || "")}</div>
              <small>${escapeHTML(item.proof || "")}</small>
            </article>
          `
        )
        .join("")
    : `<article class="short-card"><h3>No clip plan yet</h3><p>Run a live research pass first.</p></article>`;
}

function renderIdle() {
  const payload = getPayload();
  setText("#traceTitle", "Waiting for a research run");
  setText("#outputTitle", "No run yet");
  setText("#sourceNote", "Run the form to fetch public video metadata, competitor videos, live trend/news signals, and the brain status.");
  setText("#statRequested", String(payload.depth));
  setText("#statCompetitors", "0");
  setText("#statVideos", "0");
  setText("#statNews", "0");
  setText("#statBrain", "Waiting");
  setText("#videoCount", "0");
  setText("#newsCount", "0");
  setText("#competitorCount", "0");
  setText("#ideaCount", "0");
  setText("#shortFormCount", "0");
  setText("#brainStatus", "Kimi route not connected");
  renderTrace();
  renderAdapters();
  renderDecisionBrief();
  renderIntegrity();
  renderBrain();
  renderSignals($("#videoList"), [], "Source videos waiting");
  renderSignals($("#newsList"), [], "News source waiting");
  renderCompetitors({ competitors: [], competitorVideos: [] });
  renderIdeas([]);
  renderPodcast();
  renderShortFormPlan([]);
}

function renderResult(result) {
  const videos = result.videos || [];
  const news = result.news || [];
  const competitors = result.competitors || [];
  const competitorVideos = result.competitorVideos || [];
  const requestedDepth = result.requestedDepth || Number($("#depth").value);
  const modeLabel = result.mode === "live" ? "Live research map generated" : "No live research map generated";

  setText("#traceTitle", result.mode === "live" ? "Research trace completed" : "Trace completed with limitations");
  setText("#outputTitle", modeLabel);
  setText("#sourceNote", result.sourceNote || "Source trace returned.");
  setText("#statRequested", String(requestedDepth));
  setText("#statCompetitors", String(result.competitorVideoCount ?? competitorVideos.length ?? competitors.length));
  setText("#statVideos", String(videos.length));
  setText("#statNews", String(news.length));
  setText("#videoCount", `${videos.length}`);
  setText("#newsCount", `${news.length}`);

  renderTrace(result.trace);
  renderAdapters(result.adapters);
  renderDecisionBrief(result.decisionBrief || {});
  renderIntegrity(result.researchIntegrity || {});
  renderSignals($("#videoList"), videos, "Source videos returned no metadata");
  renderSignals($("#newsList"), news, "News RSS returned no relevant entries");
  renderCompetitors({ competitors, competitorVideos });
  renderBrain(result.brain || {});
  renderIdeas(result.ideas || []);
  renderPodcast(result.podcast, result.limitations || []);
  renderShortFormPlan(result.shortFormPlan || []);

  window.__trendAtlasDemo = { latestResult: result, payload: getPayload() };
}

async function fetchAnalysis(payload) {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Analysis API returned ${response.status}`);
  }

  return response.json();
}

async function runResearch(event) {
  event?.preventDefault();
  const payload = getPayload();
  const button = $("#runDemo");
  button.disabled = true;
  button.textContent = "Running audit...";
  setText("#traceTitle", "Research audit running");
  setText("#outputTitle", "Fetching real source evidence");
  setText("#sourceNote", "Resolving the creator, reading public feeds, enriching metadata, ranking competitors, searching news, and checking the brain gateway.");
  setText("#statBrain", "Checking");

  renderTrace([
    {
      status: "complete",
      title: "Read form input",
      detail: `Prepared ${platformLabel(payload.platform)} request for ${payload.market}.`,
      code: "app.js:getPayload",
    },
    {
      status: "running",
      title: "Resolve creator and source channel",
      detail: "The browser is sending the URL, niche, market, depth, and seed competitors to the Vercel function.",
      code: "app.js:fetchAnalysis",
    },
    {
      status: "running",
      title: "Fetch public YouTube metadata",
      detail: "The backend reads channel RSS and enriches public watch pages for titles, descriptions, durations, views, likes, keywords, and public caption tracks when exposed.",
      code: "api/analyze.js:fetchSourceVideos",
    },
    {
      status: "running",
      title: "Rank competitor videos",
      detail: "Seed channels are resolved, recent videos are enriched, and ranked by public performance plus niche fit.",
      code: "api/analyze.js:fetchCompetitorResearch",
    },
    {
      status: "running",
      title: "Search live trend/news signals",
      detail: "The backend queries Google News RSS for the niche and market so the brief has timing evidence.",
      code: "api/analyze.js:fetchNews",
    },
    {
      status: "running",
      title: "Run brain gateway or evidence engine",
      detail: "If a Kimi/OpenRouter/NVIDIA/Ollama-compatible key is configured, it calls the model. Otherwise it returns a labeled deterministic evidence read.",
      code: "api/analyze.js:buildBrainReport",
    },
  ]);

  renderAdapters([
    {
      name: "Brain gateway",
      status: "running",
      detail: "Checking Kimi/OpenRouter/NVIDIA/Ollama-compatible configuration before synthesis.",
    },
    {
      name: "YouTube metadata extractor",
      status: "running",
      detail: "Waiting for source and competitor video metadata.",
    },
    {
      name: "Transcript and claim extractor",
      status: "running",
      detail: "Checking public caption tracks and pulling transcript samples when available.",
    },
    {
      name: "Competitor ranking",
      status: "running",
      detail: "Ranking videos by public views, likes, and niche fit.",
    },
    {
      name: "Live trend search",
      status: "running",
      detail: "Searching recent news for the niche and market.",
    },
  ]);

  try {
    const result = await fetchAnalysis(payload);
    renderResult(result);
  } catch (error) {
    renderResult(buildFallbackResult(payload, error.message));
  } finally {
    button.disabled = false;
    button.textContent = "Run research audit";
  }
}

function bindDepth() {
  const depth = $("#depth");
  depth.addEventListener("input", () => {
    setText("#depthValue", depth.value);
    setText("#statRequested", depth.value);
  });
}

function init() {
  bindDepth();
  $("#researchForm").addEventListener("submit", runResearch);
  renderIdle();
}

init();
