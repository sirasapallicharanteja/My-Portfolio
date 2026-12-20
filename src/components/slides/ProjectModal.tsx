import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  GitCommitHorizontal,
  GitFork,
  Github,
  Globe,
  Star,
  X,
} from 'lucide-react';
import type { ProjectItem } from '../../data/portfolioData';
import type { GithubReadmeResponse } from '../../types/github';
import { formatRelativeDate, isSafeExternalUrl } from '../../utils/githubMerge';
import { fetchGithubReadmeDirect } from '../../utils/githubClientFallback';

interface ProjectModalProps {
  project: ProjectItem | null;
  onClose: () => void;
}

export default function ProjectModal({ project, onClose }: ProjectModalProps) {
  const [readme, setReadme] = useState<GithubReadmeResponse | null>(null);
  const [readmeLoading, setReadmeLoading] = useState(false);
  const [readmeError, setReadmeError] = useState<string | null>(null);
  const cacheRef = useRef<Map<string, GithubReadmeResponse>>(new Map());

  useEffect(() => {
    if (!project) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project, onClose]);

  useEffect(() => {
    if (!project || project.source !== 'github' || !project.repoName) {
      setReadme(null);
      setReadmeLoading(false);
      setReadmeError(null);
      return;
    }

    const cacheKey = `${project.repoName}::${project.pushedAt || ''}`;
    const cached = cacheRef.current.get(cacheKey);
    if (cached) {
      setReadme(cached);
      setReadmeLoading(false);
      setReadmeError(null);
      return;
    }

    const controller = new AbortController();
    setReadme(null);
    setReadmeLoading(true);
    setReadmeError(null);

    const loadReadme = async () => {
      try {
        const res = await fetch(`/api/github/readme/${encodeURIComponent(project.repoName!)}`, {
          cache: 'no-store',
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (res.ok) {
          const data = (await res.json()) as GithubReadmeResponse;
          cacheRef.current.set(cacheKey, data);
          setReadme(data);
          return;
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }

      try {
        const direct = await fetchGithubReadmeDirect(
          project.repoName!,
          project.categoryTag,
          controller.signal
        );
        cacheRef.current.set(cacheKey, direct);
        setReadme(direct);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        setReadmeError(err instanceof Error ? err.message : 'Unable to load README.');
      }
    };

    loadReadme().finally(() => {
      setReadmeLoading(false);
    });

    return () => controller.abort();
  }, [project]);

  if (!project) return null;

  const hasRepoUrl = isSafeExternalUrl(project.repoUrl);
  const hasLiveUrl = isSafeExternalUrl(project.liveUrl);
  const updatedLabel = formatRelativeDate(project.pushedAt || project.updatedAt);
  const displayCategory = readme?.category || project.categoryTag;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-void/85 flex items-center justify-center p-4"
    >
      <div className="glass-panel rounded-xl max-w-xl w-full max-h-[88vh] overflow-y-auto p-6 flex flex-col gap-4 border-neon-cyan/40">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="font-mono text-xs uppercase text-neon-cyan">
              {displayCategory ? `${displayCategory} · ` : ''}
              {project.status}
            </span>
            <h3 id="modal-title" className="font-display text-2xl font-bold text-ink-primary">
              {project.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project details"
            className="hoverable w-9 h-9 rounded-full border border-neon-cyan/30 flex items-center justify-center text-ink-primary hover:border-neon-magenta cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="font-body text-sm text-ink-muted leading-relaxed">{project.summary}</p>

        {project.source === 'github' && (
          <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-ink-muted tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              {project.stars ?? 0} stars
            </span>
            <span className="inline-flex items-center gap-1.5">
              <GitFork className="w-3.5 h-3.5 text-neon-cyan" aria-hidden="true" />
              {project.forks ?? 0} forks
            </span>
            {updatedLabel && <span>Pushed {updatedLabel}</span>}
          </div>
        )}

        {project.latestCommit && (
          <div className="rounded-lg border border-neon-cyan/20 bg-void-surface/80 p-3 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-neon-cyan">
              <span className="inline-flex items-center gap-1.5">
                <GitCommitHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                Latest commit · {project.latestCommit.sha}
              </span>
              <span className="text-ink-muted tabular-nums">
                {formatRelativeDate(project.latestCommit.date)}
              </span>
            </div>
            <p className="font-body text-xs text-ink-primary leading-relaxed">
              {project.latestCommit.message || 'Commit pushed to repository'}
            </p>
          </div>
        )}

        {/* On-demand Safe Plain-Text README Excerpt */}
        {project.source === 'github' && project.repoName && (
          <div className="rounded-lg border border-white/10 bg-void-surface/75 p-4 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-purple-300">
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                README Highlights
              </span>
              {readme?.readmeUrl && isSafeExternalUrl(readme.readmeUrl) && (
                <a
                  href={readme.readmeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hoverable font-mono text-[10px] text-neon-cyan hover:underline whitespace-nowrap"
                >
                  Open full README
                </a>
              )}
            </div>

            {readmeLoading && (
              <div className="space-y-2 py-1" aria-live="polite">
                <div className="h-3 w-4/5 rounded bg-white/10 animate-pulse" />
                <div className="h-3 w-full rounded bg-white/10 animate-pulse" />
                <div className="h-3 w-2/3 rounded bg-white/10 animate-pulse" />
              </div>
            )}

            {!readmeLoading && readmeError && (
              <p className="font-body text-xs text-ink-muted">{readmeError}</p>
            )}

            {!readmeLoading && !readmeError && readme && !readme.available && (
              <p className="font-body text-xs text-ink-muted">
                No README summary found in this repository yet.
              </p>
            )}

            {!readmeLoading && !readmeError && readme && readme.available && (
              <div className="flex flex-col gap-2">
                {readme.excerpt && (
                  <p className="font-body text-xs text-ink-primary/90 leading-relaxed">
                    {readme.excerpt}
                  </p>
                )}
                {readme.highlights.length > 0 && (
                  <ul className="list-disc pl-4 space-y-1 font-body text-xs text-ink-muted marker:text-neon-cyan">
                    {readme.highlights.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}

        <div className="pt-2 border-t border-neon-cyan/15 font-mono text-xs text-neon-violet">
          Focus: {project.focus}
        </div>

        {(hasRepoUrl || hasLiveUrl) && (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {hasRepoUrl && (
              <a
                href={project.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hoverable inline-flex items-center gap-2 px-4 py-2 rounded-full border border-neon-cyan/50 bg-neon-cyan/10 font-mono text-xs text-neon-cyan hover:bg-neon-cyan hover:text-void transition-colors whitespace-nowrap"
              >
                <Github className="w-4 h-4" aria-hidden="true" />
                <span>GitHub Repository</span>
              </a>
            )}
            {hasLiveUrl && (
              <a
                href={project.liveUrl!}
                target="_blank"
                rel="noopener noreferrer"
                className="hoverable inline-flex items-center gap-2 px-4 py-2 rounded-full border border-status-done/60 bg-status-done/15 font-mono text-xs text-emerald-300 hover:bg-status-done hover:text-void transition-colors whitespace-nowrap"
              >
                <Globe className="w-4 h-4" aria-hidden="true" />
                <span>
                  Live Demo
                  {project.liveProvider && project.liveProvider !== 'Live'
                    ? ` · ${project.liveProvider}`
                    : ''}
                </span>
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
