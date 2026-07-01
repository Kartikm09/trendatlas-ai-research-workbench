const KNOWN_HANDLES = {
  mkbhd: { id: "UCBJycsmduvYEL83R_U4JriQ", label: "MKBHD", handle: "mkbhd" },
  marquesbrownlee: { id: "UCBJycsmduvYEL83R_U4JriQ", label: "MKBHD", handle: "mkbhd" },
  mrwhosetheboss: { id: "UCMiJRAwDNSNzuYeN2uWa0pA", label: "Mrwhosetheboss", handle: "mrwhosetheboss" },
  verge: { id: "UCddiUEpeqJcYeBxX1IVBKvQ", label: "The Verge", handle: "verge" },
  dave2d: { id: "UCVYamHliCI9rw1tHR1xbkfw", label: "Dave2D", handle: "dave2d" },
  linustechtips: { id: "UCXuqSBlHAE6Xw-yeJA0Tunw", label: "Linus Tech Tips", handle: "linustechtips" },
  ijustine: { id: "UCey_c7U86mJGz1VJWH5CYPA", label: "iJustine", handle: "ijustine" },
  jerryrigeverything: { id: "UCWFKCr40YwOZQx8FHU_ZqqQ", label: "JerryRigEverything", handle: "jerryrigeverything" },
  fireship: { id: "UCsBjURrPoezykLs9EqgamOA", label: "Fireship", handle: "fireship" },
};

const NICHE_COMPETITOR_SEEDS = {
  tech: ["@Mrwhosetheboss", "@verge", "@Dave2D", "@LinusTechTips", "@iJustine", "@JerryRigEverything"],
  ai: ["@verge", "@Fireship", "@LinusTechTips", "@mkbhd", "@Dave2D"],
  phone: ["@Mrwhosetheboss", "@mkbhd", "@Dave2D", "@iJustine", "@JerryRigEverything"],
  podcast: ["@verge", "@mkbhd", "@LinusTechTips"],
};

const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY || "";
const BRAIN_PROVIDER = process.env.BRAIN_PROVIDER || process.env.AI_PROVIDER || "";
const BRAIN_API_BASE = process.env.BRAIN_API_BASE || process.env.OPENAI_API_BASE || process.env.OPENAI_BASE_URL || "";
const BRAIN_API_KEY =
  process.env.BRAIN_API_KEY ||
  process.env.OPENAI_API_KEY ||
  process.env.OPENROUTER_API_KEY ||
  process.env.MOONSHOT_API_KEY ||
  process.env.ZENMUX_API_KEY ||
  process.env.NVIDIA_API_KEY ||
  "";
const BRAIN_MODEL = process.env.BRAIN_MODEL || process.env.OPENAI_MODEL || process.env.AI_MODEL || "";
const PUBLIC_FETCH_TIMEOUT_MS = 7_000;
const TRANSCRIPT_FETCH_TIMEOUT_MS = 5_500;
const BRAIN_TIMEOUT_MS = 45_000;
const MAX_SOURCE_VIDEOS = 8;
const MAX_COMPETITORS = 6;
const MAX_COMPETITOR_VIDEOS_PER_CHANNEL = 3;
const MAX_PUBLIC_WATCH_ENRICHMENTS = 18;

let YoutubeTranscriptPackage = null;
try {
  YoutubeTranscriptPackage = require("youtube-transcript");
} catch {
  YoutubeTranscriptPackage = null;
}

function json(res, status, data) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-methods", "GET, POST, OPTIONS");
  res.setHeader("access-control-allow-headers", "content-type");
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function step(status, title, detail, code) {
  return { status, title, detail, code };
}

function addTrace(trace, status, title, detail, code) {
  if (trace) trace.push(step(status, title, detail, code));
}

function decodeXml(value = "") {
  return String(value)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function decodeMetadataText(value = "") {
  return decodeXml(String(value).replace(/\\u0026/g, "&").replace(/\\"/g, '"'));
}

function stripTags(value = "") {
  return decodeXml(String(value).replace(/<[^>]+>/g, " ").replace(/\s+/g, " "));
}

function matchFirst(value, regex) {
  const match = String(value || "").match(regex);
  return match ? match[1] : "";
}

function clampNumber(value, min, max, fallback) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

function parseInteger(value) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(String(value).replace(/[^0-9]/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

function formatCompactNumber(value) {
  if (value === null || value === undefined || value === "") return "not public";
  const number = Number(value);
  if (!Number.isFinite(number)) return "not public";
  return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(number);
}

function durationLabel(seconds) {
  const value = Number(seconds);
  if (!Number.isFinite(value) || value <= 0) return "";
  const minutes = Math.floor(value / 60);
  const remaining = Math.floor(value % 60);
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  }
  return `${minutes}:${String(remaining).padStart(2, "0")}`;
}

function parseIsoDuration(value = "") {
  const match = String(value).match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return null;
  return Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0);
}

function normalizeHandle(input = "") {
  const direct = String(input).match(/@([A-Za-z0-9._-]+)/);
  if (direct) return direct[1].toLowerCase();

  try {
    const url = new URL(input);
    const handle = url.pathname.match(/@([A-Za-z0-9._-]+)/);
    if (handle) return handle[1].toLowerCase();
    const channel = url.pathname.match(/\/channel\/(UC[A-Za-z0-9_-]{20,})/);
    if (channel) return channel[1];
  } catch {
    return String(input).replace(/^@/, "").toLowerCase();
  }

  return "";
}

function extractDirectChannelId(input = "") {
  const direct = String(input).match(/(UC[A-Za-z0-9_-]{20,})/);
  return direct ? direct[1] : "";
}

function extractVideoId(input = "") {
  const value = String(input || "");
  const direct = value.match(/(?:v=|\/shorts\/|youtu\.be\/|\/embed\/)([A-Za-z0-9_-]{11})/);
  if (direct) return direct[1];
  const loose = value.match(/\b([A-Za-z0-9_-]{11})\b/);
  return loose ? loose[1] : "";
}

function knownChannelById(id = "") {
  return Object.values(KNOWN_HANDLES).find((channel) => channel.id === id) || null;
}

function cleanYouTubeChannelLabel(label = "", id = "") {
  const cleaned = String(label || "")
    .replace(/\s*-\s*YouTube\s*$/i, "")
    .trim();
  if (cleaned && cleaned !== "YouTube") return cleaned;
  return knownChannelById(id)?.label || id;
}

function labelFromInput(input = "") {
  try {
    const url = new URL(input);
    const handle = url.pathname.match(/@([A-Za-z0-9._-]+)/);
    if (handle) return handle[1];
    return url.hostname.replace(/^www\./, "");
  } catch {
    return String(input || "Creator link").replace(/^@/, "") || "Creator link";
  }
}

async function fetchText(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || PUBLIC_FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      headers: {
        "accept-language": "en-US,en;q=0.9",
        "user-agent":
          "Mozilla/5.0 TrendAtlasPrototype/1.0 (+https://trendatlas-ai-prototype.vercel.app)",
        ...(options.headers || {}),
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      const error = new Error(`HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return response.text();
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchJson(url, options = {}) {
  const text = await fetchText(url, options);
  return JSON.parse(text);
}

async function fetchPublicVoteMetrics(videoId) {
  if (!videoId) return {};
  try {
    const data = await fetchJson(`https://returnyoutubedislikeapi.com/votes?videoId=${encodeURIComponent(videoId)}`, {
      timeoutMs: 4_500,
    });
    const viewCount = parseInteger(data.viewCount);
    const likeCount = parseInteger(data.likes);
    return {
      viewCount: viewCount && viewCount > 0 ? viewCount : null,
      likeCount: likeCount && likeCount > 0 ? likeCount : null,
      dislikeCount: parseInteger(data.dislikes),
      rating: Number.isFinite(Number(data.rating)) ? Number(data.rating) : null,
      metricFallbackMode: "return-youtube-dislike-public-api",
    };
  } catch {
    return {};
  }
}

function normalizeTranscriptText(value = "") {
  return decodeXml(String(value).replace(/\s+/g, " ")).trim();
}

function captionTrackLabel(track = {}) {
  const name =
    track.name?.simpleText ||
    (Array.isArray(track.name?.runs) ? track.name.runs.map((run) => run.text).join(" ") : "") ||
    track.languageCode ||
    "caption track";
  return decodeMetadataText(name);
}

function captionTrackStatus(track = {}) {
  return track.kind === "asr" ? "auto-captions" : "public-captions";
}

function transcriptTextFromJson3(data) {
  const segments = [];
  for (const event of data?.events || []) {
    for (const segment of event?.segs || []) {
      const text = segment?.utf8 || "";
      if (text && text !== "\n") segments.push(text);
    }
  }
  return normalizeTranscriptText(segments.join(" "));
}

function transcriptTextFromXml(xml = "") {
  const segments = [...String(xml).matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map((match) =>
    normalizeTranscriptText(match[1].replace(/<[^>]+>/g, " "))
  );
  return normalizeTranscriptText(segments.join(" "));
}

function transcriptSnippet(text = "", limit = 760) {
  const clean = normalizeTranscriptText(text);
  if (!clean) return "";
  const sentences = clean.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
  const snippet = (sentences.length ? sentences.slice(0, 3).join(" ") : clean).trim();
  return snippet.length > limit ? `${snippet.slice(0, limit - 1).trim()}...` : snippet;
}

function transcriptJsonUrl(baseUrl = "") {
  try {
    const url = new URL(baseUrl);
    url.searchParams.set("fmt", "json3");
    return url.toString();
  } catch {
    const separator = String(baseUrl).includes("?") ? "&" : "?";
    return `${baseUrl}${separator}fmt=json3`;
  }
}

function selectCaptionTrack(player) {
  const tracks = player?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
  if (!tracks.length) return null;
  return (
    tracks.find((track) => /^en/i.test(track.languageCode || "") && track.kind !== "asr" && track.baseUrl) ||
    tracks.find((track) => /^en/i.test(track.languageCode || "") && track.baseUrl) ||
    tracks.find((track) => track.baseUrl) ||
    null
  );
}

async function fetchTranscriptWithPackage(videoId) {
  if (!YoutubeTranscriptPackage || !videoId) return null;
  const classFetcher = YoutubeTranscriptPackage.YoutubeTranscript?.fetchTranscript;
  const functionFetcher = YoutubeTranscriptPackage.fetchTranscript;
  if (typeof classFetcher !== "function" && typeof functionFetcher !== "function") return null;

  try {
    const rows =
      typeof classFetcher === "function"
        ? await YoutubeTranscriptPackage.YoutubeTranscript.fetchTranscript(videoId, { lang: "en" })
        : await functionFetcher(videoId, { lang: "en" });
    const text = normalizeTranscriptText((rows || []).map((row) => row.text || "").join(" "));
    if (!text) return { status: "caption-fetch-failed", source: "youtube-transcript package", text: "", sample: "" };
    return {
      status: "public-captions",
      source: "youtube-transcript package",
      text,
      sample: transcriptSnippet(text),
    };
  } catch (error) {
    const status = /too many|429|rate/i.test(error.message || "") ? "caption-rate-limited" : "caption-fetch-failed";
    return { status, source: "youtube-transcript package", text: "", sample: "" };
  }
}

async function fetchTranscriptForPlayer(player, videoId) {
  const track = selectCaptionTrack(player);
  if (!track?.baseUrl) {
    const packageResult = await fetchTranscriptWithPackage(videoId);
    return packageResult || { status: "not-public", source: "", text: "", sample: "" };
  }

  const source = captionTrackLabel(track);
  const status = captionTrackStatus(track);

  try {
    const data = await fetchJson(transcriptJsonUrl(track.baseUrl), {
      timeoutMs: TRANSCRIPT_FETCH_TIMEOUT_MS,
    });
    const text = transcriptTextFromJson3(data);
    if (text) return { status, source, text, sample: transcriptSnippet(text) };
  } catch {
    // Fall back to YouTube timedtext XML below.
  }

  try {
    const xml = await fetchText(track.baseUrl, { timeoutMs: TRANSCRIPT_FETCH_TIMEOUT_MS });
    const text = transcriptTextFromXml(xml);
    if (text) return { status, source, text, sample: transcriptSnippet(text) };
  } catch {
    // The caller only needs an honest status, not a thrown transcript error.
  }

  const packageResult = await fetchTranscriptWithPackage(videoId);
  return packageResult || { status: "caption-fetch-failed", source, text: "", sample: "" };
}

function extractJsonObjectAfter(html, marker) {
  const startMarker = html.indexOf(marker);
  if (startMarker < 0) return null;
  const firstBrace = html.indexOf("{", startMarker);
  if (firstBrace < 0) return null;

  let depth = 0;
  let inString = false;
  let escape = false;

  for (let index = firstBrace; index < html.length; index += 1) {
    const char = html[index];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (char === "\\") {
        escape = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }

    if (char === '"') {
      inString = true;
    } else if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        return JSON.parse(html.slice(firstBrace, index + 1));
      }
    }
  }

  return null;
}

async function resolveYouTubeChannel(input = "", trace, options = {}) {
  const directId = extractDirectChannelId(input);
  if (directId) {
    addTrace(
      trace,
      "complete",
      options.label || "Resolved YouTube channel ID directly",
      `Found channel ID ${directId} in the supplied URL/text.`,
      "resolveYouTubeChannel:extractDirectChannelId"
    );
    return { id: directId, label: directId, mode: "direct-channel-id", url: `https://www.youtube.com/channel/${directId}` };
  }

  const handle = normalizeHandle(input);
  if (handle && KNOWN_HANDLES[handle]) {
    const known = KNOWN_HANDLES[handle];
    addTrace(
      trace,
      "complete",
      options.label || "Resolved known YouTube handle",
      `Mapped @${handle} to channel ID ${known.id}.`,
      "resolveYouTubeChannel:KNOWN_HANDLES"
    );
    return { ...known, mode: "known-handle", url: `https://www.youtube.com/@${known.handle || handle}` };
  }

  const urlToFetch =
    /^https?:\/\//i.test(String(input)) ? String(input) : handle ? `https://www.youtube.com/@${handle}` : "";

  if (!urlToFetch) {
    addTrace(
      trace,
      "error",
      options.label || "Could not resolve YouTube channel",
      "The input was not a URL, handle, known map entry, or direct channel ID.",
      "resolveYouTubeChannel"
    );
    return null;
  }

  try {
    const html = await fetchText(urlToFetch);
    const id =
      matchFirst(html, /"channelId":"(UC[A-Za-z0-9_-]{20,})"/) ||
      matchFirst(html, /"externalId":"(UC[A-Za-z0-9_-]{20,})"/) ||
      matchFirst(html, /<meta itemprop="channelId" content="(UC[A-Za-z0-9_-]{20,})"/) ||
      matchFirst(html, /\/channel\/(UC[A-Za-z0-9_-]{20,})/);
    const label =
      decodeMetadataText(matchFirst(html, /"ownerChannelName":"([^"]+)"/)) ||
      decodeMetadataText(matchFirst(html, /"author":"([^"]+)"/)) ||
      decodeXml(matchFirst(html, /<meta itemprop="name" content="([^"]+)"/)) ||
      decodeXml(matchFirst(html, /<meta property="og:title" content="([^"]+)"/)) ||
      decodeXml(matchFirst(html, /<title>([^<]+)<\/title>/)).replace(" - YouTube", "");
    const cleanLabel = cleanYouTubeChannelLabel(label, id);
    const handleMatch = matchFirst(html, /"canonicalBaseUrl":"\/@([^"]+)"/) || handle;

    if (!id) {
      addTrace(
        trace,
        "error",
        options.label || "Channel ID not found in public page",
        `Loaded ${urlToFetch}, but the expected channel ID pattern was not found.`,
        "resolveYouTubeChannel:regex-channelId"
      );
      return null;
    }

    addTrace(
      trace,
      "complete",
      options.label || "Resolved channel from public page",
      `Found ${cleanLabel || id} with channel ID ${id}.`,
      "resolveYouTubeChannel:regex-channelId"
    );
    return {
      id,
      label: cleanLabel || id,
      handle: handleMatch,
      mode: "page-resolved",
      url: handleMatch ? `https://www.youtube.com/@${handleMatch}` : `https://www.youtube.com/channel/${id}`,
    };
  } catch (error) {
    addTrace(
      trace,
      "error",
      options.label || "YouTube page lookup failed",
      `${urlToFetch} could not be fetched: ${error.message || "request failed"}.`,
      "resolveYouTubeChannel:fetch-page"
    );
    return null;
  }
}

function parseYouTubeEntries(xml, channel) {
  return [...String(xml).matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 15).map((entry) => {
    const chunk = entry[1];
    const id = stripTags(matchFirst(chunk, /<yt:videoId>([\s\S]*?)<\/yt:videoId>/)) || extractVideoId(chunk);
    return {
      id,
      title: stripTags(matchFirst(chunk, /<title>([\s\S]*?)<\/title>/)),
      url: matchFirst(chunk, /<link rel="alternate" href="([^"]+)"/) || `https://www.youtube.com/watch?v=${id}`,
      published: matchFirst(chunk, /<published>([^<]+)<\/published>/).slice(0, 10),
      source: channel?.label || "YouTube RSS",
      channelTitle: channel?.label || "",
      channelId: channel?.id || "",
      sourceMode: "rss",
    };
  });
}

async function fetchChannelRss(channel, trace, label = "Fetched YouTube RSS feed") {
  if (!channel?.id) {
    addTrace(
      trace,
      "error",
      "Skipped YouTube RSS",
      "No channel ID was available, so the public RSS feed could not be requested.",
      "fetchChannelRss"
    );
    return { items: [], url: "", mode: "skipped" };
  }

  const url = `https://www.youtube.com/feeds/videos.xml?channel_id=${channel.id}`;

  try {
    const xml = await fetchText(url);
    const items = parseYouTubeEntries(xml, channel);
    addTrace(
      trace,
      items.length ? "complete" : "error",
      label,
      `${items.length} recent videos returned from ${channel.label || channel.id}.`,
      "fetchChannelRss:parseYouTubeEntries"
    );
    return { items, url, mode: items.length ? "live" : "empty" };
  } catch (error) {
    addTrace(
      trace,
      "error",
      "YouTube RSS request failed",
      `${channel.label || channel.id} RSS failed: ${error.message || "request failed"}.`,
      "fetchChannelRss:fetch-rss"
    );
    return { items: [], url, mode: "error" };
  }
}

async function fetchWatchMetadata(video) {
  const id = video.id || extractVideoId(video.url);
  if (!id) return { ...video, metadataMode: "missing-video-id" };

  const url = `https://www.youtube.com/watch?v=${id}`;
  try {
    const html = await fetchText(url);
    const player =
      extractJsonObjectAfter(html, "ytInitialPlayerResponse") ||
      extractJsonObjectAfter(html, "var ytInitialPlayerResponse");
    const details = player?.videoDetails || {};
    const micro = player?.microformat?.playerMicroformatRenderer || {};
    const title = decodeMetadataText(details.title || micro.title?.simpleText || video.title);
    const description = decodeMetadataText(
      details.shortDescription || micro.description?.simpleText || micro.description || ""
    );
    const keywords = Array.isArray(details.keywords) ? details.keywords.map(decodeMetadataText).slice(0, 18) : [];
    const thumbnails = details.thumbnail?.thumbnails || micro.thumbnail?.thumbnails || [];
    const thumbnail = thumbnails.length ? thumbnails[thumbnails.length - 1].url : "";
    const watchPageViewCount = parseInteger(micro.viewCount || details.viewCount);
    const watchPageLikeCount = parseInteger(micro.likeCount || matchFirst(html, /"likeCount":"?([0-9]+)"?/));
    const fallbackMetrics =
      watchPageViewCount && watchPageLikeCount ? {} : await fetchPublicVoteMetrics(id);
    const viewCount = watchPageViewCount || fallbackMetrics.viewCount || null;
    const likeCount = watchPageLikeCount || fallbackMetrics.likeCount || null;
    const durationSeconds = parseInteger(micro.lengthSeconds || details.lengthSeconds);
    const channelTitle = decodeMetadataText(
      micro.ownerChannelName || details.author || video.channelTitle || video.source || ""
    );
    const channelId = micro.externalChannelId || video.channelId || "";
    const transcript = await fetchTranscriptForPlayer(player, id);
    const unavailableMetrics = ["watch time", "comment count"];
    if (!transcript.sample) unavailableMetrics.push("public transcript");

    return {
      ...video,
      id,
      url,
      title: title || video.title,
      source: channelTitle || video.source,
      channelTitle: channelTitle || video.channelTitle || video.source,
      channelId,
      published: String(micro.publishDate || micro.uploadDate || video.published || "").slice(0, 10),
      descriptionSample: description.slice(0, 260),
      keywords,
      category: micro.category || "",
      thumbnail,
      transcriptStatus: transcript.status,
      transcriptSource: transcript.source,
      transcriptSample: transcript.sample,
      claimSample: transcript.sample,
      viewCount,
      likeCount,
      dislikeCount: fallbackMetrics.dislikeCount ?? null,
      rating: fallbackMetrics.rating ?? null,
      commentCount: null,
      watchTime: null,
      durationSeconds,
      durationLabel: durationLabel(durationSeconds),
      metadataMode: fallbackMetrics.metricFallbackMode
        ? "public-watch-page+metric-fallback"
        : "public-watch-page",
      metricFallbackMode: fallbackMetrics.metricFallbackMode || "",
      unavailableMetrics,
    };
  } catch (error) {
    return {
      ...video,
      id,
      url,
      metadataMode: "watch-page-error",
      metadataError: error.message || "Watch page metadata failed",
      viewCount: null,
      likeCount: null,
      commentCount: null,
      watchTime: null,
      transcriptStatus: "not-checked",
      transcriptSource: "",
      transcriptSample: "",
      claimSample: "",
      unavailableMetrics: ["views", "likes", "watch time", "comment count", "public transcript"],
    };
  }
}

async function runLimited(items, limit, mapper) {
  const results = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await mapper(items[index], index);
    }
  });
  await Promise.all(workers);
  return results;
}

async function enrichPublicWatchPages(videos, trace, label) {
  const capped = videos.slice(0, MAX_PUBLIC_WATCH_ENRICHMENTS);
  const enriched = await runLimited(capped, 4, fetchWatchMetadata);
  const successCount = enriched.filter((video) => String(video.metadataMode || "").startsWith("public-watch-page")).length;
  const transcriptCount = enriched.filter((video) => video.transcriptSample).length;
  addTrace(
    trace,
    successCount ? "complete" : "error",
    label,
    `Fetched ${successCount}/${capped.length} public watch pages for views, likes, duration, keywords, descriptions, and ${transcriptCount} public caption/transcript samples.`,
    "fetchWatchMetadata:ytInitialPlayerResponse"
  );
  return enriched;
}

function nicheTokens(niche = "") {
  const stop = new Set(["and", "the", "for", "with", "from", "this", "that", "into", "video", "videos"]);
  return String(niche)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1 && !stop.has(token))
    .map((token) => (token.length > 3 && token.endsWith("s") ? token.slice(0, -1) : token));
}

function textMatchesToken(text, token) {
  if (!token) return false;
  if (text.includes(token)) return true;
  if (token === "ai") return /\b(ai|artificial intelligence|llm|model|siri|wwdc)\b/i.test(text);
  if (token === "phone") return /\b(phone|iphone|android|pixel|galaxy|smartphone)\b/i.test(text);
  if (token === "tech") return /\b(tech|technology|gadget|device|hardware)\b/i.test(text);
  if (token === "apple") return /\b(apple|iphone|ipad|macbook|mac|ios|siri|wwdc)\b/i.test(text);
  if (token === "intelligence") return /\b(intelligence|siri|assistant|ai|wwdc)\b/i.test(text);
  return false;
}

function scoreTopic(video, niche) {
  const tokens = nicheTokens(niche);
  if (!tokens.length) return 0;
  const title = String(video.title || "").toLowerCase();
  const description = String(video.descriptionSample || "").toLowerCase();
  const transcript = String(video.transcriptSample || video.claimSample || "").toLowerCase();
  const keywords = `${(video.keywords || []).join(" ")} ${video.category || ""}`.toLowerCase();
  const allText = `${title} ${keywords} ${description} ${transcript}`;
  let score = 0;
  for (const token of tokens) {
    if (textMatchesToken(title, token)) score += 6;
    if (textMatchesToken(keywords, token)) score += 4;
    if (textMatchesToken(description, token)) score += 2;
    if (textMatchesToken(transcript, token)) score += 2;
  }

  const nicheText = String(niche).toLowerCase();
  let boost = 0;
  if (/(apple|intelligence|ai)/.test(nicheText) && /\b(wwdc|siri|apple intelligence|ios)\b/.test(allText)) {
    boost += 35;
  }
  if (/(phone|apple|consumer|tech)/.test(nicheText) && /\b(apple|iphone|android|pixel|galaxy|smartphone|macbook)\b/.test(allText)) {
    boost += 24;
  }
  if (/(ai|phone|apple|consumer tech)/.test(nicheText) && /\b(hamilton|f1|nba|tire strategy|broadcast)\b/.test(allText)) {
    boost -= 24;
  }

  return Math.max(0, Math.min(100, Math.round((score / (tokens.length * 12)) * 100) + boost));
}

function scorePerformance(video) {
  const views = Number(video.viewCount || 0);
  const likes = Number(video.likeCount || 0);
  const viewScore = views ? Math.min(55, Math.log10(views + 1) * 8) : 0;
  const likeScore = likes ? Math.min(18, Math.log10(likes + 1) * 3.5) : 0;
  const ageDays = video.published ? Math.max(1, (Date.now() - new Date(video.published).getTime()) / 86_400_000) : 365;
  const velocity = views ? Math.min(17, Math.log10(views / ageDays + 1) * 3.4) : 0;
  return Math.round(Math.min(100, viewScore + likeScore + velocity));
}

function rankVideos(videos, niche, mode = "source") {
  return videos
    .map((video) => {
      const topicScore = scoreTopic(video, niche);
      const performanceScore = scorePerformance(video);
      const rankScore = Math.round(performanceScore * 0.45 + topicScore * 0.55);
      return {
        ...video,
        topicScore,
        performanceScore,
        rankScore,
        researchMode: mode,
        metricSummary: [
          video.viewCount !== null && video.viewCount !== undefined ? `${formatCompactNumber(video.viewCount)} views` : "views unavailable",
          video.likeCount !== null && video.likeCount !== undefined ? `${formatCompactNumber(video.likeCount)} likes` : "likes unavailable",
          video.commentCount !== null && video.commentCount !== undefined
            ? `${formatCompactNumber(video.commentCount)} comments`
            : "comments not public",
          video.watchTime ? `${video.watchTime} watch time` : "watch time not public",
          video.transcriptSample ? `${video.transcriptStatus || "caption"} pulled` : "public transcript not available",
        ],
      };
    })
    .sort((a, b) => b.rankScore - a.rankScore || (b.viewCount || 0) - (a.viewCount || 0));
}

async function fetchYouTubeApiVideoDetails(ids, trace) {
  if (!YOUTUBE_API_KEY || !ids.length) return null;
  const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&id=${encodeURIComponent(
    ids.join(",")
  )}&key=${encodeURIComponent(YOUTUBE_API_KEY)}`;

  try {
    const data = await fetchJson(url);
    addTrace(
      trace,
      "complete",
      "Fetched YouTube Data API video statistics",
      `YouTube Data API returned statistics for ${data.items?.length || 0} videos.`,
      "youtubeDataApi:videos.list"
    );
    return new Map(
      (data.items || []).map((item) => [
        item.id,
        {
          id: item.id,
          title: item.snippet?.title || "",
          url: `https://www.youtube.com/watch?v=${item.id}`,
          channelTitle: item.snippet?.channelTitle || "",
          channelId: item.snippet?.channelId || "",
          source: item.snippet?.channelTitle || "",
          published: String(item.snippet?.publishedAt || "").slice(0, 10),
          descriptionSample: (item.snippet?.description || "").slice(0, 260),
          thumbnail: item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.medium?.url || "",
          transcriptStatus: "not-checked",
          transcriptSource: "",
          transcriptSample: "",
          claimSample: "",
          viewCount: parseInteger(item.statistics?.viewCount),
          likeCount: parseInteger(item.statistics?.likeCount),
          commentCount: parseInteger(item.statistics?.commentCount),
          watchTime: null,
          durationSeconds: parseIsoDuration(item.contentDetails?.duration),
          durationLabel: durationLabel(parseIsoDuration(item.contentDetails?.duration)),
          metadataMode: "youtube-data-api",
          unavailableMetrics: ["watch time", "public transcript"],
        },
      ])
    );
  } catch (error) {
    addTrace(
      trace,
      "error",
      "YouTube Data API statistics failed",
      error.message || "videos.list request failed.",
      "youtubeDataApi:videos.list"
    );
    return null;
  }
}

async function fetchYouTubeApiSearch(channel, niche, trace) {
  if (!YOUTUBE_API_KEY || !channel?.id) return null;
  const query = String(niche || "").slice(0, 120);
  const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=8&order=viewCount&channelId=${encodeURIComponent(
    channel.id
  )}&q=${encodeURIComponent(query)}&key=${encodeURIComponent(YOUTUBE_API_KEY)}`;

  try {
    const data = await fetchJson(url);
    const ids = (data.items || []).map((item) => item.id?.videoId).filter(Boolean);
    const details = await fetchYouTubeApiVideoDetails(ids, trace);
    if (!details) return null;
    addTrace(
      trace,
      ids.length ? "complete" : "prototype",
      "Searched competitor channel by niche and view count",
      `${channel.label} search returned ${ids.length} videos for "${query}" ordered by view count.`,
      "youtubeDataApi:search.list"
    );
    return ids.map((id) => details.get(id)).filter(Boolean);
  } catch (error) {
    addTrace(
      trace,
      "error",
      "YouTube Data API search failed",
      `${channel.label} search failed: ${error.message || "search.list request failed"}.`,
      "youtubeDataApi:search.list"
    );
    return null;
  }
}

async function fetchSourceVideos(channel, niche, trace, depth) {
  if (!channel?.id) return { items: [], mode: "skipped", url: "" };
  const rss = await fetchChannelRss(channel, trace, "Fetched source channel RSS");
  const sourceLimit = clampNumber(Math.round(depth / 14), 4, MAX_SOURCE_VIDEOS, 6);
  const candidates = rss.items.slice(0, sourceLimit);
  const apiDetails = await fetchYouTubeApiVideoDetails(
    candidates.map((video) => video.id).filter(Boolean),
    trace
  );
  const enriched = apiDetails
    ? candidates.map((video) => ({ ...video, ...apiDetails.get(video.id) })).filter((video) => video.title)
    : await enrichPublicWatchPages(candidates, trace, "Enriched source videos from public watch pages");
  return {
    items: rankVideos(enriched, niche, "source"),
    mode: enriched.length ? "live" : rss.mode,
    url: rss.url,
  };
}

function parseCompetitorSeeds(input = [], niche = "") {
  const supplied = input.map((item) => String(item).trim()).filter(Boolean);
  if (supplied.length) return supplied;
  const lowered = String(niche).toLowerCase();
  if (/(phone|iphone|android|gadget|consumer tech|apple|samsung)/.test(lowered)) return NICHE_COMPETITOR_SEEDS.phone;
  if (/(ai|model|developer|startup|software)/.test(lowered)) return NICHE_COMPETITOR_SEEDS.ai;
  if (/(podcast|interview|founder|business)/.test(lowered)) return NICHE_COMPETITOR_SEEDS.podcast;
  return NICHE_COMPETITOR_SEEDS.tech;
}

function channelSummary(channel, videos, status = "live") {
  const ranked = [...videos].sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0));
  const views = videos.map((video) => video.viewCount).filter((value) => Number.isFinite(Number(value)));
  const avgViews = views.length ? Math.round(views.reduce((sum, value) => sum + Number(value), 0) / views.length) : null;
  const avgTopic =
    videos.length > 0 ? Math.round(videos.reduce((sum, video) => sum + Number(video.topicScore || 0), 0) / videos.length) : 0;
  return {
    name: channel?.label || channel?.seed || "Unknown competitor",
    channelId: channel?.id || "",
    url: channel?.url || "",
    status,
    matchedVideos: videos.length,
    avgViews,
    avgTopic,
    topTitle: ranked[0]?.title || "",
    topUrl: ranked[0]?.url || "",
    topViews: ranked[0]?.viewCount ?? null,
    topLikes: ranked[0]?.likeCount ?? null,
  };
}

async function fetchCompetitorResearch(payload, niche, trace, depth) {
  const seedInputs = parseCompetitorSeeds(payload.competitors, niche).slice(0, MAX_COMPETITORS);
  const resolved = await Promise.all(
    seedInputs.map(async (seed) => {
      const channel = await resolveYouTubeChannel(seed, null, { label: "Resolved competitor channel" });
      return channel ? { ...channel, seed } : { seed, label: seed.replace(/^@/, ""), status: "unresolved" };
    })
  );
  const channels = resolved.filter((channel) => channel.id);
  const unresolved = resolved.filter((channel) => !channel.id);
  addTrace(
    trace,
    channels.length ? "complete" : "error",
    "Resolved competitor seed channels",
    `Resolved ${channels.length}/${seedInputs.length} supplied or niche-derived competitor channels.`,
    "fetchCompetitorResearch:resolveYouTubeChannel"
  );

  const allVideos = [];
  const summaries = [];
  const perChannel = clampNumber(Math.round(depth / 34), 2, MAX_COMPETITOR_VIDEOS_PER_CHANNEL, 2);

  for (const channel of channels) {
    let enriched = await fetchYouTubeApiSearch(channel, niche, trace);
    let sourceMode = "youtube-data-api-search";

    if (!enriched || !enriched.length) {
      const rss = await fetchChannelRss(channel, null);
      enriched = await enrichPublicWatchPages(rss.items.slice(0, perChannel), null, "Enriched competitor watch pages");
      sourceMode = "rss-plus-public-watch-page";
    }

    const ranked = rankVideos(
      enriched
        .filter(Boolean)
        .map((video) => ({
          ...video,
          competitorName: channel.label,
          competitorSeed: channel.seed,
          sourceMode,
        })),
      niche,
      "competitor"
    ).slice(0, perChannel);

    allVideos.push(...ranked);
    summaries.push(channelSummary(channel, ranked));
  }

  for (const item of unresolved) {
    summaries.push(channelSummary(item, [], "unresolved"));
  }

  const rankedCompetitorVideos = rankVideos(allVideos, niche, "competitor").slice(0, 18);
  const publicCount = rankedCompetitorVideos.filter((video) => video.metadataMode === "public-watch-page").length;
  const apiCount = rankedCompetitorVideos.filter((video) => video.metadataMode === "youtube-data-api").length;

  addTrace(
    trace,
    rankedCompetitorVideos.length ? "complete" : "error",
    "Ranked competitor videos by performance and niche fit",
    `Returned ${rankedCompetitorVideos.length} competitor videos. API-stat rows: ${apiCount}. Public-watch-page rows: ${publicCount}.`,
    "fetchCompetitorResearch:rankVideos"
  );

  return {
    seeds: seedInputs,
    summaries,
    videos: rankedCompetitorVideos,
    actualCompetitorCount: channels.length,
    unresolvedCount: unresolved.length,
    mode: YOUTUBE_API_KEY ? "api-search" : "rss-plus-public-watch-page",
  };
}

function marketNewsParams(market = "United States") {
  const map = {
    "United States": { hl: "en-US", gl: "US", ceid: "US:en" },
    India: { hl: "en-IN", gl: "IN", ceid: "IN:en" },
    Germany: { hl: "en-DE", gl: "DE", ceid: "DE:en" },
    Global: { hl: "en-US", gl: "US", ceid: "US:en" },
  };
  return map[market] || map["United States"];
}

function buildNewsQuery(niche, market) {
  const cleanNiche = String(niche || "AI creator").replace(/[,&]/g, " ");
  return `${cleanNiche} ${market || ""} technology creator trend OR launch OR backlash when:30d`;
}

function parseNews(xml) {
  return [...String(xml).matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 12).map((item) => {
    const chunk = item[1];
    return {
      title: stripTags(matchFirst(chunk, /<title>([\s\S]*?)<\/title>/)),
      url: decodeXml(matchFirst(chunk, /<link>([\s\S]*?)<\/link>/)),
      published: stripTags(matchFirst(chunk, /<pubDate>([\s\S]*?)<\/pubDate>/)),
      source: "Google News RSS",
    };
  });
}

function rankNews(items, niche) {
  const tokens = nicheTokens(niche);
  return items
    .map((item) => {
      const title = item.title.toLowerCase();
      const relevance = tokens.reduce((total, token) => total + (title.includes(token) ? 1 : 0), 0);
      const topicBoost = /(ai|phone|apple|android|youtube|instagram|creator|podcast|tech|gadget|model|startup|launch|backlash)/i.test(
        item.title
      )
        ? 2
        : 0;
      return { ...item, relevance: relevance + topicBoost };
    })
    .filter((item) => item.relevance > 0)
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, 8);
}

async function fetchNews(niche, market, trace) {
  const query = buildNewsQuery(niche, market);
  const params = marketNewsParams(market);
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=${params.hl}&gl=${params.gl}&ceid=${encodeURIComponent(params.ceid)}`;

  try {
    const xml = await fetchText(url);
    const ranked = rankNews(parseNews(xml), niche);
    addTrace(
      trace,
      ranked.length ? "complete" : "prototype",
      "Fetched live trend/news RSS",
      `${ranked.length} news signals matched query "${query}".`,
      "fetchNews:GoogleNewsRSS"
    );
    return { items: ranked, url, query, mode: ranked.length ? "live" : "empty" };
  } catch (error) {
    addTrace(
      trace,
      "error",
      "Google News RSS request failed",
      error.message || "The public RSS feed could not be fetched.",
      "fetchNews:GoogleNewsRSS"
    );
    return { items: [], url, query, mode: "error" };
  }
}

function repeatedTitlePatterns(videos) {
  const phrases = new Map();
  const stop = new Set(["the", "and", "for", "with", "this", "that", "you", "are", "not", "but", "from", "have", "has"]);
  for (const video of videos) {
    const words = String(video.title || "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length > 3 && !stop.has(word));
    for (const word of words) phrases.set(word, (phrases.get(word) || 0) + 1);
  }
  return [...phrases.entries()]
    .filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([word, count]) => `${word} (${count})`);
}

function buildEvidenceBrief(payload, sourceVideos, competitorVideos, news) {
  const niche = payload.niche || "creator research";
  const topSource = sourceVideos[0];
  const topCompetitor = competitorVideos[0];
  const topNews = news[0];
  const patterns = repeatedTitlePatterns([...sourceVideos, ...competitorVideos]);
  const totalCompetitorViews = competitorVideos.reduce((sum, video) => sum + Number(video.viewCount || 0), 0);
  const highestVelocity = [...competitorVideos].sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0))[0];
  const transcriptSignal = [...competitorVideos, ...sourceVideos].find((video) => video.claimSample || video.transcriptSample);
  const transcriptLine = transcriptSignal
    ? ` Transcript signal from ${transcriptSignal.channelTitle || transcriptSignal.source}: "${transcriptSnippet(
        transcriptSignal.claimSample || transcriptSignal.transcriptSample,
        260
      )}"`
    : " No public transcript sample was exposed for the top pulled videos.";

  const ideas = [
    {
      score: Math.max(60, topCompetitor?.rankScore || topSource?.rankScore || 0),
      title: topCompetitor
        ? `Respond to the competitor proof: ${topCompetitor.title}`
        : `Map the proof gap in ${niche}`,
      why: topCompetitor
        ? `${topCompetitor.channelTitle || topCompetitor.source} has a visible performance signal: ${formatCompactNumber(
            topCompetitor.viewCount
          )} views and ${formatCompactNumber(
            topCompetitor.likeCount
          )} likes. The angle should beat or invert that promise, not merely repeat the topic.${transcriptLine}`
        : "No competitor video metadata was available, so the tool should not invent a competitor angle.",
      format: "evidence-backed YouTube brief",
      hook: topCompetitor
        ? `Everyone saw the headline. Here is the part their video did not test.`
        : "The first job is to get real competitor data.",
      evidence: [topCompetitor, topNews].filter(Boolean).map((item) => item.title),
    },
    {
      score: Math.max(58, highestVelocity?.performanceScore || 0),
      title: patterns.length ? `Avoid the crowded words: ${patterns.slice(0, 3).join(", ")}` : `Find the crowded frame first`,
      why: patterns.length
        ? `Repeated title language across the pulled source set suggests the niche is clustering around ${patterns.join(", ")}. A stronger brief should take a contrarian or proof-led route.`
        : "The pulled set did not expose repeated title patterns yet.",
      format: "title gap map",
      hook: "The opportunity is usually in the wording everyone is avoiding.",
      evidence: patterns,
    },
    {
      score: topNews ? 76 : 52,
      title: topNews ? `Connect the video to live news: ${topNews.title}` : `No live news hook found yet`,
      why: topNews
        ? `Use the live news signal as the timing reason, then use competitor metadata as proof of audience demand. Competitor videos in this pull total ${formatCompactNumber(
            totalCompetitorViews
          )} public views.`
        : "Google News RSS did not return a relevant live hook for this niche.",
      format: "hot-take setup",
      hook: "This is not just a topic. It is a timing window.",
      evidence: [topNews?.title, topSource?.title, topCompetitor?.title].filter(Boolean),
    },
  ];

  const podcast = {
    thesis: topCompetitor
      ? `The host should challenge why "${topCompetitor.title}" worked and whether the guest can prove the same trend with better evidence.`
      : `The host should not proceed until competitor metadata exists for ${niche}.`,
    questions: [
      topCompetitor
        ? `What did ${topCompetitor.channelTitle || topCompetitor.source} prove with ${formatCompactNumber(
            topCompetitor.viewCount
          )} views that most creators are missing?`
        : "Which competitor video is the benchmark?",
      topNews ? `How does this news signal change the audience's urgency: ${topNews.title}?` : "What current news event makes this timely?",
      transcriptSignal
        ? `Which exact claim in this transcript sample should we verify or challenge: "${transcriptSnippet(
            transcriptSignal.claimSample || transcriptSignal.transcriptSample,
            220
          )}"?`
        : "Which transcript, quote, or source claim should be pulled before recording?",
      "Which metric is missing from the public data, and what proxy should the creator use instead?",
    ],
    rehearsal: topSource
      ? `Open with the source-channel benchmark "${topSource.title}", then compare it against the top competitor video before pitching any idea.`
      : "Open with the source research once video metadata is available.",
  };

  return { ideas, podcast };
}

function buildShortFormPlan(payload, sourceVideos, competitorVideos, news) {
  const niche = payload.niche || "creator research";
  const ranked = [...competitorVideos, ...sourceVideos].filter((video) => video?.title).slice(0, 5);
  const topNews = news[0];
  const defaultProof = topNews?.title || `Public metadata pulled for ${niche}`;

  if (!ranked.length) {
    return [
      {
        source: "No ranked video yet",
        hook: "Start with one competitor benchmark before cutting clips.",
        clipIdea: "Run a source and competitor pass, then choose the highest-proof angle.",
        editPattern: "No edit plan until public evidence is available.",
        caption: "No fake short-form plan generated.",
        duration: "0s",
        proof: defaultProof,
      },
    ];
  }

  return ranked.slice(0, 3).map((video, index) => {
    const publicSignal = video.viewCount
      ? `${formatCompactNumber(video.viewCount)} public views`
      : video.likeCount
        ? `${formatCompactNumber(video.likeCount)} public likes`
        : "public metadata signal";
    const title = video.title || "Untitled source";

    return {
      source: title,
      hook:
        index === 0
          ? `This ${niche} topic is getting attention, but here is the missing proof.`
          : `Most creators would copy this angle. The stronger move is to test the opposite.`,
      clipIdea: `Turn "${title}" into a short that opens with the claim, shows the evidence gap, and ends with one next-step question.`,
      editPattern:
        index === 0
          ? "0-3s claim flash, 3-12s evidence stack, 12-22s contradiction, 22-30s question CTA."
          : "Cold open with the strongest line, then cut between source proof, creator reaction, and one visual counterexample.",
      caption: `${title} | ${publicSignal} | What should be tested next?`,
      duration: index === 0 ? "30s" : "20-35s",
      proof: [publicSignal, video.channelTitle || video.source, topNews?.title].filter(Boolean).join(" - "),
      url: video.url || "",
    };
  });
}

function brainProviderDefaults(provider) {
  const normalized = String(provider || "").toLowerCase();
  if (normalized === "kimi" || normalized === "moonshot") {
    return {
      provider: "kimi",
      baseUrl: "https://api.moonshot.ai/v1",
      model: "kimi-k2.6",
      requiresKey: true,
    };
  }
  if (normalized === "openrouter" || normalized === "openrouter-free" || normalized === "kimi-free") {
    return {
      provider: "openrouter-free",
      baseUrl: "https://openrouter.ai/api/v1",
      model: "moonshotai/kimi-k2.6:free",
      requiresKey: true,
    };
  }
  if (normalized === "zenmux" || normalized === "zenmux-free" || normalized === "kimi-2.7-free") {
    return {
      provider: "zenmux",
      baseUrl: "https://zenmux.ai/api/v1",
      model: "moonshotai/kimi-k2.7-code-free",
      requiresKey: true,
    };
  }
  if (normalized === "nvidia" || normalized === "nvidia-nim") {
    return {
      provider: "nvidia-nim",
      baseUrl: "https://integrate.api.nvidia.com/v1",
      model: "moonshotai/kimi-k2.6",
      requiresKey: true,
    };
  }
  if (normalized === "openai") {
    return {
      provider: "openai",
      baseUrl: "https://api.openai.com/v1",
      model: BRAIN_MODEL || "",
      requiresKey: true,
    };
  }
  if (normalized === "ollama") {
    return {
      provider: "ollama",
      baseUrl: "http://localhost:11434/v1",
      model: "qwen3:latest",
      requiresKey: false,
    };
  }
  return {
    provider: normalized || "custom-openai-compatible",
    baseUrl: "",
    model: "",
    requiresKey: true,
  };
}

function getBrainConfig() {
  const defaults = brainProviderDefaults(BRAIN_PROVIDER);
  const baseUrl = (BRAIN_API_BASE || defaults.baseUrl || "").replace(/\/$/, "");
  const model = BRAIN_MODEL || defaults.model;
  const provider = defaults.provider;
  const hasKey = Boolean(BRAIN_API_KEY);
  const active = Boolean(baseUrl && model && (hasKey || !defaults.requiresKey));

  return {
    active,
    provider,
    baseUrl,
    model,
    hasKey,
    requiresKey: defaults.requiresKey,
  };
}

function getBrainSetupStatus() {
  const config = getBrainConfig();
  const missing = [];
  if (!config.baseUrl) missing.push("BRAIN_API_BASE or provider default");
  if (!config.model) missing.push("BRAIN_MODEL");
  if (config.requiresKey && !config.hasKey) missing.push("BRAIN_API_KEY or provider-specific key");

  return {
    active: config.active,
    provider: config.provider,
    baseUrl: config.baseUrl ? config.baseUrl.replace(/^https?:\/\//, "") : "",
    model: config.model,
    hasKey: config.hasKey,
    missing,
    acceptedKeyEnv: [
      "BRAIN_API_KEY",
      "OPENAI_API_KEY",
      "OPENROUTER_API_KEY",
      "MOONSHOT_API_KEY",
      "ZENMUX_API_KEY",
      "NVIDIA_API_KEY",
    ],
    acceptedBaseEnv: ["BRAIN_API_BASE", "OPENAI_API_BASE", "OPENAI_BASE_URL"],
    acceptedModelEnv: ["BRAIN_MODEL", "OPENAI_MODEL", "AI_MODEL"],
  };
}

function compactEvidenceVideo(video) {
  return {
    title: video.title || "",
    channel: video.channelTitle || video.source || "",
    url: video.url || "",
    published: video.published || "",
    views: video.viewCount ?? null,
    likes: video.likeCount ?? null,
    comments: video.commentCount ?? null,
    watchTime: video.watchTime || null,
    rankScore: video.rankScore ?? null,
    topicScore: video.topicScore ?? null,
    performanceScore: video.performanceScore ?? null,
    description: video.descriptionSample || "",
    keywords: (video.keywords || []).slice(0, 8),
    transcriptStatus: video.transcriptStatus || "",
    transcriptSource: video.transcriptSource || "",
    transcriptSample: video.transcriptSample || "",
    claimSample: video.claimSample || "",
    metadataMode: video.metadataMode || "",
  };
}

function buildBrainEvidence(payload, sourceVideos, competitorVideos, news) {
  const evidenceVideos = [...sourceVideos, ...competitorVideos];
  const missingTranscriptCount = evidenceVideos.filter((video) => !video.transcriptSample).length;
  const unavailableMetrics = ["public watch time", "public audience retention", "some comment counts"];
  if (missingTranscriptCount) unavailableMetrics.push(`${missingTranscriptCount} public transcript samples`);

  return {
    niche: payload.niche || "",
    market: payload.market || "",
    requestedDepth: payload.depth || "",
    sourceVideos: sourceVideos.slice(0, 6).map(compactEvidenceVideo),
    competitorVideos: competitorVideos.slice(0, 12).map(compactEvidenceVideo),
    news: news.slice(0, 8).map((item) => ({
      title: item.title || "",
      source: item.source || "",
      published: item.published || "",
      url: item.url || "",
      relevance: item.relevance ?? null,
    })),
    unavailableMetrics,
  };
}

function deterministicBrain(payload, sourceVideos, competitorVideos, news, config, reason = "") {
  const topSource = sourceVideos[0];
  const topCompetitor = competitorVideos[0];
  const secondCompetitor = competitorVideos[1];
  const topNews = news[0];
  const niche = payload.niche || "this niche";
  const sourceTitle = topSource?.title || "No source benchmark";
  const competitorTitle = topCompetitor?.title || "No competitor benchmark";
  const competitorViews = formatCompactNumber(topCompetitor?.viewCount);
  const competitorLikes = formatCompactNumber(topCompetitor?.likeCount);
  const sourceViews = formatCompactNumber(topSource?.viewCount);

  const appleAiCluster = [topSource, topCompetitor, secondCompetitor]
    .filter(Boolean)
    .some((video) => /(apple intelligence|wwdc|siri|ai)/i.test(video.title || ""));

  const strategicRead = appleAiCluster
    ? "The evidence cluster is not broad tech. It is Apple/Siri/AI trust anxiety. The winning content frame is fear plus verification: what Apple promised, what actually works, and what users should believe."
    : `The strongest available frame is a proof gap inside ${niche}: compare the source channel's strongest recent video against the highest-performing competitor row, then make the missing evidence the hook.`;

  const hotTake = topCompetitor
    ? `Do not make a generic trend recap. Attack the unanswered proof behind "${competitorTitle}" because it already has ${competitorViews} public views and ${competitorLikes} likes.`
    : "The tool did not find a competitor benchmark strong enough to justify a hot take yet.";

  return {
    mode: "deterministic-evidence-engine",
    connected: false,
    provider: config.provider,
    model: config.model,
    status:
      reason ||
      "No external LLM key is configured. For a free hosted Kimi route, set BRAIN_PROVIDER=zenmux with BRAIN_MODEL=moonshotai/kimi-k2.7-code-free, or BRAIN_PROVIDER=openrouter-free with BRAIN_MODEL=moonshotai/kimi-k2.6:free. NVIDIA NIM and Ollama-compatible endpoints are also supported.",
    summary: `Evidence read for ${niche}: top source benchmark is "${sourceTitle}" (${sourceViews} views); top competitor benchmark is "${competitorTitle}" (${competitorViews} views).`,
    strategicRead,
    audienceTension:
      "The audience is not only asking what happened. They are asking who to trust, what actually changed, and whether the big claim survives real use.",
    competitorPlaybook: topCompetitor
      ? `${topCompetitor.channelTitle || topCompetitor.source} is winning with a high-emotion claim. The brief should keep the emotion but replace vague fear with tests, receipts, and buyer consequences.`
      : "No competitor playbook could be inferred without ranked competitor videos.",
    openGap:
      "Missing public metrics: watch time, retention, and full comment intent. The next product step needs YouTube Data API plus comment clustering and owner-authorized analytics.",
    hotTake,
    titleDirections: [
      {
        title: appleAiCluster
          ? "Apple Intelligence Is Not the Story. Trust Is."
          : `The ${niche} Video Everyone Is Missing`,
        why: "Uses the competitor's proven demand but changes the frame from recap to verification.",
        evidence: [competitorTitle, sourceTitle].filter(Boolean),
      },
      {
        title: appleAiCluster
          ? "I Tested the Part of Siri AI Nobody Wants to Admit"
          : "I Compared the Top Competitor Claims Against Real Evidence",
        why: "Turns the brief into a testable promise rather than a topic clone.",
        evidence: [topSource?.title, secondCompetitor?.title, topNews?.title].filter(Boolean),
      },
      {
        title: appleAiCluster
          ? "Why Apple Intelligence Content Is Turning Into a Fear Market"
          : "The Trend Is Crowded. The Proof Is Not.",
        why: "Creates a sharper business/personality take from the evidence cluster.",
        evidence: [topCompetitor?.title, topNews?.title].filter(Boolean),
      },
    ],
    nextResearchActions: [
      "Add YouTube Data API key for all-time top videos and official comment counts.",
      "Use pulled transcript samples to detect exact claims and missing counterarguments.",
      "Add comment clustering to separate audience fear, confusion, and buying intent.",
    ],
    confidence: topCompetitor && topSource ? 0.74 : 0.42,
    evidenceUsed: [sourceTitle, competitorTitle, topNews?.title].filter(Boolean),
  };
}

function extractJsonFromText(text = "") {
  const trimmed = String(text).trim();
  if (!trimmed) return null;

  const parseCandidate = (candidate) => {
    try {
      const parsed = JSON.parse(candidate);
      if (typeof parsed === "string") return parseCandidate(parsed);
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      return null;
    }
  };

  const direct = parseCandidate(trimmed);
  if (direct) return direct;

  const unescaped = trimmed
    .replace(/\\"/g, '"')
    .replace(/\\n/g, "\n")
    .replace(/\\t/g, "\t");
  if (unescaped !== trimmed) {
    const unescapedParsed = parseCandidate(unescaped);
    if (unescapedParsed) return unescapedParsed;
  }

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    const fencedParsed = parseCandidate(fenced[1]);
    if (fencedParsed) return fencedParsed;
  }

  const first = trimmed.indexOf("{");
  const last = trimmed.lastIndexOf("}");
  if (first >= 0 && last > first) {
    const slicedParsed = parseCandidate(trimmed.slice(first, last + 1));
    if (slicedParsed) return slicedParsed;
  }

  return null;
}

function normalizeBrainJson(raw, config) {
  return {
    mode: "llm-brain",
    connected: true,
    provider: config.provider,
    model: config.model,
    status: "External LLM synthesis completed from provided evidence only.",
    summary: String(raw.summary || ""),
    strategicRead: String(raw.strategicRead || raw.strategic_read || ""),
    audienceTension: String(raw.audienceTension || raw.audience_tension || ""),
    competitorPlaybook: String(raw.competitorPlaybook || raw.competitor_playbook || ""),
    openGap: String(raw.openGap || raw.open_gap || ""),
    hotTake: String(raw.hotTake || raw.hot_take || ""),
    titleDirections: Array.isArray(raw.titleDirections || raw.title_directions)
      ? (raw.titleDirections || raw.title_directions).slice(0, 5)
      : [],
    nextResearchActions: Array.isArray(raw.nextResearchActions || raw.next_research_actions)
      ? (raw.nextResearchActions || raw.next_research_actions).slice(0, 6)
      : [],
    confidence: Number(raw.confidence || 0.7),
    evidenceUsed: Array.isArray(raw.evidenceUsed || raw.evidence_used)
      ? (raw.evidenceUsed || raw.evidence_used).slice(0, 12)
      : [],
  };
}

function textFromModelContent(value) {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    return value
      .map((part) => {
        if (typeof part === "string") return part;
        if (typeof part?.text === "string") return part.text;
        if (typeof part?.content === "string") return part.content;
        return "";
      })
      .filter(Boolean)
      .join("\n");
  }
  if (value && typeof value === "object") {
    if (typeof value.text === "string") return value.text;
    if (typeof value.content === "string") return value.content;
  }
  return "";
}

function extractLooseBrainField(text, field) {
  const source = String(text || "");
  const fieldPattern = field.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(`"${fieldPattern}"\\s*:\\s*"([\\s\\S]*?)"\\s*(?:,\\s*"|\\n?})`, "i"),
    new RegExp(`\\\\"${fieldPattern}\\\\"\\s*:\\s*\\\\"([\\s\\S]*?)\\\\"\\s*(?:,\\s*\\\\"|\\n?})`, "i"),
  ];

  for (const pattern of patterns) {
    const match = source.match(pattern);
    if (match?.[1]) {
      return match[1]
        .replace(/\\"/g, '"')
        .replace(/\\n/g, " ")
        .replace(/\\t/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    }
  }

  return "";
}

function normalizeBrainText(content, config) {
  const cleaned = String(content || "")
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```(?:json)?|```/gi, ""))
    .trim();
  const looseSummary = extractLooseBrainField(cleaned, "summary");
  const looseStrategicRead =
    extractLooseBrainField(cleaned, "strategicRead") || extractLooseBrainField(cleaned, "strategic_read");
  const looseHotTake = extractLooseBrainField(cleaned, "hotTake") || extractLooseBrainField(cleaned, "hot_take");

  if (looseSummary || looseStrategicRead || looseHotTake) {
    return {
      mode: "llm-brain",
      connected: true,
      provider: config.provider,
      model: config.model,
      status: "External LLM synthesis completed. The model returned escaped JSON text, so the app extracted the strategy fields.",
      summary: looseSummary || looseStrategicRead || looseHotTake,
      strategicRead: looseStrategicRead || looseSummary || looseHotTake,
      audienceTension: extractLooseBrainField(cleaned, "audienceTension") || extractLooseBrainField(cleaned, "audience_tension"),
      competitorPlaybook:
        extractLooseBrainField(cleaned, "competitorPlaybook") || extractLooseBrainField(cleaned, "competitor_playbook"),
      openGap: extractLooseBrainField(cleaned, "openGap") || extractLooseBrainField(cleaned, "open_gap"),
      hotTake: looseHotTake || looseSummary || looseStrategicRead,
      titleDirections: [],
      nextResearchActions: [
        "Use source and competitor cards below to validate every model claim.",
        "Retry if structured title directions are needed from the model.",
      ],
      confidence: 0.68,
      evidenceUsed: [],
    };
  }

  const lines = cleaned
    .split(/\n+/)
    .map((line) => line.replace(/^[-*#\d.\s]+/, "").trim())
    .filter(Boolean);
  const firstLine = lines[0] || "External brain returned a text strategy read.";

  return {
    mode: "llm-brain-text",
    connected: true,
    provider: config.provider,
    model: config.model,
    status: "External LLM synthesis completed, but the model returned text instead of strict JSON. The app converted it into the strategist memo.",
    summary: cleaned.slice(0, 900) || firstLine,
    strategicRead: cleaned.slice(0, 1800) || firstLine,
    audienceTension: "",
    competitorPlaybook: "",
    openGap: "The model did not return structured gap fields. Review the evidence cards below for public metric limits.",
    hotTake: firstLine,
    titleDirections: lines.slice(1, 4).map((line) => ({
      title: line.slice(0, 110),
      why: "Extracted from the external model's text response.",
      evidence: [],
    })),
    nextResearchActions: [
      "Retry with a stricter JSON prompt if structured strategy fields are required.",
      "Use the source and competitor cards below to validate every claim from the model text.",
    ],
    confidence: 0.62,
    evidenceUsed: [],
  };
}

async function callOpenAICompatibleBrain(config, evidence) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), BRAIN_TIMEOUT_MS);
  const headers = {
    "content-type": "application/json",
  };

  if (config.hasKey) headers.authorization = `Bearer ${BRAIN_API_KEY}`;
  if (config.provider.startsWith("openrouter")) {
    headers["http-referer"] = "https://trendatlas-ai-prototype.vercel.app";
    headers["x-title"] = "TrendAtlas AI";
  }

  try {
    const baseBody = {
      model: config.model,
      temperature: 0.35,
      max_tokens: 1400,
      messages: [
        {
          role: "system",
          content:
            "You are TrendAtlas Brain, a creator-strategy analyst. Use only the evidence JSON. Do not invent metrics, comments, watch time, sources, or claims. If a metric is missing, say it is missing. Return JSON when possible.",
        },
        {
          role: "user",
          content: JSON.stringify({
            task:
              "Create a sharp creator strategy read from this evidence. Include strategicRead, audienceTension, competitorPlaybook, openGap, hotTake, titleDirections, nextResearchActions, confidence, and evidenceUsed.",
            evidence,
            requiredSchema: {
              summary: "string",
              strategicRead: "string",
              audienceTension: "string",
              competitorPlaybook: "string",
              openGap: "string",
              hotTake: "string",
              titleDirections: [{ title: "string", why: "string", evidence: ["string"] }],
              nextResearchActions: ["string"],
              confidence: "number 0-1",
              evidenceUsed: ["string"],
            },
          }),
        },
      ],
    };

    async function send(body) {
      const response = await fetch(`${config.baseUrl}/chat/completions`, {
        method: "POST",
        headers,
        signal: controller.signal,
        body: JSON.stringify(body),
      });
      const text = await response.text();
      let data = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = { rawText: text };
      }
      if (!response.ok) {
        const detail =
          data?.error?.message ||
          data?.message ||
          text.slice(0, 260) ||
          `HTTP ${response.status}`;
        const error = new Error(`Brain API returned HTTP ${response.status}: ${detail}`);
        error.status = response.status;
        error.detail = detail;
        throw error;
      }
      return data || {};
    }

    let data;
    try {
      data = await send({ ...baseBody, response_format: { type: "json_object" } });
    } catch (error) {
      const canRetry =
        [400, 404, 422].includes(Number(error.status)) ||
        /response_format|json_object|unsupported|schema/i.test(error.detail || error.message || "");
      if (!canRetry) throw error;
      data = await send(baseBody);
    }

    const message = data.choices?.[0]?.message || {};
    const content = textFromModelContent(message.content || data.output_text || message.reasoning_content || "");
    if (!content.trim() || content.trim().length < 80) {
      throw new Error("Brain API returned empty or non-actionable content");
    }
    const parsed = extractJsonFromText(content);
    if (!parsed) return normalizeBrainText(content, config);
    return normalizeBrainJson(parsed, config);
  } finally {
    clearTimeout(timeout);
  }
}

async function buildBrainReport(payload, sourceVideos, competitorVideos, news, trace) {
  const config = getBrainConfig();
  const evidence = buildBrainEvidence(payload, sourceVideos, competitorVideos, news);

  if (!config.active) {
    addTrace(
      trace,
      "prototype",
      "External brain not connected",
      "No OpenAI-compatible brain provider is configured. Using deterministic evidence synthesis instead.",
      "buildBrainReport:getBrainConfig"
    );
    return deterministicBrain(payload, sourceVideos, competitorVideos, news, config);
  }

  try {
    const brain = await callOpenAICompatibleBrain(config, evidence);
    addTrace(
      trace,
      "complete",
      "External brain synthesis completed",
      `Used ${config.provider} model ${config.model} through an OpenAI-compatible chat/completions endpoint.`,
      "callOpenAICompatibleBrain"
    );
    return brain;
  } catch (error) {
    addTrace(
      trace,
      "error",
      "External brain failed",
      `${config.provider} ${config.model} failed: ${error.message || "unknown error"}. Deterministic evidence synthesis was used.`,
      "callOpenAICompatibleBrain"
    );
    return deterministicBrain(payload, sourceVideos, competitorVideos, news, config, error.message);
  }
}

function buildAdapters({ platform, sourceVideos, competitorResearch, newsResult, depth, brain }) {
  const allVideos = [...sourceVideos, ...competitorResearch.videos];
  const transcriptCount = allVideos.filter((video) => video.transcriptSample).length;
  const transcriptFailures = allVideos.filter((video) =>
    ["caption-fetch-failed", "caption-rate-limited"].includes(video.transcriptStatus)
  ).length;
  return [
    {
      name: "Brain gateway",
      status: brain?.connected ? "live" : "prototype",
      detail: brain?.connected
        ? `Connected to ${brain.provider} model ${brain.model}.`
        : `External LLM not connected. Using ${brain?.mode || "deterministic evidence engine"}.`,
    },
    {
      name: "YouTube metadata extractor",
      status: sourceVideos.length || competitorResearch.videos.length ? "live" : "error",
      detail: YOUTUBE_API_KEY
        ? "Using YouTube Data API where possible, with public watch-page fallback."
        : "Using public RSS plus watch-page metadata extraction; falls back to a public vote/metric API when Vercel cannot read watch-page counts.",
    },
    {
      name: "Transcript and claim extractor",
      status: transcriptCount ? "live" : "blocked",
      detail: transcriptCount
        ? `${transcriptCount}/${allVideos.length} enriched videos exposed public captions/transcript samples.`
        : transcriptFailures
          ? `${transcriptFailures}/${allVideos.length} enriched videos had caption tracks checked, but transcript bodies did not return on this host.`
          : "No pulled video exposed a public caption track during this run.",
    },
    {
      name: "Competitor ranking",
      status: competitorResearch.videos.length ? "live" : "error",
      detail: `${competitorResearch.videos.length} competitor videos ranked from ${competitorResearch.actualCompetitorCount} resolved channels. Requested depth ${depth}.`,
    },
    {
      name: "Live trend search",
      status: newsResult.mode === "live" ? "live" : "error",
      detail: `${newsResult.items.length} news signals for query "${newsResult.query}".`,
      sourceUrl: newsResult.url,
    },
    {
      name: "Instagram adapter",
      status: platform === "instagram" ? "manual" : "blocked",
      detail:
        platform === "instagram"
          ? "Manual/API-only mode. The public demo does not log in or scrape Instagram pages."
          : "Not used for this YouTube research run.",
    },
  ];
}

function buildSourceNote({ sourceVideos, competitorResearch, newsResult }) {
  const sourceMetric = sourceVideos[0]
    ? `Top source video: "${sourceVideos[0].title}" with ${formatCompactNumber(sourceVideos[0].viewCount)} views.`
    : "No source-channel videos were enriched.";
  const competitorMetric = competitorResearch.videos[0]
    ? `Top competitor video: "${competitorResearch.videos[0].title}" with ${formatCompactNumber(
        competitorResearch.videos[0].viewCount
      )} views.`
    : "No competitor videos were enriched.";
  const newsMetric = newsResult.items.length ? `${newsResult.items.length} live news signals returned.` : "No live news hook returned.";
  return `${sourceMetric} ${competitorMetric} ${newsMetric}`;
}

function uniqueValues(items = []) {
  return [...new Set(items.filter(Boolean))];
}

function buildResearchIntegrity({ platform, sourceVideos, competitorResearch, newsResult, brain }) {
  const allVideos = [...sourceVideos, ...competitorResearch.videos];
  const transcriptCount = allVideos.filter((video) => video.transcriptSample).length;
  const watchModes = uniqueValues(allVideos.map((video) => video.metadataMode || video.sourceMode));
  const sourceModes = uniqueValues(allVideos.map((video) => video.sourceMode || video.researchMode));
  const transcriptStatuses = uniqueValues(allVideos.map((video) => video.transcriptStatus));
  const transcriptFailures = allVideos.filter((video) =>
    ["caption-fetch-failed", "caption-rate-limited"].includes(video.transcriptStatus)
  ).length;
  const publicTranscriptMissing = Math.max(0, allVideos.length - transcriptCount);

  return {
    counts: {
      sourceVideos: sourceVideos.length,
      competitorVideos: competitorResearch.videos.length,
      competitorChannels: competitorResearch.actualCompetitorCount,
      unresolvedCompetitors: competitorResearch.unresolvedCount,
      newsSignals: newsResult.items.length,
      publicTranscriptSamples: transcriptCount,
      transcriptFailures,
    },
    scanned: [
      `${sourceVideos.length} source videos from the submitted creator/video route`,
      `${competitorResearch.videos.length} competitor videos from ${competitorResearch.actualCompetitorCount} resolved channels`,
      `${newsResult.items.length} Google News RSS trend signals`,
      `${transcriptCount} public caption/transcript samples`,
    ],
    working: [
      brain?.connected
        ? `External strategist connected through ${brain.provider} / ${brain.model}`
        : `External strategist unavailable; ${brain?.mode || "deterministic evidence engine"} used`,
      YOUTUBE_API_KEY ? "YouTube Data API is configured for official search/statistics" : "Public RSS plus watch-page metadata is active",
      newsResult.mode === "live" ? "Live news query returned matching signals" : "Live news query ran but returned weak or empty matches",
    ],
    limited: [
      transcriptFailures
        ? `${transcriptFailures} pulled videos exposed caption metadata, but transcript bodies did not return from this host`
        : publicTranscriptMissing
          ? `${publicTranscriptMissing} pulled videos did not expose public transcript samples`
        : "Every enriched video in this run exposed a public transcript sample",
      YOUTUBE_API_KEY
        ? "Watch time and retention still require owner-authorized channel analytics"
        : "All-time top-by-view competitor search requires YOUTUBE_API_KEY; current no-key mode ranks recent public RSS videos",
      platform === "instagram"
        ? "Instagram is manual/API-only in this demo; no login scraping is performed"
        : "Unauthorized Instagram scraping is intentionally blocked",
    ],
    modes: {
      watch: watchModes,
      source: sourceModes,
      transcript: transcriptStatuses,
      competitor: competitorResearch.mode,
      news: newsResult.mode,
      brain: brain?.mode || "not-ready",
    },
  };
}

function buildDecisionBrief(payload, sourceVideos, competitorVideos, news, ideas, podcast, brain, integrity) {
  const niche = payload.niche || "creator research";
  const topSource = sourceVideos[0];
  const topCompetitor = competitorVideos[0];
  const topNews = news[0];
  const transcriptVideo = [...competitorVideos, ...sourceVideos].find((video) => video.claimSample || video.transcriptSample);
  const transcriptProof = transcriptVideo
    ? `Transcript claim sample from ${transcriptVideo.channelTitle || transcriptVideo.source}: "${transcriptSnippet(
        transcriptVideo.claimSample || transcriptVideo.transcriptSample,
        300
      )}"`
    : "No public transcript sample was available in this run; validate exact claims before recording.";
  const recommendation =
    brain?.hotTake ||
    ideas[0]?.title ||
    (topCompetitor ? `Build around the proof gap in "${topCompetitor.title}".` : `Collect stronger competitor evidence for ${niche}.`);

  return {
    recommendation,
    makeNext: ideas[0]?.title || `Evidence-backed brief for ${niche}`,
    whyNow: topNews ? `Live news timing: ${topNews.title}` : "No live news hook was strong enough yet; use competitor demand as the timing proxy.",
    competitorGap: topCompetitor
      ? `${topCompetitor.channelTitle || topCompetitor.source} is the current benchmark with ${formatCompactNumber(
          topCompetitor.viewCount
        )} views, ${formatCompactNumber(topCompetitor.likeCount)} likes, and ${topCompetitor.topicScore || 0}% niche fit.`
      : "No competitor benchmark was strong enough to rank.",
    proof: [
      topSource
        ? `Source benchmark: "${topSource.title}" (${formatCompactNumber(topSource.viewCount)} views, ${formatCompactNumber(
            topSource.likeCount
          )} likes).`
        : "",
      topCompetitor
        ? `Competitor benchmark: "${topCompetitor.title}" (${formatCompactNumber(
            topCompetitor.viewCount
          )} views, ${formatCompactNumber(topCompetitor.likeCount)} likes).`
        : "",
      transcriptProof,
      topNews ? `News signal: ${topNews.title}` : "",
      `${integrity?.counts?.publicTranscriptSamples || 0} transcript samples, ${integrity?.counts?.newsSignals || 0} news signals, and ${integrity?.counts?.competitorVideos || 0} competitor videos were used.`,
    ].filter(Boolean),
    nextActions: uniqueValues([
      ...(Array.isArray(brain?.nextResearchActions) ? brain.nextResearchActions : []),
      ...(Array.isArray(podcast?.questions) ? podcast.questions.slice(0, 2) : []),
      "Add YouTube Data API key when you need all-time top competitor search and official comment counts.",
    ]).slice(0, 6),
  };
}

module.exports = async function handler(req, res) {
  if (req.method === "OPTIONS") {
    return json(res, 204, {});
  }

  if (req.method !== "POST") {
    return json(res, 200, {
      ok: true,
      message: "TrendAtlas analysis endpoint. Send POST JSON with creatorUrl, platform, niche, market, depth, competitors.",
      brainGateway: {
        env: ["BRAIN_PROVIDER", "BRAIN_API_BASE", "BRAIN_API_KEY", "BRAIN_MODEL"],
        status: getBrainSetupStatus(),
        supportedExamples: [
          "zenmux: https://zenmux.ai/api/v1 with model moonshotai/kimi-k2.7-code-free",
          "openrouter-free: https://openrouter.ai/api/v1 with model moonshotai/kimi-k2.6:free",
          "kimi: https://api.moonshot.ai/v1 with model kimi-k2.6",
          "nvidia-nim: https://integrate.api.nvidia.com/v1 with model moonshotai/kimi-k2.6",
          "ollama: local/cloud OpenAI-compatible /v1 endpoint",
        ],
        configured: getBrainConfig().active,
      },
      liveAdapters: [
        "YouTube RSS",
        "Public YouTube watch-page metadata extraction",
        "Public caption/transcript extraction when exposed by YouTube",
        "Google News RSS",
        YOUTUBE_API_KEY ? "YouTube Data API search/statistics" : "YouTube Data API ready when YOUTUBE_API_KEY is configured",
      ],
      notIncluded: ["Local computer search", "Unauthorized Instagram scraping", "Public watch-time extraction", "Private comments"],
    });
  }

  const trace = [];

  try {
    const payload = await readBody(req);
    const depth = clampNumber(payload.depth, 50, 100, 70);
    const platform = payload.platform || "youtube";
    const niche = payload.niche || "AI creator content";

    addTrace(
      trace,
      "complete",
      "Received research request",
      `Platform ${platform}, niche "${niche}", market ${payload.market || "Global"}, requested depth ${depth}.`,
      "api/analyze.js:handler"
    );
    addTrace(
      trace,
      "complete",
      "No local computer search",
      "The server only uses submitted URLs/handles plus public web/API requests. It does not inspect local files or browser activity.",
      "api/analyze.js:request-boundary"
    );

    let channel = null;
    let sourceResult = { items: [], mode: "skipped", url: "" };

    if (platform === "youtube" && payload.creatorUrl) {
      channel = await resolveYouTubeChannel(payload.creatorUrl, trace, { label: "Resolved source creator channel" });
      sourceResult = await fetchSourceVideos(channel, niche, trace, depth);
    } else {
      addTrace(
        trace,
        platform === "instagram" ? "prototype" : "complete",
        platform === "instagram" ? "Selected Instagram manual/API mode" : "Selected non-video research mode",
        platform === "instagram"
          ? "No login scraping is performed. YouTube-style metadata ranking requires YouTube source handles."
          : "Skipping source-channel video metadata because YouTube was not selected.",
        `api/analyze.js:${platform}-branch`
      );
    }

    const competitorResearch = await fetchCompetitorResearch(payload, niche, trace, depth);
    const newsResult = await fetchNews(niche, payload.market, trace);
    const { ideas, podcast } = buildEvidenceBrief(payload, sourceResult.items, competitorResearch.videos, newsResult.items);
    const shortFormPlan = buildShortFormPlan(payload, sourceResult.items, competitorResearch.videos, newsResult.items);
    const brain = await buildBrainReport(payload, sourceResult.items, competitorResearch.videos, newsResult.items, trace);
    const researchIntegrity = buildResearchIntegrity({
      platform,
      sourceVideos: sourceResult.items,
      competitorResearch,
      newsResult,
      brain,
    });
    const decisionBrief = buildDecisionBrief(
      payload,
      sourceResult.items,
      competitorResearch.videos,
      newsResult.items,
      ideas,
      podcast,
      brain,
      researchIntegrity
    );

    addTrace(
      trace,
      "complete",
      "Built evidence-backed brief",
      `Generated ${ideas.length} briefs from ${sourceResult.items.length} source videos, ${competitorResearch.videos.length} competitor videos, and ${newsResult.items.length} news signals.`,
      "buildEvidenceBrief"
    );

    return json(res, 200, {
      mode: sourceResult.items.length || competitorResearch.videos.length || newsResult.items.length ? "live" : "fallback",
      platform,
      creator: {
        url: payload.creatorUrl || "",
        label: channel?.label || labelFromInput(payload.creatorUrl),
        channelId: channel?.id || "",
        resolutionMode: channel?.mode || "unresolved",
      },
      niche,
      market: payload.market || "Global",
      requestedDepth: depth,
      actualCompetitorCount: competitorResearch.actualCompetitorCount,
      competitorVideoCount: competitorResearch.videos.length,
      competitors: competitorResearch.summaries,
      competitorVideos: competitorResearch.videos,
      videos: sourceResult.items,
      news: newsResult.items,
      ideas,
      podcast,
      shortFormPlan,
      brain,
      decisionBrief,
      researchIntegrity,
      trace,
      adapters: buildAdapters({
        platform,
        sourceVideos: sourceResult.items,
        competitorResearch,
        newsResult,
        depth,
        brain,
      }),
      limitations: [
        "No local computer search is performed.",
        "No unauthorized Instagram scraping is included.",
        "Public watch pages expose views, likes, duration, keywords, and descriptions when available; production may use Return YouTube Dislike public metrics for views/likes if YouTube omits counts.",
        "Public transcript samples are pulled only when YouTube exposes caption tracks and the running host can retrieve the caption body.",
        "Some serverless/cloud IPs are blocked or rate-limited by YouTube caption endpoints; those rows are labeled caption-fetch-failed instead of fabricated.",
        "True all-time top-by-view competitor search requires YouTube Data API with YOUTUBE_API_KEY. Without it, the public demo ranks recent RSS videos after metadata enrichment.",
        "Audience retention and watch time require channel-owner analytics access and cannot be scraped from public pages.",
      ],
      sourceNote: buildSourceNote({
        sourceVideos: sourceResult.items,
        competitorResearch,
        newsResult,
      }),
    });
  } catch (error) {
    addTrace(
      trace,
      "error",
      "Analysis failed",
      error.message || "The endpoint could not complete the request.",
      "api/analyze.js:handler"
    );
    return json(res, 500, {
      ok: false,
      error: error.message || "Analysis failed",
      trace,
      limitations: ["The API failed before a complete source report could be built."],
    });
  }
};

module.exports.config = {
  maxDuration: 60,
};
