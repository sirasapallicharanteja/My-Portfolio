export type LiveProvider = 'Vercel' | 'Netlify' | 'GitHub Pages' | 'Live';

export type ProjectCategory =
  | 'Web Development'
  | 'Python Projects'
  | 'Artificial Intelligence'
  | 'Machine Learning'
  | 'Data Analysis'
  | 'Research'
  | 'Open Source'
  | 'Other Projects';

export type SkillGroup =
  | 'Programming Languages'
  | 'Frontend Development'
  | 'Backend Development'
  | 'AI and Machine Learning'
  | 'Developer Tools';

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
  category: ProjectCategory;
}

export interface GithubSkillRecord {
  name: string;
  kind: 'language' | 'topic';
  skillGroup: SkillGroup;
  repoCount: number;
  totalBytes: number;
  repositories: string[];
}

export interface GithubLanguageStat {
  name: string;
  bytes: number;
  sharePct: number;
  repoCount: number;
}

export interface GithubActivityEvent {
  id: string;
  type: 'Push' | 'New Repo' | 'Branch' | 'Pull Request' | 'Release' | 'Star' | 'Fork' | 'Activity';
  repoName: string;
  repoUrl: string | null;
  summary: string;
  createdAt: string;
}

export interface GithubActivityRepoRef {
  id: number;
  name: string;
  repoUrl: string;
  primaryLanguage: string | null;
  category: ProjectCategory;
  isFork: boolean;
  date: string;
  liveUrl: string | null;
}

export interface GithubActivityCommitRef {
  repoName: string;
  repoUrl: string;
  sha: string;
  message: string;
  date: string;
  url: string | null;
}

export interface GithubActivitySummary {
  totalPublicRepos: number;
  originalRepoCount: number;
  forkCount: number;
  totalStars: number;
  totalForks: number;
  topLanguages: GithubLanguageStat[];
  recentlyCreated: GithubActivityRepoRef[];
  recentlyUpdated: GithubActivityRepoRef[];
  recentCommits: GithubActivityCommitRef[];
  recentEvents: GithubActivityEvent[];
}

export interface GithubReadmeResponse {
  repoName: string;
  title: string;
  excerpt: string;
  highlights: string[];
  readmeUrl: string | null;
  updatedAt: string | null;
  category: ProjectCategory;
  available: boolean;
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
  activity: GithubActivitySummary;
  syncedAt: string;
  source: 'live' | 'cache' | 'stale-cache';
  rateLimitRemaining: number | null;
  hasToken: boolean;
  warning: string | null;
}
