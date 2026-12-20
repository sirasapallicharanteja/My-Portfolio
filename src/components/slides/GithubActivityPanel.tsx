import { useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  GitCommitHorizontal,
  GitFork,
  PlusCircle,
  Star,
} from 'lucide-react';
import type { GithubActivitySummary } from '../../types/github';
import { formatRelativeDate, isSafeExternalUrl } from '../../utils/githubMerge';

interface GithubActivityPanelProps {
  activity: GithubActivitySummary | null;
  syncedAt: string | null;
}

const LANG_BAR_COLORS = [
  'bg-neon-cyan',
  'bg-neon-violet',
  'bg-neon-magenta',
  'bg-sky-400',
  'bg-emerald-400',
  'bg-purple-400',
];

export default function GithubActivityPanel({ activity, syncedAt }: GithubActivityPanelProps) {
  const [expanded, setExpanded] = useState(false);

  if (!activity) return null;

  return (
    <div className="glass-panel rounded-2xl overflow-hidden border-neon-cyan/25">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="hoverable w-full px-5 py-4 flex flex-wrap items-center justify-between gap-4 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
      >
        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
          <span className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-neon-cyan font-semibold whitespace-nowrap">
            <Activity className="w-4 h-4" aria-hidden="true" />
            <span>Developer Activity</span>
          </span>
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-ink-muted tabular-nums">
            <span>
              <strong className="text-ink-primary font-semibold">{activity.totalPublicRepos}</strong> Public
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-neon-cyan font-semibold">{activity.originalRepoCount}</strong> Original
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-purple-300 font-semibold">{activity.forkCount}</strong> Forks
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Star className="w-3 h-3 text-amber-300" aria-hidden="true" />
              <strong className="text-ink-primary font-semibold">{activity.totalStars}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <GitFork className="w-3 h-3 text-neon-cyan" aria-hidden="true" />
              <strong className="text-ink-primary font-semibold">{activity.totalForks}</strong>
            </span>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-ink-muted hover:text-neon-cyan whitespace-nowrap">
          <span>{expanded ? 'Hide details' : 'View activity'}</span>
          {expanded ? (
            <ChevronUp className="w-4 h-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="px-5 pb-5 pt-4 border-t border-neon-cyan/15 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Most-Used Languages */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            <span className="font-mono text-[11px] uppercase tracking-wider text-neon-cyan">
              Most-Used Languages
            </span>
            {activity.topLanguages.length > 0 ? (
              <div className="flex flex-col gap-2.5">
                {activity.topLanguages.map((lang, idx) => (
                  <div key={lang.name} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                      <span className="text-ink-primary truncate">{lang.name}</span>
                      <span className="text-ink-muted shrink-0">
                        {lang.sharePct}% · {lang.repoCount} {lang.repoCount === 1 ? 'repo' : 'repos'}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-void-surface overflow-hidden">
                      <div
                        className={`h-full rounded-full ${LANG_BAR_COLORS[idx % LANG_BAR_COLORS.length]}`}
                        style={{ width: `${Math.max(4, lang.sharePct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="font-body text-xs text-ink-muted">
                Language statistics will populate on the next sync.
              </p>
            )}
          </div>

          {/* Latest Commits & Recent Events */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            <span className="font-mono text-[11px] uppercase tracking-wider text-neon-magenta">
              Latest Commits
            </span>
            {activity.recentCommits.length > 0 ? (
              <div className="flex flex-col gap-2.5">
                {activity.recentCommits.map((commit) => {
                  const href = isSafeExternalUrl(commit.url) ? commit.url : commit.repoUrl;
                  return (
                    <a
                      key={`${commit.repoName}-${commit.sha}`}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hoverable group flex flex-col gap-0.5 rounded-lg border border-white/10 bg-void-surface/65 p-2.5 hover:border-neon-cyan/45 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                        <span className="inline-flex items-center gap-1 text-neon-cyan truncate">
                          <GitCommitHorizontal className="w-3 h-3 shrink-0" aria-hidden="true" />
                          {commit.repoName} · {commit.sha}
                        </span>
                        <span className="text-ink-muted shrink-0 tabular-nums">
                          {formatRelativeDate(commit.date)}
                        </span>
                      </div>
                      <p className="font-body text-xs text-ink-primary/90 truncate">
                        {commit.message}
                      </p>
                    </a>
                  );
                })}
              </div>
            ) : activity.recentEvents.length > 0 ? (
              <div className="flex flex-col gap-2">
                {activity.recentEvents.slice(0, 4).map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-lg border border-white/10 bg-void-surface/65 p-2.5 flex flex-col gap-0.5"
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="text-neon-cyan truncate">
                        {ev.type} · {ev.repoName}
                      </span>
                      <span className="text-ink-muted shrink-0 tabular-nums">
                        {formatRelativeDate(ev.createdAt)}
                      </span>
                    </div>
                    <p className="font-body text-xs text-ink-primary/90 truncate">{ev.summary}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="font-body text-xs text-ink-muted">
                Recent commit details appear automatically as GitHub quota refreshes.
              </p>
            )}
          </div>

          {/* Recently Created & Updated Repos */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            <span className="font-mono text-[11px] uppercase tracking-wider text-purple-300">
              Recently Created &amp; Pushed
            </span>
            <div className="flex flex-col gap-2">
              {activity.recentlyCreated.map((repo) => (
                <a
                  key={`created-${repo.id}`}
                  href={isSafeExternalUrl(repo.repoUrl) ? repo.repoUrl : undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hoverable flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-void-surface/65 px-3 py-2 hover:border-neon-violet/55 transition-colors"
                >
                  <div className="min-w-0 flex flex-col gap-0.5">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-primary truncate">
                      <PlusCircle className="w-3 h-3 text-status-done shrink-0" aria-hidden="true" />
                      <span className="truncate">{repo.name}</span>
                    </span>
                    <span className="font-mono text-[10px] text-ink-muted truncate">
                      {repo.category}
                      {repo.primaryLanguage ? ` · ${repo.primaryLanguage}` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 font-mono text-[10px] text-ink-muted tabular-nums">
                    <span>{formatRelativeDate(repo.date)}</span>
                    <ExternalLink className="w-3 h-3 text-neon-cyan" aria-hidden="true" />
                  </div>
                </a>
              ))}
            </div>

            {activity.recentEvents.length > 0 && activity.recentCommits.length > 0 && (
              <div className="pt-2 border-t border-white/10 flex flex-col gap-1.5">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  Recent Public Activity
                </span>
                {activity.recentEvents.slice(0, 3).map((ev) => (
                  <div
                    key={`ev-${ev.id}`}
                    className="flex items-center justify-between gap-2 font-mono text-[10px] text-ink-muted"
                  >
                    <span className="truncate">
                      <span className="text-neon-cyan">{ev.type}</span> · {ev.repoName}
                    </span>
                    <span className="shrink-0 tabular-nums">{formatRelativeDate(ev.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}

            {syncedAt && (
              <p className="font-mono text-[10px] text-ink-muted/80 pt-1">
                Last reconciled {formatRelativeDate(syncedAt)}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
