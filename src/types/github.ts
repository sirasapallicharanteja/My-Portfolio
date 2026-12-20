export type LiveProvider = 'Vercel' | 'Netlify' | 'GitHub Pages' | 'Live';

export interface GithubCommitInfo {
  sha: string;
  message: string;
  date: string;
  url: string | null;
}

export interface GithubRepoRecord {
  id: number;
  name: string;
  fullName: string;
  description: string | null;
  repoUrl: string;
  homepageUrl: string | null;
  liveUrl: string | null;
  liveProvider: LiveProvider | null;
  primaryLanguage: string | null;
  languages: string[];
  languageBytes: Record<string, number>;
  topics: string[];
  stars: number;
  forks: number;
  isFork: boolean;
  hasPages: boolean;
  createdAt: string;
  updatedAt: string;
  pushedAt: string;
  defaultBranch: string;
  latestCommit: GithubCommitInfo | null;
}

export interface GithubSkillRecord {
  name: string;
  kind: 'language' | 'topic';
  repoCount: number;
  totalBytes: number;
  repositories: string[];
}

export interface GithubProfileInfo {
  login: string;
  name: string | null;
  bio: string | null;
  avatarUrl: string | null;
  htmlUrl: string;
  publicRepos: number;
  followers: number;
  following: number;
}

export interface GithubPortfolioResponse {
  profile: GithubProfileInfo | null;
  repositories: GithubRepoRecord[];
  skills: GithubSkillRecord[];
  syncedAt: string;
  source: 'live' | 'cache' | 'stale-cache';
  rateLimitRemaining: number | null;
  hasToken: boolean;
  warning: string | null;
}
