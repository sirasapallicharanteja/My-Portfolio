import type { ProjectItem, SkillItem } from '../data/portfolioData';
import type { GithubRepoRecord, GithubSkillRecord } from '../types/github';

const ACCENT_CYCLE: ReadonlyArray<'cyan' | 'violet' | 'magenta'> = [
  'cyan',
  'violet',
  'magenta',
];

function normalizeKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function formatRepoTitle(name: string): string {
  return name.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
}

function matchesCuratedProject(curated: ProjectItem, repo: GithubRepoRecord): boolean {
  const curatedKey = normalizeKey(curated.title);
  const repoKey = normalizeKey(repo.name);
  if (!curatedKey || !repoKey) return false;
  if (repoKey === curatedKey) return true;
  if (repoKey.startsWith(curatedKey) || curatedKey.startsWith(repoKey)) {
    return Math.min(curatedKey.length, repoKey.length) >= 6;
  }
  return false;
}

function buildFocusLine(repo: GithubRepoRecord): string {
  const parts: string[] = [];
  if (repo.languages.length > 0) {
    parts.push(...repo.languages.slice(0, 3));
  } else if (repo.primaryLanguage) {
    parts.push(repo.primaryLanguage);
  }
  if (repo.topics.length > 0) {
    const existing = new Set(parts.map((p) => p.toLowerCase()));
    for (const topic of repo.topics) {
      if (parts.length >= 4) break;
      const clean = topic.replace(/[-_]+/g, ' ');
      if (!existing.has(clean.toLowerCase())) {
        parts.push(clean);
      }
    }
  }
  if (parts.length === 0) {
    return repo.isFork ? 'Forked Repository · GitHub' : 'Public Repository · GitHub';
  }
  return parts.join(' · ');
}

function buildRepoSummary(repo: GithubRepoRecord): string {
  if (repo.description) return repo.description;
  const langNote = repo.languages.length > 0
    ? repo.languages.slice(0, 3).join(', ')
    : repo.primaryLanguage || 'open-source code';
  return repo.isFork
    ? `Forked GitHub repository tracked for ongoing learning and experimentation (${langNote}).`
    : `Public GitHub repository built with ${langNote}. Add a repository description on GitHub to customize this summary.`;
}

export function isSafeExternalUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatRelativeDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '';
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function mergeProjectsWithGithub(
  curatedProjects: ProjectItem[],
  repos: GithubRepoRecord[]
): ProjectItem[] {
  if (!repos || repos.length === 0) {
    return curatedProjects;
  }

  const matchedRepoIds = new Set<number>();

  // First enrich any matching curated project (e.g. DIGITAL DETECTIVE -> digital-detective-8487)
  const enrichedCurated: ProjectItem[] = curatedProjects.map((curated) => {
    const match = repos.find(
      (repo) => !matchedRepoIds.has(repo.id) && matchesCuratedProject(curated, repo)
    );
    if (!match) return { ...curated, source: 'curated' };

    matchedRepoIds.add(match.id);
    return {
      ...curated,
      source: 'github',
      repoName: match.name,
      categoryTag: match.category,
      repoUrl: isSafeExternalUrl(match.repoUrl) ? match.repoUrl : undefined,
      liveUrl: isSafeExternalUrl(match.liveUrl) ? match.liveUrl : null,
      liveProvider: match.liveUrl ? match.liveProvider : null,
      primaryLanguage: match.primaryLanguage,
      languages: match.languages,
      topics: match.topics,
      stars: match.stars,
      forks: match.forks,
      isFork: match.isFork,
      createdAt: match.createdAt,
      updatedAt: match.updatedAt,
      pushedAt: match.pushedAt,
      latestCommit: match.latestCommit,
      summary: match.description || curated.summary,
    };
  });

  // Add all remaining public GitHub repos automatically (original repos first, then forks)
  const newRepos = repos
    .filter((repo) => !matchedRepoIds.has(repo.id))
    .sort((a, b) => {
      if (a.isFork !== b.isFork) return a.isFork ? 1 : -1;
      const tA = Date.parse(a.pushedAt || a.updatedAt) || 0;
      const tB = Date.parse(b.pushedAt || b.updatedAt) || 0;
      return tB - tA;
    });

  const mappedGithubProjects: ProjectItem[] = newRepos.map((repo, idx) => ({
    id: `gh-${repo.id}`,
    title: formatRepoTitle(repo.name),
    status: repo.isFork
      ? 'GitHub · Fork'
      : repo.liveUrl
      ? 'Live · GitHub'
      : 'GitHub Repository',
    isCompleted: !repo.isFork,
    summary: buildRepoSummary(repo),
    focus: buildFocusLine(repo),
    accent: ACCENT_CYCLE[idx % ACCENT_CYCLE.length],
    source: 'github',
    repoName: repo.name,
    categoryTag: repo.category,
    repoUrl: isSafeExternalUrl(repo.repoUrl) ? repo.repoUrl : undefined,
    liveUrl: isSafeExternalUrl(repo.liveUrl) ? repo.liveUrl : null,
    liveProvider: repo.liveUrl ? repo.liveProvider : null,
    primaryLanguage: repo.primaryLanguage,
    languages: repo.languages,
    topics: repo.topics,
    stars: repo.stars,
    forks: repo.forks,
    isFork: repo.isFork,
    createdAt: repo.createdAt,
    updatedAt: repo.updatedAt,
    pushedAt: repo.pushedAt,
    latestCommit: repo.latestCommit,
  }));

  // Show active GitHub projects first, followed by enriched/curated items so new repos appear immediately
  return [...mappedGithubProjects, ...enrichedCurated];
}

function findMatchingSkillRecord(
  skill: SkillItem,
  ghSkills: GithubSkillRecord[]
): GithubSkillRecord | undefined {
  const nameLower = skill.name.toLowerCase();
  return ghSkills.find((g) => {
    const gLower = g.name.toLowerCase();
    if (nameLower === gLower) return true;
    // Match compound curated entries like "React & TypeScript" -> "TypeScript"
    const tokens = nameLower.split(/[&,/]+/).map((t) => t.trim());
    return tokens.includes(gLower);
  });
}

export function mergeSkillsWithGithub(
  curatedSkills: SkillItem[],
  ghSkills: GithubSkillRecord[]
): SkillItem[] {
  if (!ghSkills || ghSkills.length === 0) {
    return curatedSkills;
  }

  const matchedNames = new Set<string>();

  const enrichedCurated: SkillItem[] = curatedSkills.map((skill) => {
    const match = findMatchingSkillRecord(skill, ghSkills);
    if (!match) return { ...skill, source: 'curated' };

    matchedNames.add(match.name.toLowerCase());
    return {
      ...skill,
      source: 'curated', // Keep manually verified skills explicitly separate
      kind: match.kind,
      skillGroup: match.skillGroup,
      repoCount: match.repoCount,
      totalBytes: match.totalBytes,
      repositories: match.repositories,
    };
  });

  const newlyDetected: SkillItem[] = ghSkills
    .filter((g) => !matchedNames.has(g.name.toLowerCase()))
    .slice(0, 12)
    .map((g) => {
      const repoLabel =
        g.repoCount === 1
          ? `1 public repository (${g.repositories[0]})`
          : `${g.repoCount} public repositories (${g.repositories.slice(0, 3).join(', ')}${
              g.repositories.length > 3 ? ', …' : ''
            })`;

      return {
        name: g.name,
        category: g.skillGroup,
        desc: `Detected automatically across ${repoLabel}. Tracked from public GitHub activity without exaggerating expertise.`,
        source: 'github',
        kind: g.kind,
        skillGroup: g.skillGroup,
        repoCount: g.repoCount,
        totalBytes: g.totalBytes,
        repositories: g.repositories,
      };
    });

  return [...enrichedCurated, ...newlyDetected];
}
