import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type {
  GithubActivityEvent,
  GithubActivitySummary,
  GithubCommitInfo,
  GithubLanguageStat,
  GithubPortfolioResponse,
  GithubProfileInfo,
  GithubReadmeResponse,
  GithubRepoRecord,
  GithubSkillRecord,
  LiveProvider,
  ProjectCategory,
  SkillGroup,
} from '../src/types/github.js';

const DEFAULT_GITHUB_USERNAME = 'sirasapallicharanteja';
const CACHE_TTL_MS = 5 * 1000; // 5s micro-coalesce window (ETag 304 checks cost zero quota)
const BACKGROUND_SYNC_INTERVAL_MS = 30 * 1000; // 30 seconds
const MIN_MANUAL_REFRESH_COOLDOWN_MS = 2 * 1000; // 2s anti-spam only (webhooks bypass completely)
const SECONDARY_METADATA_TTL_MS = 2 * 60 * 1000; // 2m cadence for profile & public events when repos are 304
const REQUEST_TIMEOUT_MS = 10 * 1000;
const MAX_UNAUTH_DETAIL_REPOS = 12;

interface RepoDetailCacheEntry {
  pushedAt: string;
  updatedAt: string;
  homepage: string | null;
  hasPages: boolean;
  languageBytes: Record<string, number>;
  latestCommit: GithubCommitInfo | null;
  deploymentLiveUrl: string | null;
  readmeDemoUrl?: string | null;
}

interface ReadmeCacheEntry {
  pushedAt: string;
  plainText: string;
  demoUrl?: string | null;
  response: GithubReadmeResponse;
}

interface RawGithubUser {
  login: string;
  name: string | null;
  bio: string | null;
  avatar_url: string;
  html_url: string;
  public_repos: number;
  followers: number;
  following: number;
}

interface RawGithubRepo {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  fork: boolean;
  archived: boolean;
  html_url: string;
  description: string | null;
  homepage: string | null;
  language: string | null;
  topics?: string[];
  stargazers_count: number;
  forks_count: number;
  has_pages: boolean;
  default_branch: string;
  created_at: string;
  updated_at: string;
  pushed_at: string;
}

interface RawGithubCommit {
  sha: string;
  html_url?: string;
  commit?: {
    message?: string;
    author?: { date?: string };
    committer?: { date?: string };
  };
}

interface RawGithubDeployment {
  statuses_url?: string;
  environment?: string;
}

interface RawGithubDeploymentStatus {
  state?: string;
  environment_url?: string | null;
  target_url?: string | null;
}

interface RawGithubReadme {
  content?: string;
  encoding?: string;
  html_url?: string;
}

interface RawGithubEvent {
  id?: string;
  type?: string;
  created_at?: string;
  repo?: { name?: string };
  payload?: {
    action?: string;
    ref?: string;
    ref_type?: string;
    commits?: Array<{ message?: string }>;
    pull_request?: { title?: string };
    release?: { tag_name?: string; name?: string };
  };
}

export function getGithubUsername(): string {
  const configured = (process.env.GITHUB_USERNAME || DEFAULT_GITHUB_USERNAME).trim();
  if (/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(configured)) {
    return configured;
  }
  return DEFAULT_GITHUB_USERNAME;
}

export function isSafeHttpUrl(rawUrl: string | null | undefined): rawUrl is string {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.endsWith('.local')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function normalizeCandidateHomepage(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const candidate =
    trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? trimmed
      : trimmed.includes('.') && !trimmed.includes(' ')
      ? `https://${trimmed}`
      : trimmed;

  if (!isSafeHttpUrl(candidate)) return null;
  try {
    const parsed = new URL(candidate);
    if (parsed.hostname.toLowerCase() === 'github.com') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function classifyLiveProvider(url: string): LiveProvider {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.endsWith('.vercel.app') || host === 'vercel.app') return 'Vercel';
    if (host.endsWith('.netlify.app') || host === 'netlify.app') return 'Netlify';
    if (host.endsWith('.github.io')) return 'GitHub Pages';
    return 'Live';
  } catch {
    return 'Live';
  }
}

function isKnownDeploymentHost(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return (
      host.endsWith('.vercel.app') ||
      host.endsWith('.netlify.app') ||
      host.endsWith('.github.io')
    );
  } catch {
    return false;
  }
}

/**
 * Safely extracts an explicitly labeled Live Demo / Deployment URL from a repo's
 * actual README markdown (only trusted deployment hosts: Vercel, Netlify, GitHub Pages).
 */
function extractReadmeDemoUrl(markdown: string): string | null {
  if (!markdown) return null;
  const lines = markdown.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!/(live\s*demo|live\s*url|live\s*site|deployment|deployed\s*at|preview\s*link|\bdemo\s*:)/i.test(line)) {
      continue;
    }
    const matches = line.match(/https?:\/\/[^\s)>\]"'`]+/gi) ?? [];
    for (const rawCandidate of matches) {
      const cleaned = rawCandidate.replace(/[.,;:*_]+$/, '');
      if (isSafeHttpUrl(cleaned) && isKnownDeploymentHost(cleaned)) {
        try {
          return new URL(cleaned).toString();
        } catch {
          continue;
        }
      }
    }
  }
  return null;
}

function parseNextLinkPage(linkHeader: string | null): number | null {
  if (!linkHeader) return null;
  const parts = linkHeader.split(',');
  for (const part of parts) {
    if (!/rel\s*=\s*"next"/i.test(part)) continue;
    const urlMatch = part.match(/<([^>]+)>/);
    if (!urlMatch?.[1]) continue;
    try {
      const parsed = new URL(urlMatch[1]);
      const pageParam = parsed.searchParams.get('page');
      if (pageParam && /^\d+$/.test(pageParam)) {
        return Number(pageParam);
      }
    } catch {
      continue;
    }
  }
  return null;
}

function buildGithubPagesUrl(owner: string, repoName: string, hasPages: boolean): string | null {
  if (!hasPages) return null;
  const safeOwner = encodeURIComponent(owner.toLowerCase());
  const isUserSite = repoName.toLowerCase() === `${owner.toLowerCase()}.github.io`;
  const candidate = isUserSite
    ? `https://${safeOwner}.github.io/`
    : `https://${safeOwner}.github.io/${encodeURIComponent(repoName)}/`;
  return isSafeHttpUrl(candidate) ? candidate : null;
}

function formatTopicLabel(topic: string): string {
  const known: Record<string, string> = {
    ai: 'AI',
    ml: 'ML',
    llm: 'LLMs',
    llms: 'LLMs',
    nlp: 'NLP',
    rag: 'RAG',
    api: 'API',
    cli: 'CLI',
    css: 'CSS',
    html: 'HTML',
    js: 'JavaScript',
    ts: 'TypeScript',
    nextjs: 'Next.js',
    nodejs: 'Node.js',
    reactjs: 'React',
    react: 'React',
    typescript: 'TypeScript',
    javascript: 'JavaScript',
    python: 'Python',
    tailwindcss: 'Tailwind CSS',
    tailwind: 'Tailwind CSS',
    threejs: 'Three.js',
    webgl: 'WebGL',
    vite: 'Vite',
    express: 'Express',
    fastapi: 'FastAPI',
    flask: 'Flask',
    django: 'Django',
    pytorch: 'PyTorch',
    tensorflow: 'TensorFlow',
    pandas: 'Pandas',
    numpy: 'NumPy',
    scikit: 'scikit-learn',
    'scikit-learn': 'scikit-learn',
    opencv: 'OpenCV',
    yolo: 'YOLO',
    vercel: 'Vercel',
    netlify: 'Netlify',
    docker: 'Docker',
    git: 'Git',
    github: 'GitHub',
    postgresql: 'PostgreSQL',
    mongodb: 'MongoDB',
    firebase: 'Firebase',
    supabase: 'Supabase',
    machinelearning: 'Machine Learning',
    'machine-learning': 'Machine Learning',
    'deep-learning': 'Deep Learning',
    'data-analysis': 'Data Analysis',
    'data-science': 'Data Science',
    'web-development': 'Web Development',
    'github-pages': 'GitHub Pages',
  };
  const key = topic.trim().toLowerCase();
  if (known[key]) return known[key];
  return topic
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/**
 * Classifies a detected GitHub skill into one of the five honest technical groups.
 */
function classifySkillGroup(name: string, kind: 'language' | 'topic'): SkillGroup {
  const n = name.trim().toLowerCase();

  if (kind === 'language') {
    if (['html', 'css', 'scss', 'sass', 'less', 'vue', 'svelte', 'astro'].includes(n)) {
      return 'Frontend Development';
    }
    if (['jupyter notebook', 'r', 'matlab', 'julia'].includes(n)) {
      return 'AI and Machine Learning';
    }
    if (['shell', 'bash', 'dockerfile', 'makefile', 'powershell', 'nix', 'yaml'].includes(n)) {
      return 'Developer Tools';
    }
    if (['sql', 'plpgsql'].includes(n)) {
      return 'Backend Development';
    }
    return 'Programming Languages';
  }

  if (
    /^(ai|ml|llm|llms|nlp|rag|yolo|opencv|pytorch|tensorflow|keras|transformers|machine learning|deep learning|data science|data analysis|computer vision|pandas|numpy|scikit|langgraph|langchain|research|neural|prompt)/.test(
      n
    )
  ) {
    return 'AI and Machine Learning';
  }

  if (
    /^(react|next|vue|svelte|angular|tailwind|css|html|frontend|web|ui|ux|three|webgl|vite|animation|portfolio|responsive)/.test(
      n
    )
  ) {
    return 'Frontend Development';
  }

  if (
    /^(node|express|fastapi|flask|django|backend|api|rest|graphql|postgres|mysql|sqlite|mongo|redis|firebase|supabase|database|server|auth)/.test(
      n
    )
  ) {
    return 'Backend Development';
  }

  return 'Developer Tools';
}

/**
 * Evidence-only project classifier based strictly on real repo name, topics,
 * description, language bytes, fork flag, and (when cached) plain-text README.
 */
function classifyProjectCategory(params: {
  name: string;
  description: string | null;
  topics: string[];
  languages: string[];
  primaryLanguage: string | null;
  isFork: boolean;
  readmeText?: string;
}): ProjectCategory {
  const nameAndTopics = `${params.name} ${params.topics.join(' ')}`.toLowerCase();
  const text = `${nameAndTopics} ${params.description ?? ''} ${(params.readmeText ?? '').slice(0, 1400)}`.toLowerCase();
  const langs = new Set(
    [...params.languages, params.primaryLanguage ?? ''].map((l) => l.toLowerCase()).filter(Boolean)
  );

  // Strong primary signals from the repository name and explicit topics first
  if (
    /\b(portfolio|personal[-_ ]site|website|web[-_ ]app|frontend|landing[-_ ]page)\b/.test(
      nameAndTopics
    )
  ) {
    return 'Web Development';
  }

  const mlPattern =
    /\b(machine[-_ ]learning|deep[-_ ]learning|yolo|object[-_ ]detection|classifier|classification|regression|sklearn|scikit-learn|pytorch|tensorflow|keras|neural[-_ ]network|computer[-_ ]vision|opencv)\b/;
  const aiPattern =
    /\b(llm|llms|rag|transformer|transformers|genai|gemini|openai|anthropic|agent|agents|langchain|langgraph|prompt[-_ ]engineering|artificial[-_ ]intelligence|ai[-_ ]pipeline|chatbot)\b/;
  const dataPattern =
    /\b(data[-_ ]analysis|data[-_ ]science|dataset|analytics|pandas|numpy|matplotlib|seaborn|eda|visualization|notebook|jupyter)\b/;
  const researchPattern =
    /\b(research|paper|survey|benchmark|experiment|quantitative|study|analysis|annotation)\b/;
  const openSourcePattern =
    /\b(open[-_ ]source|awesome|community|contributions?|docs?|learning|wall)\b/;

  if (mlPattern.test(nameAndTopics)) {
    return 'Machine Learning';
  }
  if (aiPattern.test(nameAndTopics)) {
    return 'Artificial Intelligence';
  }
  if (dataPattern.test(nameAndTopics)) {
    return 'Data Analysis';
  }
  if (researchPattern.test(nameAndTopics)) {
    return 'Research';
  }
  if (params.isFork && openSourcePattern.test(nameAndTopics)) {
    return 'Open Source';
  }

  // Secondary signals from repository description and cached README text
  if (mlPattern.test(text)) {
    return 'Machine Learning';
  }

  if (aiPattern.test(text)) {
    return 'Artificial Intelligence';
  }

  if (dataPattern.test(text)) {
    return 'Data Analysis';
  }

  if (params.isFork && openSourcePattern.test(text)) {
    return 'Open Source';
  }

  const webLangs = ['html', 'css', 'typescript', 'javascript', 'vue', 'svelte', 'astro'];
  const hasWebLang = webLangs.some((l) => langs.has(l));
  if (
    hasWebLang ||
    /\b(portfolio|website|web[-_ ]app|frontend|react|nextjs|next\.js|tailwind|vite|landing|vercel|netlify)\b/.test(
      text
    )
  ) {
    return 'Web Development';
  }

  if (langs.has('python')) {
    return 'Python Projects';
  }

  if (params.isFork) {
    return 'Open Source';
  }

  return 'Other Projects';
}

/**
 * Strips raw HTML, markdown syntax, badges, and images to produce a clean,
 * safe plain-text excerpt and short highlight bullets (never raw HTML).
 */
function parseReadmePlainText(markdown: string): {
  title: string;
  excerpt: string;
  highlights: string[];
  plainText: string;
} {
  const withoutComments = markdown.replace(/<!--[\s\S]*?-->/g, ' ');
  const withoutCodeFences = withoutComments.replace(/```[\s\S]*?```/g, ' ');
  const withoutHtml = withoutCodeFences.replace(/<[^>]+>/g, ' ');

  const lines = withoutHtml.split(/\r?\n/);
  let title = '';
  const paragraphs: string[] = [];
  const highlights: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // Skip badge lines, pure images, horizontal rules, markdown tables
    if (/^!\[.*\]\(.*\)$/.test(trimmed)) continue;
    if (/^\[!\[/.test(trimmed)) continue;
    if (/^[-*_]{3,}$/.test(trimmed)) continue;
    if (/^\|.*\|$/.test(trimmed)) continue;

    // Strip inline images, links -> label, emphasis, inline code
    const cleanLine = trimmed
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/(\*\*|__|\*|_)/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleanLine) continue;

    const headingMatch = cleanLine.match(/^#{1,6}\s+(.+)$/);
    if (headingMatch) {
      if (!title && trimmed.startsWith('# ')) {
        title = headingMatch[1].trim().slice(0, 80);
      }
      continue;
    }

    const bulletMatch = cleanLine.match(/^[-*+]\s+(.+)$/);
    if (bulletMatch) {
      const bullet = bulletMatch[1].trim();
      if (bullet.length >= 12 && highlights.length < 4) {
        highlights.push(bullet.slice(0, 140));
      }
      continue;
    }

    if (cleanLine.length >= 24 && paragraphs.length < 3) {
      paragraphs.push(cleanLine);
    }
  }

  const joined = paragraphs.join(' ').trim();
  const excerpt =
    joined.length > 420
      ? `${joined.slice(0, 420).replace(/\s+\S*$/, '').trim()}…`
      : joined;
  const plainText = [title, excerpt, ...highlights].filter(Boolean).join(' ');
  return { title, excerpt, highlights, plainText };
}

function getGithubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'charan-teja-portfolio-sync',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

class GithubFetchError extends Error {
  status: number;
  rateLimitRemaining: number | null;
  constructor(message: string, status: number, rateLimitRemaining: number | null) {
    super(message);
    this.status = status;
    this.rateLimitRemaining = rateLimitRemaining;
  }
}

let cachedResponse: GithubPortfolioResponse | null = null;
let cachedReposEtag: string | null = null;
let cachedRawRepos: RawGithubRepo[] | null = null;
let cachedUserEtag: string | null = null;
let cachedRawUser: RawGithubUser | null = null;
let cachedEventsEtag: string | null = null;
let cachedRawEvents: RawGithubEvent[] | null = null;
let lastSuccessfulSyncMs = 0;
let lastSecondarySyncMs = 0;
let lastManualRefreshMs = 0;
let rateLimitResetMs = 0;
let diskCacheLoaded = false;
let inFlightSync: Promise<GithubPortfolioResponse> | null = null;
let syncTimer: NodeJS.Timeout | null = null;
const repoDetailCache = new Map<number, RepoDetailCacheEntry>();
const readmeCache = new Map<number, ReadmeCacheEntry>();

function getDiskCachePath(username: string): string {
  const safe = username.replace(/[^A-Za-z0-9_-]/g, '').toLowerCase() || 'default';
  return path.join(os.tmpdir(), `charan-portfolio-github-cache-${safe}.json`);
}

function loadDiskCacheIfNeeded(): void {
  if (diskCacheLoaded) return;
  diskCacheLoaded = true;
  try {
    const filePath = getDiskCachePath(getGithubUsername());
    if (!fs.existsSync(filePath)) return;
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as {
      cachedResponse?: GithubPortfolioResponse | null;
      cachedReposEtag?: string | null;
      cachedRawRepos?: RawGithubRepo[] | null;
      cachedUserEtag?: string | null;
      cachedRawUser?: RawGithubUser | null;
      cachedEventsEtag?: string | null;
      cachedRawEvents?: RawGithubEvent[] | null;
      rateLimitResetMs?: number;
      repoDetails?: Array<[number, RepoDetailCacheEntry]>;
    };
    if (raw.cachedResponse) cachedResponse = raw.cachedResponse;
    if (raw.cachedReposEtag) cachedReposEtag = raw.cachedReposEtag;
    if (Array.isArray(raw.cachedRawRepos)) cachedRawRepos = raw.cachedRawRepos;
    if (raw.cachedUserEtag) cachedUserEtag = raw.cachedUserEtag;
    if (raw.cachedRawUser) cachedRawUser = raw.cachedRawUser;
    if (raw.cachedEventsEtag) cachedEventsEtag = raw.cachedEventsEtag;
    if (Array.isArray(raw.cachedRawEvents)) cachedRawEvents = raw.cachedRawEvents;
    if (typeof raw.rateLimitResetMs === 'number' && Number.isFinite(raw.rateLimitResetMs)) {
      rateLimitResetMs = raw.rateLimitResetMs;
    }
    if (Array.isArray(raw.repoDetails)) {
      for (const [id, entry] of raw.repoDetails) {
        if (typeof id === 'number' && entry) {
          repoDetailCache.set(id, entry);
        }
      }
    }
  } catch {
    // Ignore unreadable cache files
  }
}

function saveDiskCache(): void {
  try {
    const filePath = getDiskCachePath(getGithubUsername());
    const payload = {
      cachedResponse,
      cachedReposEtag,
      cachedRawRepos,
      cachedUserEtag,
      cachedRawUser,
      cachedEventsEtag,
      cachedRawEvents,
      rateLimitResetMs,
      repoDetails: Array.from(repoDetailCache.entries()),
    };
    fs.writeFileSync(filePath, JSON.stringify(payload), 'utf-8');
  } catch {
    // Ignore disk write issues in read-only environments
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function makeFallbackRepoId(username: string, repoName: string): number {
  const hash = crypto
    .createHash('sha256')
    .update(`${username.toLowerCase()}/${repoName.toLowerCase()}`)
    .digest();
  const value = hash.readUInt32BE(0) & 0x7fffffff;
  return -(value || 1);
}

interface HtmlFallbackRepo {
  name: string;
  description: string | null;
  primaryLanguage: string | null;
  isFork: boolean;
  pushedAt: string;
}

async function fetchPublicProfileReposHtml(username: string): Promise<HtmlFallbackRepo[]> {
  const encodedUser = encodeURIComponent(username);
  const url = `https://github.com/${encodedUser}?tab=repositories&sort=pushed&_=${Date.now()}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        Accept: 'text/html',
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
        'User-Agent': 'charan-teja-portfolio-sync',
      },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const html = await res.text();
    const blocks = html.split(/<li[^>]*itemprop="owns"[^>]*>/i).slice(1);
    const parsed: HtmlFallbackRepo[] = [];
    const seen = new Set<string>();

    for (const block of blocks) {
      const nameMatch = block.match(/itemprop="name codeRepository"[^>]*>\s*([^<\s]+)\s*<\/a>/i);
      const name = nameMatch?.[1]?.trim();
      if (!name || !/^[A-Za-z0-9._-]{1,100}$/.test(name)) continue;
      const lower = name.toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);

      const descRaw = block.match(/itemprop="description"[^>]*>([\s\S]*?)<\/p>/i)?.[1];
      const description = descRaw
        ? decodeHtmlEntities(descRaw.replace(/<[^>]+>/g, '')) || null
        : null;

      const langRaw = block.match(/itemprop="programmingLanguage">([^<]+)<\/span>/i)?.[1];
      const primaryLanguage = langRaw ? decodeHtmlEntities(langRaw) || null : null;

      const timeRaw = block.match(/<relative-time[^>]*datetime="([^"]+)"/i)?.[1];
      const pushedAt =
        timeRaw && !Number.isNaN(Date.parse(timeRaw)) ? timeRaw : new Date().toISOString();

      const isFork = /Forked from/i.test(block);

      parsed.push({ name, description, primaryLanguage, isFork, pushedAt });
    }

    return parsed;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function syncViaPublicProfileFallback(username: string): Promise<GithubPortfolioResponse | null> {
  const htmlRepos = await fetchPublicProfileReposHtml(username);
  if (htmlRepos.length === 0) return null;

  const existingByName = new Map<string, GithubRepoRecord>();
  for (const existing of cachedResponse?.repositories ?? []) {
    existingByName.set(existing.name.toLowerCase(), existing);
  }

  const encodedUser = encodeURIComponent(username);
  // Pre-fetch README-declared Live Demo URLs via zero-quota raw.githubusercontent.com
  const rawDemoByName = new Map<string, string>();
  await Promise.all(
    htmlRepos
      .filter((item) => !item.isFork && !existingByName.get(item.name.toLowerCase())?.liveUrl)
      .slice(0, 8)
      .map(async (item) => {
        const md = await fetchRawReadmeMarkdown(username, item.name);
        if (!md) return;
        const demoUrl = extractReadmeDemoUrl(md);
        if (demoUrl) rawDemoByName.set(item.name.toLowerCase(), demoUrl);
      })
  );

  const mergedRepos: GithubRepoRecord[] = htmlRepos.map((item) => {
    const existing = existingByName.get(item.name.toLowerCase());
    const effectiveLangs =
      existing && existing.languages.length > 0
        ? existing.languages
        : item.primaryLanguage
        ? [item.primaryLanguage]
        : [];
    const effectiveLangBytes =
      existing && Object.keys(existing.languageBytes).length > 0
        ? existing.languageBytes
        : item.primaryLanguage
        ? { [item.primaryLanguage]: 1 }
        : {};
    const effectiveDesc = item.description ?? existing?.description ?? null;
    const isNewerPush =
      !existing || (Date.parse(item.pushedAt) || 0) > (Date.parse(existing.pushedAt) || 0);
    const cachedReadme = existing ? readmeCache.get(existing.id) : undefined;
    const category = classifyProjectCategory({
      name: item.name,
      description: effectiveDesc,
      topics: existing?.topics ?? [],
      languages: effectiveLangs,
      primaryLanguage: item.primaryLanguage ?? existing?.primaryLanguage ?? null,
      isFork: item.isFork,
      readmeText: cachedReadme?.plainText,
    });

    return {
      id: existing?.id ?? makeFallbackRepoId(username, item.name),
      name: item.name,
      fullName: existing?.fullName ?? `${username}/${item.name}`,
      description: effectiveDesc,
      repoUrl:
        existing?.repoUrl ??
        `https://github.com/${encodedUser}/${encodeURIComponent(item.name)}`,
      homepageUrl: existing?.homepageUrl ?? null,
      liveUrl: existing?.liveUrl ?? rawDemoByName.get(item.name.toLowerCase()) ?? null,
      liveProvider:
        existing?.liveUrl
          ? existing.liveProvider
          : rawDemoByName.get(item.name.toLowerCase())
          ? classifyLiveProvider(rawDemoByName.get(item.name.toLowerCase())!)
          : null,
      primaryLanguage: item.primaryLanguage ?? existing?.primaryLanguage ?? null,
      languages: effectiveLangs,
      languageBytes: effectiveLangBytes,
      topics: existing?.topics ?? [],
      stars: existing?.stars ?? 0,
      forks: existing?.forks ?? 0,
      isFork: item.isFork,
      hasPages: existing?.hasPages ?? false,
      createdAt: existing?.createdAt ?? item.pushedAt,
      updatedAt: isNewerPush ? item.pushedAt : existing?.updatedAt ?? item.pushedAt,
      pushedAt: isNewerPush ? item.pushedAt : existing?.pushedAt ?? item.pushedAt,
      defaultBranch: existing?.defaultBranch ?? 'main',
      latestCommit: isNewerPush ? null : existing?.latestCommit ?? null,
      category,
    };
  });

  mergedRepos.sort((a, b) => {
    const tA = Date.parse(a.pushedAt || a.updatedAt) || 0;
    const tB = Date.parse(b.pushedAt || b.updatedAt) || 0;
    return tB - tA;
  });

  const skills = aggregateSkills(mergedRepos);
  const activity = buildActivitySummary(mergedRepos, cachedRawEvents);
  const profile: GithubProfileInfo | null = cachedResponse?.profile
    ? { ...cachedResponse.profile, publicRepos: mergedRepos.length }
    : {
        login: username,
        name: null,
        bio: null,
        avatarUrl: null,
        htmlUrl: `https://github.com/${encodedUser}`,
        publicRepos: mergedRepos.length,
        followers: 0,
        following: 0,
      };

  const resetMins =
    rateLimitResetMs > Date.now()
      ? Math.max(1, Math.ceil((rateLimitResetMs - Date.now()) / 60000))
      : null;

  const warning = resetMins
    ? `Synced public repository list directly while GitHub REST API quota resets (~${resetMins}m). Add GITHUB_TOKEN for uninterrupted commit & deployment tracking.`
    : 'Synced public repository list directly while GitHub REST API quota recovers.';

  const response: GithubPortfolioResponse = {
    profile,
    repositories: mergedRepos,
    skills,
    activity,
    syncedAt: new Date().toISOString(),
    source: 'stale-cache',
    rateLimitRemaining: 0,
    hasToken: Boolean(process.env.GITHUB_TOKEN?.trim()),
    warning,
  };

  cachedResponse = response;
  lastSuccessfulSyncMs = Date.now();
  saveDiskCache();
  return response;
}

async function fetchGithubJson<T>(
  apiPath: string,
  options?: { etag?: string | null }
): Promise<{
  data: T | null;
  notModified: boolean;
  etag: string | null;
  linkHeader: string | null;
  rateLimitRemaining: number | null;
}> {
  const url = `https://api.github.com${apiPath}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const headers = getGithubHeaders();
    if (options?.etag) {
      headers['If-None-Match'] = options.etag;
    }

    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      headers,
      signal: controller.signal,
    });
    const remainingHeader = res.headers.get('x-ratelimit-remaining');
    const resetHeader = res.headers.get('x-ratelimit-reset');
    const rateLimitRemaining =
      remainingHeader !== null && /^\d+$/.test(remainingHeader)
        ? Number(remainingHeader)
        : null;
    if (resetHeader && /^\d+$/.test(resetHeader)) {
      const parsedResetMs = Number(resetHeader) * 1000;
      if (rateLimitRemaining === 0 && parsedResetMs > Date.now()) {
        rateLimitResetMs = parsedResetMs;
      }
    }
    const etag = res.headers.get('etag');
    const linkHeader = res.headers.get('link');

    if (res.status === 304) {
      return {
        data: null,
        notModified: true,
        etag: etag || options?.etag || null,
        linkHeader: null,
        rateLimitRemaining,
      };
    }

    if (!res.ok) {
      let detail = `GitHub API returned status ${res.status}.`;
      if (res.status === 403 && rateLimitRemaining === 0) {
        detail = 'GitHub API rate limit reached. Showing cached data until the quota resets.';
      } else if (res.status === 404) {
        detail = 'GitHub profile or resource was not found.';
      }
      throw new GithubFetchError(detail, res.status, rateLimitRemaining);
    }

    const data = (await res.json()) as T;
    return { data, notModified: false, etag, linkHeader, rateLimitRemaining };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchAllGithubRepos(
  encodedUser: string,
  etag: string | null
): Promise<{
  data: RawGithubRepo[] | null;
  notModified: boolean;
  etag: string | null;
  rateLimitRemaining: number | null;
}> {
  const firstPage = await fetchGithubJson<RawGithubRepo[]>(
    `/users/${encodedUser}/repos?per_page=100&sort=pushed&type=owner&page=1`,
    { etag }
  );

  if (firstPage.notModified || !Array.isArray(firstPage.data)) {
    return {
      data: firstPage.data,
      notModified: firstPage.notModified,
      etag: firstPage.etag,
      rateLimitRemaining: firstPage.rateLimitRemaining,
    };
  }

  const byId = new Map<number, RawGithubRepo>();
  for (const repo of firstPage.data) {
    byId.set(repo.id, repo);
  }

  let nextPage = parseNextLinkPage(firstPage.linkHeader);
  let remaining = firstPage.rateLimitRemaining;
  const maxPages = 20;

  while (nextPage !== null && nextPage <= maxPages) {
    if (!process.env.GITHUB_TOKEN?.trim() && remaining !== null && remaining <= 1) {
      break;
    }
    const pageRes = await fetchGithubJson<RawGithubRepo[]>(
      `/users/${encodedUser}/repos?per_page=100&sort=pushed&type=owner&page=${nextPage}`
    );
    if (pageRes.rateLimitRemaining !== null) {
      remaining = pageRes.rateLimitRemaining;
    }
    if (!Array.isArray(pageRes.data) || pageRes.data.length === 0) {
      break;
    }
    for (const repo of pageRes.data) {
      byId.set(repo.id, repo);
    }
    nextPage = parseNextLinkPage(pageRes.linkHeader);
  }

  return {
    data: Array.from(byId.values()),
    notModified: false,
    etag: firstPage.etag,
    rateLimitRemaining: remaining,
  };
}

async function fetchDeploymentLiveUrl(
  owner: string,
  repoName: string
): Promise<{ url: string | null; rateLimitRemaining: number | null }> {
  const encodedOwner = encodeURIComponent(owner);
  const encodedRepo = encodeURIComponent(repoName);
  try {
    const depsRes = await fetchGithubJson<RawGithubDeployment[]>(
      `/repos/${encodedOwner}/${encodedRepo}/deployments?per_page=5`
    );
    let remaining = depsRes.rateLimitRemaining;

    if (!Array.isArray(depsRes.data) || depsRes.data.length === 0) {
      return { url: null, rateLimitRemaining: remaining };
    }

    for (const dep of depsRes.data.slice(0, 3)) {
      if (!dep.statuses_url || !dep.statuses_url.startsWith('https://api.github.com/')) {
        continue;
      }
      const statusPath = dep.statuses_url.slice('https://api.github.com'.length);
      const statusRes = await fetchGithubJson<RawGithubDeploymentStatus[]>(
        `${statusPath}?per_page=5`
      );
      if (statusRes.rateLimitRemaining !== null) {
        remaining = statusRes.rateLimitRemaining;
      }
      if (!Array.isArray(statusRes.data)) continue;

      const success = statusRes.data.find((s) => s.state === 'success');
      const liveCandidate = normalizeCandidateHomepage(
        success?.environment_url || success?.target_url
      );
      if (liveCandidate) {
        return { url: liveCandidate, rateLimitRemaining: remaining };
      }
    }

    return { url: null, rateLimitRemaining: remaining };
  } catch {
    return { url: null, rateLimitRemaining: null };
  }
}

async function fetchRepoDetails(
  owner: string,
  repo: RawGithubRepo,
  hasToken: boolean,
  remainingRef: { value: number | null }
): Promise<RepoDetailCacheEntry> {
  const cached = repoDetailCache.get(repo.id);
  const normalizedHomepage = normalizeCandidateHomepage(repo.homepage);

  if (
    cached &&
    cached.pushedAt === repo.pushed_at &&
    cached.updatedAt === repo.updated_at &&
    cached.homepage === normalizedHomepage &&
    cached.hasPages === repo.has_pages
  ) {
    return cached;
  }

  const encodedOwner = encodeURIComponent(owner);
  const encodedRepo = encodeURIComponent(repo.name);
  let languageBytes: Record<string, number> =
    cached?.languageBytes && Object.keys(cached.languageBytes).length > 0
      ? { ...cached.languageBytes }
      : repo.language
      ? { [repo.language]: 1 }
      : {};
  let latestCommit: GithubCommitInfo | null = cached?.latestCommit ?? null;
  let deploymentLiveUrl: string | null = cached?.deploymentLiveUrl ?? null;
  let readmeDemoUrl: string | null =
    readmeCache.get(repo.id)?.demoUrl ?? cached?.readmeDemoUrl ?? null;

  const canSpendDetailQuota =
    hasToken || remainingRef.value === null || remainingRef.value > 4;

  if (canSpendDetailQuota) {
    const tasks: Array<Promise<void>> = [];

    tasks.push(
      fetchGithubJson<Record<string, number>>(
        `/repos/${encodedOwner}/${encodedRepo}/languages`
      )
        .then((res) => {
          if (res.rateLimitRemaining !== null) remainingRef.value = res.rateLimitRemaining;
          if (res.data && typeof res.data === 'object') {
            const validEntries: Record<string, number> = {};
            for (const [lang, bytes] of Object.entries(res.data)) {
              if (typeof bytes === 'number' && Number.isFinite(bytes) && bytes > 0) {
                validEntries[lang] = bytes;
              }
            }
            if (Object.keys(validEntries).length > 0) {
              languageBytes = validEntries;
            }
          }
        })
        .catch(() => {})
    );

    tasks.push(
      fetchGithubJson<RawGithubCommit[]>(
        `/repos/${encodedOwner}/${encodedRepo}/commits?per_page=1`
      )
        .then((res) => {
          if (res.rateLimitRemaining !== null) remainingRef.value = res.rateLimitRemaining;
          const first = Array.isArray(res.data) ? res.data[0] : undefined;
          if (first && typeof first.sha === 'string') {
            const rawMsg = (first.commit?.message || '').split('\n')[0].trim();
            const commitDate =
              first.commit?.author?.date ||
              first.commit?.committer?.date ||
              repo.pushed_at;
            latestCommit = {
              sha: first.sha.slice(0, 7),
              message: rawMsg.slice(0, 140),
              date: commitDate,
              url: isSafeHttpUrl(first.html_url) ? first.html_url : null,
            };
          }
        })
        .catch(() => {})
    );

    if (!normalizedHomepage && !repo.fork) {
      tasks.push(
        fetchDeploymentLiveUrl(owner, repo.name)
          .then((dep) => {
            if (dep.rateLimitRemaining !== null) remainingRef.value = dep.rateLimitRemaining;
            deploymentLiveUrl = dep.url;
          })
          .catch(() => {})
      );

      // Extract explicitly labeled Vercel/Netlify/GitHub Pages Live Demo URL from real README
      const existingReadme = readmeCache.get(repo.id);
      if (!existingReadme || existingReadme.pushedAt !== repo.pushed_at) {
        tasks.push(
          fetchGithubJson<RawGithubReadme>(
            `/repos/${encodedOwner}/${encodedRepo}/readme`
          )
            .then((res) => {
              if (res.rateLimitRemaining !== null) remainingRef.value = res.rateLimitRemaining;
              const rawContent = res.data?.content;
              if (!rawContent || res.data?.encoding !== 'base64') return;
              const decoded = Buffer.from(rawContent.replace(/\s+/g, ''), 'base64').toString('utf-8');
              const demoUrl = extractReadmeDemoUrl(decoded);
              if (demoUrl) readmeDemoUrl = demoUrl;
              const parsed = parseReadmePlainText(decoded);
              readmeCache.set(repo.id, {
                pushedAt: repo.pushed_at,
                plainText: parsed.plainText,
                demoUrl,
                response: {
                  repoName: repo.name,
                  title: parsed.title || repo.name,
                  excerpt: parsed.excerpt,
                  highlights: parsed.highlights,
                  readmeUrl: isSafeHttpUrl(res.data?.html_url)
                    ? res.data!.html_url!
                    : `${repo.html_url}#readme`,
                  updatedAt: repo.pushed_at,
                  category: classifyProjectCategory({
                    name: repo.name,
                    description: repo.description,
                    topics: Array.isArray(repo.topics) ? repo.topics : [],
                    languages: Object.keys(languageBytes),
                    primaryLanguage: repo.language,
                    isFork: Boolean(repo.fork),
                    readmeText: parsed.plainText,
                  }),
                  available: Boolean(parsed.excerpt || parsed.highlights.length > 0),
                },
              });
            })
            .catch(() => {})
        );
      }
    }

    await Promise.all(tasks);
  }

  const entry: RepoDetailCacheEntry = {
    pushedAt: repo.pushed_at,
    updatedAt: repo.updated_at,
    homepage: normalizedHomepage,
    hasPages: repo.has_pages,
    languageBytes,
    latestCommit,
    deploymentLiveUrl,
    readmeDemoUrl,
  };
  repoDetailCache.set(repo.id, entry);
  return entry;
}

function mapRawEvents(events: RawGithubEvent[] | null): GithubActivityEvent[] {
  if (!Array.isArray(events)) return [];
  const mapped: GithubActivityEvent[] = [];

  for (const ev of events) {
    if (mapped.length >= 8) break;
    const fullRepo = ev.repo?.name?.trim() || '';
    const shortRepo = fullRepo.includes('/') ? fullRepo.split('/')[1] : fullRepo;
    if (!shortRepo) continue;

    const repoUrl = fullRepo
      ? `https://github.com/${encodeURI(fullRepo)}`
      : null;
    const safeRepoUrl = isSafeHttpUrl(repoUrl) ? repoUrl : null;
    const createdAt = ev.created_at || new Date().toISOString();

    let type: GithubActivityEvent['type'] = 'Activity';
    let summary = '';

    switch (ev.type) {
      case 'PushEvent': {
        type = 'Push';
        const count = ev.payload?.commits?.length ?? 0;
        const msg = ev.payload?.commits?.[0]?.message?.split('\n')[0]?.trim();
        summary = msg
          ? `Pushed ${count > 1 ? `${count} commits: ` : ''}${msg.slice(0, 96)}`
          : `Pushed updates to ${shortRepo}`;
        break;
      }
      case 'CreateEvent': {
        if (ev.payload?.ref_type === 'repository') {
          type = 'New Repo';
          summary = `Created repository ${shortRepo}`;
        } else {
          type = 'Branch';
          summary = `Created ${ev.payload?.ref_type || 'branch'} ${ev.payload?.ref || ''}`.trim();
        }
        break;
      }
      case 'PullRequestEvent': {
        type = 'Pull Request';
        const action = ev.payload?.action || 'updated';
        const title = ev.payload?.pull_request?.title?.trim();
        summary = title ? `${action}: ${title.slice(0, 96)}` : `Pull request ${action}`;
        break;
      }
      case 'ReleaseEvent': {
        type = 'Release';
        const tag = ev.payload?.release?.tag_name || ev.payload?.release?.name || 'new release';
        summary = `Published ${tag}`;
        break;
      }
      case 'WatchEvent':
        type = 'Star';
        summary = `Starred ${shortRepo}`;
        break;
      case 'ForkEvent':
        type = 'Fork';
        summary = `Forked ${shortRepo}`;
        break;
      default:
        continue;
    }

    mapped.push({
      id: ev.id || `${ev.type}-${shortRepo}-${createdAt}`,
      type,
      repoName: shortRepo,
      repoUrl: safeRepoUrl,
      summary,
      createdAt,
    });
  }

  return mapped;
}

function aggregateSkills(repositories: GithubRepoRecord[]): GithubSkillRecord[] {
  const map = new Map<
    string,
    { name: string; kind: 'language' | 'topic'; repos: Set<string>; totalBytes: number }
  >();

  const register = (
    name: string,
    kind: 'language' | 'topic',
    repoName: string,
    bytes = 0
  ) => {
    const clean = name.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    const existing = map.get(key);
    if (existing) {
      existing.repos.add(repoName);
      existing.totalBytes += bytes;
    } else {
      map.set(key, {
        name: clean,
        kind,
        repos: new Set([repoName]),
        totalBytes: bytes,
      });
    }
  };

  for (const repo of repositories) {
    // Only count authored (non-fork) repos when tracking skills so accuracy is preserved
    if (repo.isFork) continue;

    for (const [lang, bytes] of Object.entries(repo.languageBytes)) {
      register(lang, 'language', repo.name, bytes);
    }
    if (repo.primaryLanguage && Object.keys(repo.languageBytes).length === 0) {
      register(repo.primaryLanguage, 'language', repo.name, 0);
    }
    for (const topic of repo.topics) {
      register(formatTopicLabel(topic), 'topic', repo.name, 0);
    }
  }

  return Array.from(map.values())
    .map((entry) => ({
      name: entry.name,
      kind: entry.kind,
      skillGroup: classifySkillGroup(entry.name, entry.kind),
      repoCount: entry.repos.size,
      totalBytes: entry.totalBytes,
      repositories: Array.from(entry.repos).sort(),
    }))
    .sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'language' ? -1 : 1;
      if (b.repoCount !== a.repoCount) return b.repoCount - a.repoCount;
      return b.totalBytes - a.totalBytes;
    });
}

function buildActivitySummary(
  repositories: GithubRepoRecord[],
  rawEvents: RawGithubEvent[] | null
): GithubActivitySummary {
  const originalRepos = repositories.filter((r) => !r.isFork);
  const forkRepos = repositories.filter((r) => r.isFork);
  const totalStars = repositories.reduce((sum, r) => sum + r.stars, 0);
  const totalForks = repositories.reduce((sum, r) => sum + r.forks, 0);

  // Language byte totals across authored (non-fork) repositories
  const langTotals = new Map<string, { bytes: number; repos: Set<string> }>();
  for (const repo of originalRepos) {
    for (const [lang, bytes] of Object.entries(repo.languageBytes)) {
      const existing = langTotals.get(lang);
      if (existing) {
        existing.bytes += bytes;
        existing.repos.add(repo.name);
      } else {
        langTotals.set(lang, { bytes, repos: new Set([repo.name]) });
      }
    }
  }

  const grandTotalBytes = Array.from(langTotals.values()).reduce((sum, v) => sum + v.bytes, 0);
  const topLanguages: GithubLanguageStat[] = Array.from(langTotals.entries())
    .map(([name, stat]) => ({
      name,
      bytes: stat.bytes,
      sharePct:
        grandTotalBytes > 0 ? Math.max(1, Math.round((stat.bytes / grandTotalBytes) * 100)) : 0,
      repoCount: stat.repos.size,
    }))
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 6);

  const toRef = (repo: GithubRepoRecord, date: string) => ({
    id: repo.id,
    name: repo.name,
    repoUrl: repo.repoUrl,
    primaryLanguage: repo.primaryLanguage,
    category: repo.category,
    isFork: repo.isFork,
    date,
    liveUrl: repo.liveUrl,
  });

  const recentlyCreated = [...originalRepos]
    .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))
    .slice(0, 4)
    .map((r) => toRef(r, r.createdAt));

  const recentlyUpdated = [...originalRepos]
    .sort((a, b) => (Date.parse(b.pushedAt || b.updatedAt) || 0) - (Date.parse(a.pushedAt || a.updatedAt) || 0))
    .slice(0, 4)
    .map((r) => toRef(r, r.pushedAt || r.updatedAt));

  const recentCommits = originalRepos
    .filter((r) => r.latestCommit !== null)
    .sort((a, b) => {
      const tA = Date.parse(a.latestCommit?.date || a.pushedAt) || 0;
      const tB = Date.parse(b.latestCommit?.date || b.pushedAt) || 0;
      return tB - tA;
    })
    .slice(0, 5)
    .map((r) => ({
      repoName: r.name,
      repoUrl: r.repoUrl,
      sha: r.latestCommit!.sha,
      message: r.latestCommit!.message || 'Updates pushed to repository',
      date: r.latestCommit!.date || r.pushedAt,
      url: r.latestCommit!.url,
    }));

  return {
    totalPublicRepos: repositories.length,
    originalRepoCount: originalRepos.length,
    forkCount: forkRepos.length,
    totalStars,
    totalForks,
    topLanguages,
    recentlyCreated,
    recentlyUpdated,
    recentCommits,
    recentEvents: mapRawEvents(rawEvents),
  };
}

async function performSync(forceSecondary = false): Promise<GithubPortfolioResponse> {
  loadDiskCacheIfNeeded();
  const username = getGithubUsername();
  const encodedUser = encodeURIComponent(username);
  const hasToken = Boolean(process.env.GITHUB_TOKEN?.trim());
  const remainingRef: { value: number | null } = { value: null };

  // If unauthenticated REST quota is exhausted, check public profile HTML directly
  if (!hasToken && rateLimitResetMs > Date.now()) {
    const fallback = await syncViaPublicProfileFallback(username);
    if (fallback) return fallback;
  }

  // Always check ALL pages of /repos with conditional ETag first (304 costs zero quota and catches new pushes)
  const reposRes = await fetchAllGithubRepos(encodedUser, cachedReposEtag);

  if (reposRes.etag) cachedReposEtag = reposRes.etag;
  if (reposRes.rateLimitRemaining !== null) {
    remainingRef.value = reposRes.rateLimitRemaining;
    if (reposRes.rateLimitRemaining > 0) rateLimitResetMs = 0;
  }

  const shouldRefreshSecondary =
    forceSecondary ||
    !reposRes.notModified ||
    !cachedRawUser ||
    !cachedRawEvents ||
    Date.now() - lastSecondarySyncMs >= SECONDARY_METADATA_TTL_MS;

  if (!shouldRefreshSecondary && reposRes.notModified && cachedResponse && cachedRawRepos) {
    const refreshed: GithubPortfolioResponse = {
      ...cachedResponse,
      syncedAt: new Date().toISOString(),
      source: 'live',
      rateLimitRemaining: remainingRef.value ?? cachedResponse.rateLimitRemaining,
      hasToken,
      warning: null,
    };
    cachedResponse = refreshed;
    lastSuccessfulSyncMs = Date.now();
    saveDiskCache();
    return refreshed;
  }

  const [userRes, eventsRes] = await Promise.all([
    fetchGithubJson<RawGithubUser>(`/users/${encodedUser}`, { etag: cachedUserEtag }).catch(
      () => null
    ),
    fetchGithubJson<RawGithubEvent[]>(`/users/${encodedUser}/events/public?per_page=15`, {
      etag: cachedEventsEtag,
    }).catch(() => null),
  ]);

  lastSecondarySyncMs = Date.now();
  if (userRes?.etag) cachedUserEtag = userRes.etag;
  if (userRes?.data) cachedRawUser = userRes.data;
  if (eventsRes?.etag) cachedEventsEtag = eventsRes.etag;
  if (eventsRes && Array.isArray(eventsRes.data)) cachedRawEvents = eventsRes.data;

  // Zero-cost fast path: neither repo list nor events changed
  const eventsUnchanged = !eventsRes || eventsRes.notModified;
  if (reposRes.notModified && eventsUnchanged && cachedResponse && cachedRawRepos) {
    const refreshed: GithubPortfolioResponse = {
      ...cachedResponse,
      syncedAt: new Date().toISOString(),
      source: 'live',
      rateLimitRemaining: remainingRef.value ?? cachedResponse.rateLimitRemaining,
      hasToken,
      warning: null,
    };
    cachedResponse = refreshed;
    lastSuccessfulSyncMs = Date.now();
    saveDiskCache();
    return refreshed;
  }

  if (Array.isArray(reposRes.data)) {
    cachedRawRepos = reposRes.data;
  }

  const effectiveUser = userRes?.data ?? cachedRawUser;
  const profile: GithubProfileInfo | null = effectiveUser
    ? {
        login: effectiveUser.login,
        name: effectiveUser.name,
        bio: effectiveUser.bio,
        avatarUrl: isSafeHttpUrl(effectiveUser.avatar_url) ? effectiveUser.avatar_url : null,
        htmlUrl: isSafeHttpUrl(effectiveUser.html_url)
          ? effectiveUser.html_url
          : `https://github.com/${encodedUser}`,
        publicRepos: effectiveUser.public_repos,
        followers: effectiveUser.followers,
        following: effectiveUser.following,
      }
    : cachedResponse?.profile ?? null;

  const sourceRepos = Array.isArray(reposRes.data) ? reposRes.data : cachedRawRepos ?? [];
  const rawRepos = sourceRepos.filter((r) => !r.private && !r.archived);

  // Reconcile caches strictly by immutable numeric GitHub repo ID (prunes deleted/private/archived)
  const activeIds = new Set(rawRepos.map((r) => r.id));
  for (const cachedId of repoDetailCache.keys()) {
    if (!activeIds.has(cachedId)) repoDetailCache.delete(cachedId);
  }
  for (const cachedId of readmeCache.keys()) {
    if (!activeIds.has(cachedId)) readmeCache.delete(cachedId);
  }

  // Sort newest push activity first
  rawRepos.sort((a, b) => {
    const tA = Date.parse(a.pushed_at || a.updated_at || '') || 0;
    const tB = Date.parse(b.pushed_at || b.updated_at || '') || 0;
    return tB - tA;
  });

  const detailBudget = hasToken ? rawRepos.length : Math.min(rawRepos.length, MAX_UNAUTH_DETAIL_REPOS);
  const repositories: GithubRepoRecord[] = [];

  for (let i = 0; i < rawRepos.length; i++) {
    const repo = rawRepos[i];
    const shouldFetchDetail = i < detailBudget && !repo.fork;
    const detail = shouldFetchDetail
      ? await fetchRepoDetails(username, repo, hasToken, remainingRef)
      : repoDetailCache.get(repo.id) ?? {
          pushedAt: repo.pushed_at,
          updatedAt: repo.updated_at,
          homepage: normalizeCandidateHomepage(repo.homepage),
          hasPages: repo.has_pages,
          languageBytes: repo.language ? { [repo.language]: 1 } : {},
          latestCommit: null,
          deploymentLiveUrl: null,
        };

    const pagesUrl = buildGithubPagesUrl(username, repo.name, repo.has_pages);
    const readmeDemoUrl = readmeCache.get(repo.id)?.demoUrl ?? detail.readmeDemoUrl ?? null;
    const liveUrl = detail.homepage || detail.deploymentLiveUrl || pagesUrl || readmeDemoUrl || null;
    const liveProvider = liveUrl ? classifyLiveProvider(liveUrl) : null;

    const sortedLangs = Object.entries(detail.languageBytes)
      .sort((a, b) => b[1] - a[1])
      .map(([lang]) => lang);

    if (sortedLangs.length === 0 && repo.language) {
      sortedLangs.push(repo.language);
    }

    const topics = Array.isArray(repo.topics)
      ? repo.topics.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      : [];

    const cachedReadme = readmeCache.get(repo.id);
    const category = classifyProjectCategory({
      name: repo.name,
      description: repo.description,
      topics,
      languages: sortedLangs,
      primaryLanguage: repo.language,
      isFork: Boolean(repo.fork),
      readmeText: cachedReadme?.plainText,
    });

    repositories.push({
      id: repo.id,
      name: repo.name,
      fullName: repo.full_name,
      description: repo.description ? repo.description.trim() : null,
      repoUrl: isSafeHttpUrl(repo.html_url)
        ? repo.html_url
        : `https://github.com/${encodedUser}/${encodeURIComponent(repo.name)}`,
      homepageUrl: detail.homepage,
      liveUrl,
      liveProvider,
      primaryLanguage: repo.language,
      languages: sortedLangs,
      languageBytes: detail.languageBytes,
      topics,
      stars: Number.isFinite(repo.stargazers_count) ? repo.stargazers_count : 0,
      forks: Number.isFinite(repo.forks_count) ? repo.forks_count : 0,
      isFork: Boolean(repo.fork),
      hasPages: Boolean(repo.has_pages),
      createdAt: repo.created_at,
      updatedAt: repo.updated_at,
      pushedAt: repo.pushed_at,
      defaultBranch: repo.default_branch || 'main',
      latestCommit: detail.latestCommit,
      category,
    });
  }

  const skills = aggregateSkills(repositories);
  const activity = buildActivitySummary(repositories, cachedRawEvents);

  const response: GithubPortfolioResponse = {
    profile,
    repositories,
    skills,
    activity,
    syncedAt: new Date().toISOString(),
    source: 'live',
    rateLimitRemaining: remainingRef.value,
    hasToken,
    warning: null,
  };

  cachedResponse = response;
  lastSuccessfulSyncMs = Date.now();
  saveDiskCache();
  return response;
}

export async function getGithubPortfolioData(options?: {
  forceRefresh?: boolean;
  bypassCooldown?: boolean;
}): Promise<GithubPortfolioResponse> {
  loadDiskCacheIfNeeded();
  const now = Date.now();
  const force = Boolean(options?.forceRefresh);
  const bypassCooldown = Boolean(options?.bypassCooldown);

  if (
    force &&
    !bypassCooldown &&
    now - lastManualRefreshMs < MIN_MANUAL_REFRESH_COOLDOWN_MS &&
    cachedResponse
  ) {
    return {
      ...cachedResponse,
      source: 'cache',
      warning: 'Recently synced. Please wait a moment before refreshing again.',
    };
  }

  if (!force && cachedResponse && now - lastSuccessfulSyncMs < CACHE_TTL_MS) {
    return { ...cachedResponse, source: 'cache', warning: null };
  }

  if (force) {
    lastManualRefreshMs = now;
  }

  if (!inFlightSync) {
    inFlightSync = performSync(force).finally(() => {
      inFlightSync = null;
    });
  }

  try {
    return await inFlightSync;
  } catch (err) {
    const fallback = await syncViaPublicProfileFallback(getGithubUsername());
    if (fallback) {
      return fallback;
    }
    const message =
      err instanceof Error ? err.message : 'Unable to reach the GitHub API right now.';
    if (cachedResponse) {
      return {
        ...cachedResponse,
        source: 'stale-cache',
        warning: message,
      };
    }
    throw err;
  }
}

async function fetchRawReadmeMarkdown(
  owner: string,
  repoName: string,
  branch = 'HEAD'
): Promise<string | null> {
  const safeOwner = encodeURIComponent(owner);
  const safeRepo = encodeURIComponent(repoName);
  const safeBranch = encodeURIComponent(branch);
  const candidates = [`README.md`, `readme.md`, `Readme.md`];

  for (const filename of candidates) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(
        `https://raw.githubusercontent.com/${safeOwner}/${safeRepo}/${safeBranch}/${filename}`,
        {
          method: 'GET',
          cache: 'no-store',
          headers: { 'User-Agent': 'charan-teja-portfolio-sync' },
          signal: controller.signal,
        }
      );
      if (res.ok) {
        const text = await res.text();
        if (text && text.trim().length > 0) return text;
      }
      if (res.status === 404) continue;
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }
  return null;
}

/**
 * Fetches & caches a safe plain-text README excerpt for a synced public repository.
 * Strictly validates the requested repo name against the live synced repository list.
 */
export async function getGithubReadme(repoName: string): Promise<GithubReadmeResponse> {
  const portfolio = await getGithubPortfolioData();
  const cleanTarget = repoName.trim().toLowerCase();
  const matchedRepo = portfolio.repositories.find(
    (r) => r.name.toLowerCase() === cleanTarget
  );

  if (!matchedRepo) {
    throw new GithubFetchError('Repository not found in synced public profile.', 404, null);
  }

  const cached = readmeCache.get(matchedRepo.id);
  if (cached && cached.pushedAt === matchedRepo.pushedAt) {
    return cached.response;
  }

  const username = getGithubUsername();
  try {
    const res = await fetchGithubJson<RawGithubReadme>(
      `/repos/${encodeURIComponent(username)}/${encodeURIComponent(matchedRepo.name)}/readme`
    );

    const rawContent = res.data?.content;
    if (!rawContent || res.data?.encoding !== 'base64') {
      const empty: GithubReadmeResponse = {
        repoName: matchedRepo.name,
        title: matchedRepo.name,
        excerpt: '',
        highlights: [],
        readmeUrl: isSafeHttpUrl(res.data?.html_url) ? res.data!.html_url! : null,
        updatedAt: matchedRepo.pushedAt,
        category: matchedRepo.category,
        available: false,
      };
      readmeCache.set(matchedRepo.id, { pushedAt: matchedRepo.pushedAt, plainText: '', response: empty });
      return empty;
    }

    const decoded = Buffer.from(rawContent.replace(/\s+/g, ''), 'base64').toString('utf-8');
    const demoUrl = extractReadmeDemoUrl(decoded);
    const parsed = parseReadmePlainText(decoded);
    const refinedCategory = classifyProjectCategory({
      name: matchedRepo.name,
      description: matchedRepo.description,
      topics: matchedRepo.topics,
      languages: matchedRepo.languages,
      primaryLanguage: matchedRepo.primaryLanguage,
      isFork: matchedRepo.isFork,
      readmeText: parsed.plainText,
    });

    const response: GithubReadmeResponse = {
      repoName: matchedRepo.name,
      title: parsed.title || matchedRepo.name,
      excerpt: parsed.excerpt,
      highlights: parsed.highlights,
      readmeUrl: isSafeHttpUrl(res.data?.html_url)
        ? res.data!.html_url!
        : `${matchedRepo.repoUrl}#readme`,
      updatedAt: matchedRepo.pushedAt,
      category: refinedCategory,
      available: Boolean(parsed.excerpt || parsed.highlights.length > 0),
    };

    readmeCache.set(matchedRepo.id, {
      pushedAt: matchedRepo.pushedAt,
      plainText: parsed.plainText,
      demoUrl,
      response,
    });

    // Update cached repo classification & README-verified demo URL in place
    if (
      cachedResponse &&
      (refinedCategory !== matchedRepo.category || (!matchedRepo.liveUrl && demoUrl))
    ) {
      cachedResponse = {
        ...cachedResponse,
        repositories: cachedResponse.repositories.map((r) =>
          r.id === matchedRepo.id
            ? {
                ...r,
                category: refinedCategory,
                liveUrl: r.liveUrl || demoUrl || null,
                liveProvider: r.liveUrl
                  ? r.liveProvider
                  : demoUrl
                  ? classifyLiveProvider(demoUrl)
                  : null,
              }
            : r
        ),
      };
      saveDiskCache();
    }

    return response;
  } catch (err) {
    if (err instanceof GithubFetchError && err.status === 404) {
      const missing: GithubReadmeResponse = {
        repoName: matchedRepo.name,
        title: matchedRepo.name,
        excerpt: '',
        highlights: [],
        readmeUrl: null,
        updatedAt: matchedRepo.pushedAt,
        category: matchedRepo.category,
        available: false,
      };
      readmeCache.set(matchedRepo.id, {
        pushedAt: matchedRepo.pushedAt,
        plainText: '',
        response: missing,
      });
      return missing;
    }

    // Zero-quota fallback via raw.githubusercontent.com when REST API is rate-limited
    const rawMd = await fetchRawReadmeMarkdown(username, matchedRepo.name, matchedRepo.defaultBranch || 'HEAD');
    if (rawMd) {
      const demoUrl = extractReadmeDemoUrl(rawMd);
      const parsed = parseReadmePlainText(rawMd);
      const refinedCategory = classifyProjectCategory({
        name: matchedRepo.name,
        description: matchedRepo.description,
        topics: matchedRepo.topics,
        languages: matchedRepo.languages,
        primaryLanguage: matchedRepo.primaryLanguage,
        isFork: matchedRepo.isFork,
        readmeText: parsed.plainText,
      });
      const fallbackResponse: GithubReadmeResponse = {
        repoName: matchedRepo.name,
        title: parsed.title || matchedRepo.name,
        excerpt: parsed.excerpt,
        highlights: parsed.highlights,
        readmeUrl: `${matchedRepo.repoUrl}#readme`,
        updatedAt: matchedRepo.pushedAt,
        category: refinedCategory,
        available: Boolean(parsed.excerpt || parsed.highlights.length > 0),
      };
      readmeCache.set(matchedRepo.id, {
        pushedAt: matchedRepo.pushedAt,
        plainText: parsed.plainText,
        demoUrl,
        response: fallbackResponse,
      });
      if (
        cachedResponse &&
        (refinedCategory !== matchedRepo.category || (!matchedRepo.liveUrl && demoUrl))
      ) {
        cachedResponse = {
          ...cachedResponse,
          repositories: cachedResponse.repositories.map((r) =>
            r.id === matchedRepo.id
              ? {
                  ...r,
                  category: refinedCategory,
                  liveUrl: r.liveUrl || demoUrl || null,
                  liveProvider: r.liveUrl
                    ? r.liveProvider
                    : demoUrl
                    ? classifyLiveProvider(demoUrl)
                    : null,
                }
              : r
          ),
        };
        saveDiskCache();
      }
      return fallbackResponse;
    }

    if (cached) {
      return cached.response;
    }
    throw err;
  }
}

export function invalidateGithubCache(): void {
  lastSuccessfulSyncMs = 0;
  lastSecondarySyncMs = 0;
  lastManualRefreshMs = 0;
  cachedReposEtag = null;
  cachedUserEtag = null;
  cachedEventsEtag = null;
}

export function verifyGithubWebhookSignature(
  rawBody: Buffer | undefined,
  signatureHeader: string | undefined
): boolean {
  const secret = process.env.GITHUB_WEBHOOK_SECRET?.trim();
  if (!secret || !rawBody || !signatureHeader) return false;
  if (!signatureHeader.startsWith('sha256=')) return false;

  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex');
  const providedHex = signatureHeader.slice('sha256='.length).trim();

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const providedBuf = Buffer.from(providedHex, 'hex');
  if (expectedBuf.length !== providedBuf.length || expectedBuf.length === 0) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export function startGithubPeriodicSync(): void {
  if (syncTimer) return;

  getGithubPortfolioData().catch((err) => {
    console.warn('Initial GitHub sync deferred:', err instanceof Error ? err.message : err);
  });

  syncTimer = setInterval(() => {
    getGithubPortfolioData({ forceRefresh: false }).catch((err) => {
      console.warn('Periodic GitHub sync failed:', err instanceof Error ? err.message : err);
    });
  }, BACKGROUND_SYNC_INTERVAL_MS);

  syncTimer.unref?.();
}
