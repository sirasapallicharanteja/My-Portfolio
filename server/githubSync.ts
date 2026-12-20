import crypto from 'crypto';
import type {
  GithubCommitInfo,
  GithubPortfolioResponse,
  GithubProfileInfo,
  GithubRepoRecord,
  GithubSkillRecord,
  LiveProvider,
} from '../src/types/github.js';

const DEFAULT_GITHUB_USERNAME = 'sirasapallicharanteja';
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const BACKGROUND_SYNC_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes
const MIN_MANUAL_REFRESH_COOLDOWN_MS = 15 * 1000; // 15 seconds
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

  // Handle homepage values saved without protocol (e.g., "my-app.vercel.app")
  const candidate =
    trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? trimmed
      : trimmed.includes('.') && !trimmed.includes(' ')
      ? `https://${trimmed}`
      : trimmed;

  if (!isSafeHttpUrl(candidate)) return null;
  try {
    const parsed = new URL(candidate);
    // Do not treat the GitHub repository URL itself as a live website deployment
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
    vercel: 'Vercel',
    netlify: 'Netlify',
    docker: 'Docker',
    postgresql: 'PostgreSQL',
    mongodb: 'MongoDB',
    firebase: 'Firebase',
    supabase: 'Supabase',
    machinelearning: 'Machine Learning',
    'machine-learning': 'Machine Learning',
    'deep-learning': 'Deep Learning',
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
let lastSuccessfulSyncMs = 0;
let lastManualRefreshMs = 0;
let inFlightSync: Promise<GithubPortfolioResponse> | null = null;
let syncTimer: NodeJS.Timeout | null = null;
const repoDetailCache = new Map<number, RepoDetailCacheEntry>();

async function fetchGithubJson<T>(
  apiPath: string
): Promise<{ data: T; rateLimitRemaining: number | null }> {
  const url = `https://api.github.com${apiPath}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: getGithubHeaders(),
      signal: controller.signal,
    });
    const remainingHeader = res.headers.get('x-ratelimit-remaining');
    const rateLimitRemaining =
      remainingHeader !== null && /^\d+$/.test(remainingHeader)
        ? Number(remainingHeader)
        : null;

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
    return { data, rateLimitRemaining };
  } finally {
    clearTimeout(timeout);
  }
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

    // Check latest deployment statuses for real production URLs (Vercel/Netlify/GitHub Pages)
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
  let languageBytes: Record<string, number> = repo.language ? { [repo.language]: 1 } : {};
  let latestCommit: GithubCommitInfo | null = null;
  let deploymentLiveUrl: string | null = cached?.deploymentLiveUrl ?? null;

  const canSpendDetailQuota =
    hasToken || remainingRef.value === null || remainingRef.value > 12;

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
  };
  repoDetailCache.set(repo.id, entry);
  return entry;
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
    // Only count authored (non-fork) repos when computing skill usage so skills stay accurate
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

async function performSync(): Promise<GithubPortfolioResponse> {
  const username = getGithubUsername();
  const encodedUser = encodeURIComponent(username);
  const hasToken = Boolean(process.env.GITHUB_TOKEN?.trim());
  const remainingRef: { value: number | null } = { value: null };

  const [userRes, reposRes] = await Promise.all([
    fetchGithubJson<RawGithubUser>(`/users/${encodedUser}`).catch(() => null),
    fetchGithubJson<RawGithubRepo[]>(
      `/users/${encodedUser}/repos?per_page=100&sort=updated&type=owner`
    ),
  ]);

  if (reposRes.rateLimitRemaining !== null) {
    remainingRef.value = reposRes.rateLimitRemaining;
  }

  const profile: GithubProfileInfo | null = userRes?.data
    ? {
        login: userRes.data.login,
        name: userRes.data.name,
        bio: userRes.data.bio,
        avatarUrl: isSafeHttpUrl(userRes.data.avatar_url) ? userRes.data.avatar_url : null,
        htmlUrl: isSafeHttpUrl(userRes.data.html_url)
          ? userRes.data.html_url
          : `https://github.com/${encodedUser}`,
        publicRepos: userRes.data.public_repos,
        followers: userRes.data.followers,
        following: userRes.data.following,
      }
    : cachedResponse?.profile ?? null;

  const rawRepos = Array.isArray(reposRes.data)
    ? reposRes.data.filter((r) => !r.private && !r.archived)
    : [];

  // Sort newest activity first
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
    const liveUrl = detail.homepage || detail.deploymentLiveUrl || pagesUrl || null;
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
    });
  }

  const skills = aggregateSkills(repositories);
  const response: GithubPortfolioResponse = {
    profile,
    repositories,
    skills,
    syncedAt: new Date().toISOString(),
    source: 'live',
    rateLimitRemaining: remainingRef.value,
    hasToken,
    warning: null,
  };

  cachedResponse = response;
  lastSuccessfulSyncMs = Date.now();
  return response;
}

export async function getGithubPortfolioData(options?: {
  forceRefresh?: boolean;
}): Promise<GithubPortfolioResponse> {
  const now = Date.now();
  const force = Boolean(options?.forceRefresh);

  if (force && now - lastManualRefreshMs < MIN_MANUAL_REFRESH_COOLDOWN_MS && cachedResponse) {
    return {
      ...cachedResponse,
      source: 'cache',
      warning: 'Recently synced. Please wait a few seconds before refreshing again.',
    };
  }

  if (!force && cachedResponse && now - lastSuccessfulSyncMs < CACHE_TTL_MS) {
    return { ...cachedResponse, source: 'cache', warning: null };
  }

  if (force) {
    lastManualRefreshMs = now;
  }

  if (!inFlightSync) {
    inFlightSync = performSync().finally(() => {
      inFlightSync = null;
    });
  }

  try {
    return await inFlightSync;
  } catch (err) {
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

export function invalidateGithubCache(): void {
  lastSuccessfulSyncMs = 0;
  lastManualRefreshMs = 0;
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

  // Warm cache on boot without blocking server startup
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
