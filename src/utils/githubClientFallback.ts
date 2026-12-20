import type {
  GithubActivitySummary,
  GithubLanguageStat,
  GithubPortfolioResponse,
  GithubReadmeResponse,
  GithubRepoRecord,
  GithubSkillRecord,
  LiveProvider,
  ProjectCategory,
  SkillGroup,
} from '../types/github';

const GITHUB_USERNAME = 'sirasapallicharanteja';
const MAX_PAGES = 20;

interface RawClientRepo {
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

interface RawClientUser {
  login: string;
  name: string | null;
  bio: string | null;
  avatar_url: string;
  html_url: string;
  public_repos: number;
  followers: number;
  following: number;
}

interface RawClientReadme {
  content?: string;
  encoding?: string;
  html_url?: string;
}

function isSafeHttpUrl(rawUrl: string | null | undefined): rawUrl is string {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function normalizeHomepage(rawUrl: string | null | undefined): string | null {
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

function classifyProvider(url: string): LiveProvider {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.endsWith('.vercel.app')) return 'Vercel';
    if (host.endsWith('.netlify.app')) return 'Netlify';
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

function extractReadmeDemoUrl(markdown: string): string | null {
  if (!markdown) return null;
  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (
      !/(live\s*demo|live\s*url|live\s*site|deployment|deployed\s*at|preview\s*link|\bdemo\s*:)/i.test(
        line
      )
    ) {
      continue;
    }
    const matches = line.match(/https?:\/\/[^\s)>\]"'`]+/gi) ?? [];
    for (const candidate of matches) {
      const cleaned = candidate.replace(/[.,;:*_]+$/, '');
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

function decodeBase64Utf8(rawBase64: string): string {
  const binary = atob(rawBase64.replace(/\s+/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

function parseReadmePlainText(markdown: string): {
  title: string;
  excerpt: string;
  highlights: string[];
} {
  const cleaned = markdown
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ');

  let title = '';
  const paragraphs: string[] = [];
  const highlights: string[] = [];

  for (const rawLine of cleaned.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (/^!\[.*\]\(.*\)$/.test(trimmed) || /^\[!\[/.test(trimmed)) continue;
    if (/^[-*_]{3,}$/.test(trimmed) || /^\|.*\|$/.test(trimmed)) continue;

    const cleanLine = trimmed
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/(\*\*|__|\*|_)/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleanLine) continue;

    const heading = cleanLine.match(/^#{1,6}\s+(.+)$/);
    if (heading) {
      if (!title && trimmed.startsWith('# ')) title = heading[1].trim().slice(0, 80);
      continue;
    }

    const bullet = cleanLine.match(/^[-*+]\s+(.+)$/);
    if (bullet) {
      const text = bullet[1].trim();
      if (text.length >= 12 && highlights.length < 4) highlights.push(text.slice(0, 140));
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
  return { title, excerpt, highlights };
}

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
  if (/^(ai|ml|llm|llms|nlp|rag|yolo|opencv|pytorch|tensorflow|machine learning|deep learning|data science|data analysis)/.test(n)) {
    return 'AI and Machine Learning';
  }
  if (/^(react|next|vue|svelte|tailwind|css|html|frontend|web|ui|ux|three|webgl|vite)/.test(n)) {
    return 'Frontend Development';
  }
  if (/^(node|express|fastapi|flask|django|backend|api|postgres|mysql|mongo|firebase|supabase)/.test(n)) {
    return 'Backend Development';
  }
  return 'Developer Tools';
}

function classifyProjectCategory(params: {
  name: string;
  description: string | null;
  topics: string[];
  primaryLanguage: string | null;
  isFork: boolean;
}): ProjectCategory {
  const nameAndTopics = `${params.name} ${params.topics.join(' ')}`.toLowerCase();
  const text = `${nameAndTopics} ${params.description ?? ''}`.toLowerCase();
  const lang = (params.primaryLanguage ?? '').toLowerCase();

  if (/\b(portfolio|personal[-_ ]site|website|web[-_ ]app|frontend|landing[-_ ]page)\b/.test(nameAndTopics)) {
    return 'Web Development';
  }
  const mlPattern = /\b(machine[-_ ]learning|deep[-_ ]learning|yolo|object[-_ ]detection|classifier|sklearn|pytorch|tensorflow|keras|neural[-_ ]network|opencv)\b/;
  const aiPattern = /\b(llm|llms|rag|transformer|genai|gemini|openai|anthropic|agent|langchain|langgraph|artificial[-_ ]intelligence|chatbot)\b/;
  const dataPattern = /\b(data[-_ ]analysis|data[-_ ]science|dataset|analytics|pandas|numpy|matplotlib|jupyter|notebook)\b/;
  const openSourcePattern = /\b(open[-_ ]source|awesome|community|wall)\b/;

  if (mlPattern.test(nameAndTopics)) return 'Machine Learning';
  if (aiPattern.test(nameAndTopics)) return 'Artificial Intelligence';
  if (dataPattern.test(nameAndTopics)) return 'Data Analysis';
  if (params.isFork && openSourcePattern.test(nameAndTopics)) return 'Open Source';

  if (mlPattern.test(text)) return 'Machine Learning';
  if (aiPattern.test(text)) return 'Artificial Intelligence';
  if (dataPattern.test(text)) return 'Data Analysis';
  if (params.isFork && openSourcePattern.test(text)) return 'Open Source';

  if (['html', 'css', 'typescript', 'javascript', 'vue', 'svelte', 'astro'].includes(lang)) {
    return 'Web Development';
  }
  if (lang === 'python') return 'Python Projects';
  if (params.isFork) return 'Open Source';
  return 'Other Projects';
}

function parseNextPage(linkHeader: string | null): number | null {
  if (!linkHeader) return null;
  for (const part of linkHeader.split(',')) {
    if (!/rel\s*=\s*"next"/i.test(part)) continue;
    const match = part.match(/<([^>]+)>/);
    if (!match?.[1]) continue;
    try {
      const page = new URL(match[1]).searchParams.get('page');
      if (page && /^\d+$/.test(page)) return Number(page);
    } catch {
      continue;
    }
  }
  return null;
}

function buildGithubPagesUrl(repoName: string, hasPages: boolean): string | null {
  if (!hasPages) return null;
  const owner = GITHUB_USERNAME.toLowerCase();
  return repoName.toLowerCase() === `${owner}.github.io`
    ? `https://${owner}.github.io/`
    : `https://${owner}.github.io/${encodeURIComponent(repoName)}/`;
}

/**
 * Direct browser fallback using GitHub's public CORS-enabled REST API.
 * Used automatically when static hosting (e.g. Vercel without Express) returns 404
 * or when the server's shared IP hits GitHub's unauthenticated rate limit.
 */
export async function fetchGithubPortfolioDirect(
  signal?: AbortSignal
): Promise<GithubPortfolioResponse> {
  const headers: Record<string, string> = { Accept: 'application/vnd.github+json' };
  const allById = new Map<number, RawClientRepo>();
  let nextPage: number | null = 1;
  let remaining: number | null = null;

  while (nextPage !== null && nextPage <= MAX_PAGES) {
    const res = await fetch(
      `https://api.github.com/users/${GITHUB_USERNAME}/repos?per_page=100&sort=pushed&type=owner&page=${nextPage}`,
      { method: 'GET', cache: 'no-store', headers, signal }
    );
    const remHeader = res.headers.get('x-ratelimit-remaining');
    if (remHeader && /^\d+$/.test(remHeader)) remaining = Number(remHeader);
    if (!res.ok) {
      throw new Error(
        res.status === 403 && remaining === 0
          ? 'GitHub API rate limit reached in your browser. Please retry shortly.'
          : `GitHub API returned status ${res.status}.`
      );
    }
    const pageRepos = (await res.json()) as RawClientRepo[];
    if (!Array.isArray(pageRepos) || pageRepos.length === 0) break;
    for (const repo of pageRepos) {
      allById.set(repo.id, repo);
    }
    nextPage = parseNextPage(res.headers.get('link'));
  }

  let profile: GithubPortfolioResponse['profile'] = null;
  try {
    const userRes = await fetch(`https://api.github.com/users/${GITHUB_USERNAME}`, {
      method: 'GET',
      cache: 'no-store',
      headers,
      signal,
    });
    if (userRes.ok) {
      const u = (await userRes.json()) as RawClientUser;
      profile = {
        login: u.login,
        name: u.name,
        bio: u.bio,
        avatarUrl: isSafeHttpUrl(u.avatar_url) ? u.avatar_url : null,
        htmlUrl: isSafeHttpUrl(u.html_url) ? u.html_url : `https://github.com/${GITHUB_USERNAME}`,
        publicRepos: u.public_repos,
        followers: u.followers,
        following: u.following,
      };
    }
  } catch {
    // Non-fatal profile fetch
  }

  const eligible = Array.from(allById.values())
    .filter((r) => !r.private && !r.archived)
    .sort((a, b) => {
      const tA = Date.parse(a.pushed_at || a.updated_at || '') || 0;
      const tB = Date.parse(b.pushed_at || b.updated_at || '') || 0;
      return tB - tA;
    });

  // For original repos missing a homepage field, check README for an explicit Live Demo link
  const readmeDemoMap = new Map<number, string>();
  const needsReadmeDemo = eligible.filter(
    (r) => !r.fork && !normalizeHomepage(r.homepage) && !r.has_pages
  );
  if (needsReadmeDemo.length > 0 && (remaining === null || remaining > needsReadmeDemo.length + 2)) {
    await Promise.all(
      needsReadmeDemo.slice(0, 6).map(async (repo) => {
        try {
          const rRes = await fetch(
            `https://api.github.com/repos/${GITHUB_USERNAME}/${encodeURIComponent(repo.name)}/readme`,
            { method: 'GET', cache: 'no-store', headers, signal }
          );
          if (!rRes.ok) return;
          const rData = (await rRes.json()) as RawClientReadme;
          if (!rData.content || rData.encoding !== 'base64') return;
          const decoded = decodeBase64Utf8(rData.content);
          const demoUrl = extractReadmeDemoUrl(decoded);
          if (demoUrl) readmeDemoMap.set(repo.id, demoUrl);
        } catch {
          // Optional enhancement only
        }
      })
    );
  }

  const repositories: GithubRepoRecord[] = eligible.map((repo) => {
    const homepageUrl = normalizeHomepage(repo.homepage);
    const pagesUrl = buildGithubPagesUrl(repo.name, repo.has_pages);
    const readmeDemoUrl = readmeDemoMap.get(repo.id) ?? null;
    const liveUrl = homepageUrl || pagesUrl || readmeDemoUrl || null;
    const topics = Array.isArray(repo.topics)
      ? repo.topics.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      : [];
    const languages = repo.language ? [repo.language] : [];

    return {
      id: repo.id,
      name: repo.name,
      fullName: repo.full_name,
      description: repo.description ? repo.description.trim() : null,
      repoUrl: isSafeHttpUrl(repo.html_url)
        ? repo.html_url
        : `https://github.com/${GITHUB_USERNAME}/${encodeURIComponent(repo.name)}`,
      homepageUrl,
      liveUrl,
      liveProvider: liveUrl ? classifyProvider(liveUrl) : null,
      primaryLanguage: repo.language,
      languages,
      languageBytes: repo.language ? { [repo.language]: 1 } : {},
      topics,
      stars: Number.isFinite(repo.stargazers_count) ? repo.stargazers_count : 0,
      forks: Number.isFinite(repo.forks_count) ? repo.forks_count : 0,
      isFork: Boolean(repo.fork),
      hasPages: Boolean(repo.has_pages),
      createdAt: repo.created_at,
      updatedAt: repo.updated_at,
      pushedAt: repo.pushed_at,
      defaultBranch: repo.default_branch || 'main',
      latestCommit: null,
      category: classifyProjectCategory({
        name: repo.name,
        description: repo.description,
        topics,
        primaryLanguage: repo.language,
        isFork: Boolean(repo.fork),
      }),
    };
  });

  const skillMap = new Map<string, { name: string; kind: 'language' | 'topic'; repos: Set<string> }>();
  for (const repo of repositories) {
    if (repo.isFork) continue;
    for (const lang of repo.languages) {
      const k = lang.toLowerCase();
      const ex = skillMap.get(k);
      if (ex) ex.repos.add(repo.name);
      else skillMap.set(k, { name: lang, kind: 'language', repos: new Set([repo.name]) });
    }
    for (const topic of repo.topics) {
      const label = topic
        .split(/[-_]+/)
        .filter(Boolean)
        .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
        .join(' ');
      const k = label.toLowerCase();
      const ex = skillMap.get(k);
      if (ex) ex.repos.add(repo.name);
      else skillMap.set(k, { name: label, kind: 'topic', repos: new Set([repo.name]) });
    }
  }

  const skills: GithubSkillRecord[] = Array.from(skillMap.values()).map((entry) => ({
    name: entry.name,
    kind: entry.kind,
    skillGroup: classifySkillGroup(entry.name, entry.kind),
    repoCount: entry.repos.size,
    totalBytes: 0,
    repositories: Array.from(entry.repos).sort(),
  }));

  const originalRepos = repositories.filter((r) => !r.isFork);
  const forkRepos = repositories.filter((r) => r.isFork);
  const langCounts = new Map<string, number>();
  for (const r of originalRepos) {
    if (r.primaryLanguage) {
      langCounts.set(r.primaryLanguage, (langCounts.get(r.primaryLanguage) ?? 0) + 1);
    }
  }
  const totalLangCount = Array.from(langCounts.values()).reduce((s, n) => s + n, 0);
  const topLanguages: GithubLanguageStat[] = Array.from(langCounts.entries())
    .map(([name, repoCount]) => ({
      name,
      bytes: repoCount,
      sharePct: totalLangCount > 0 ? Math.max(1, Math.round((repoCount / totalLangCount) * 100)) : 0,
      repoCount,
    }))
    .sort((a, b) => b.repoCount - a.repoCount);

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

  const activity: GithubActivitySummary = {
    totalPublicRepos: repositories.length,
    originalRepoCount: originalRepos.length,
    forkCount: forkRepos.length,
    totalStars: repositories.reduce((s, r) => s + r.stars, 0),
    totalForks: repositories.reduce((s, r) => s + r.forks, 0),
    topLanguages,
    recentlyCreated: [...originalRepos]
      .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))
      .slice(0, 4)
      .map((r) => toRef(r, r.createdAt)),
    recentlyUpdated: [...originalRepos]
      .sort((a, b) => (Date.parse(b.pushedAt || b.updatedAt) || 0) - (Date.parse(a.pushedAt || a.updatedAt) || 0))
      .slice(0, 4)
      .map((r) => toRef(r, r.pushedAt || r.updatedAt)),
    recentCommits: [],
    recentEvents: [],
  };

  return {
    profile,
    repositories,
    skills,
    activity,
    syncedAt: new Date().toISOString(),
    source: 'live',
    rateLimitRemaining: remaining,
    hasToken: false,
    warning: null,
  };
}

/**
 * Direct browser fallback for README highlights when static hosting lacks /api/github/readme.
 */
export async function fetchGithubReadmeDirect(
  repoName: string,
  fallbackCategory?: ProjectCategory,
  signal?: AbortSignal
): Promise<GithubReadmeResponse> {
  const cleanName = repoName.trim();
  if (!/^[A-Za-z0-9._-]{1,100}$/.test(cleanName)) {
    throw new Error('Invalid repository name.');
  }

  const res = await fetch(
    `https://api.github.com/repos/${GITHUB_USERNAME}/${encodeURIComponent(cleanName)}/readme`,
    {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json' },
      signal,
    }
  );

  if (res.status === 404) {
    return {
      repoName: cleanName,
      title: cleanName,
      excerpt: '',
      highlights: [],
      readmeUrl: null,
      updatedAt: new Date().toISOString(),
      category: fallbackCategory || 'Other Projects',
      available: false,
    };
  }
  if (!res.ok) {
    throw new Error('README excerpt unavailable right now.');
  }
  const data = (await res.json()) as RawClientReadme;
  if (!data.content || data.encoding !== 'base64') {
    return {
      repoName: cleanName,
      title: cleanName,
      excerpt: '',
      highlights: [],
      readmeUrl: isSafeHttpUrl(data.html_url) ? data.html_url : null,
      updatedAt: new Date().toISOString(),
      category: fallbackCategory || 'Other Projects',
      available: false,
    };
  }
  const decoded = decodeBase64Utf8(data.content);
  const parsed = parseReadmePlainText(decoded);
  return {
    repoName: cleanName,
    title: parsed.title || cleanName,
    excerpt: parsed.excerpt,
    highlights: parsed.highlights,
    readmeUrl: isSafeHttpUrl(data.html_url)
      ? data.html_url
      : `https://github.com/${GITHUB_USERNAME}/${encodeURIComponent(cleanName)}#readme`,
    updatedAt: new Date().toISOString(),
    category: fallbackCategory || 'Other Projects',
    available: Boolean(parsed.excerpt || parsed.highlights.length > 0),
  };
}
