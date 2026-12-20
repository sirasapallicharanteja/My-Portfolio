import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  GitFork,
  Github,
  Globe,
  RefreshCw,
  Star,
} from 'lucide-react';
import { PROFILE, PROJECTS, type ProjectItem } from '../../data/portfolioData';
import { formatRelativeDate, isSafeExternalUrl } from '../../utils/githubMerge';

interface ProjectsSlideProps {
  projects?: ProjectItem[];
  onInspectProject: (project: ProjectItem) => void;
  syncedAt?: string | null;
  loading?: boolean;
  refreshing?: boolean;
  syncError?: string | null;
  onRefreshGithub?: () => void;
}

type FilterMode = 'all' | 'github' | 'live' | 'completed' | 'concept';

export default function ProjectsSlide({
  projects = PROJECTS,
  onInspectProject,
  syncedAt = null,
  loading = false,
  refreshing = false,
  syncError = null,
  onRefreshGithub,
}: ProjectsSlideProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [galleryIndex, setGalleryIndex] = useState(0);

  const counts = useMemo(
    () => ({
      all: projects.length,
      github: projects.filter((p) => p.source === 'github').length,
      live: projects.filter((p) => isSafeExternalUrl(p.liveUrl)).length,
      completed: projects.filter((p) => p.isCompleted).length,
      concept: projects.filter((p) => !p.isCompleted).length,
    }),
    [projects]
  );

  const filteredProjects = useMemo(() => {
    if (filter === 'github') return projects.filter((p) => p.source === 'github');
    if (filter === 'live') return projects.filter((p) => isSafeExternalUrl(p.liveUrl));
    if (filter === 'completed') return projects.filter((p) => p.isCompleted);
    if (filter === 'concept') return projects.filter((p) => !p.isCompleted);
    return projects;
  }, [filter, projects]);

  const safeIndex = galleryIndex < filteredProjects.length ? galleryIndex : 0;
  const activeProject = filteredProjects[safeIndex] ?? projects[0];

  const handleFilterChange = (next: FilterMode) => {
    setFilter(next);
    setGalleryIndex(0);
  };

  const handlePrev = () => {
    if (filteredProjects.length === 0) return;
    setGalleryIndex((prev) => (prev - 1 + filteredProjects.length) % filteredProjects.length);
  };

  const handleNext = () => {
    if (filteredProjects.length === 0) return;
    setGalleryIndex((prev) => (prev + 1) % filteredProjects.length);
  };

  const lastSyncedLabel = syncedAt ? formatRelativeDate(syncedAt) : null;

  return (
    <section id="zone-projects" className="deck-slide">
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-10 pb-24 min-h-full flex flex-col justify-center gap-8">
        <div className="flex flex-col items-center text-center gap-5">
          <h2 className="font-display text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-center">
            <span className="hero-vibrant-text">Projects</span>
          </h2>

          <div
            className="flex flex-wrap items-center justify-center gap-2"
            role="tablist"
            aria-label="Filter projects by status"
          >
            {(
              [
                { id: 'all', label: `All (${counts.all})` },
                { id: 'github', label: `GitHub (${counts.github})` },
                { id: 'live', label: `Live Demos (${counts.live})` },
                { id: 'completed', label: `Completed (${counts.completed})` },
                { id: 'concept', label: `Concepts (${counts.concept})` },
              ] as const
            ).map((tab) => {
              const isSelected = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleFilterChange(tab.id)}
                  className={`hoverable px-3.5 py-1.5 rounded-full font-mono text-xs cursor-pointer transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-neon-cyan text-void font-semibold'
                      : 'border border-neon-cyan/30 bg-void-surface/85 text-ink-muted hover:text-neon-cyan'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 font-mono text-[11px] text-ink-muted">
            <a
              href={PROFILE.github}
              target="_blank"
              rel="noopener noreferrer"
              className="hoverable inline-flex items-center gap-1.5 text-neon-cyan hover:underline whitespace-nowrap"
            >
              <Github className="w-3.5 h-3.5" aria-hidden="true" />
              <span>@sirasapallicharanteja</span>
            </a>
            <span aria-hidden="true">·</span>
            <span>
              {loading && !syncedAt
                ? 'Syncing GitHub repositories…'
                : lastSyncedLabel
                ? `Synced ${lastSyncedLabel}`
                : 'Ready to sync'}
            </span>
            {onRefreshGithub && (
              <button
                type="button"
                onClick={onRefreshGithub}
                disabled={refreshing}
                className="hoverable inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-neon-cyan/30 bg-void-surface/85 text-ink-primary hover:border-neon-cyan hover:text-neon-cyan disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{refreshing ? 'Refreshing' : 'Refresh'}</span>
              </button>
            )}
          </div>

          {syncError && (
            <p className="font-mono text-[11px] text-amber-300/90 max-w-xl">{syncError}</p>
          )}
        </div>

        {/* 3D Perspective Coverflow Showcase */}
        {activeProject && (
          <div className="glass-panel rounded-2xl p-5 md:p-6 flex flex-col gap-5">
            <div className="flex items-center justify-end gap-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Previous project"
                  className="hoverable w-9 h-9 rounded-full border border-neon-cyan/35 bg-void-surface/85 flex items-center justify-center text-ink-primary hover:border-neon-cyan cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="font-mono text-xs text-neon-cyan tabular-nums px-1">
                  {String(safeIndex + 1).padStart(2, '0')} /{' '}
                  {String(filteredProjects.length).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next project"
                  className="hoverable w-9 h-9 rounded-full border border-neon-cyan/35 bg-void-surface/85 flex items-center justify-center text-ink-primary hover:border-neon-cyan cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div
              className="relative h-[300px] overflow-hidden flex items-center justify-center"
              style={{ perspective: '1200px' }}
            >
              {filteredProjects.map((proj, idx) => {
                const offset = idx - safeIndex;
                const absOff = Math.abs(offset);
                const isCenter = offset === 0;
                const tx = offset * 240;
                const tz = -absOff * 130;
                const ry = offset * -22;
                const scale = isCenter ? 1 : Math.max(0.72, 1 - absOff * 0.14);
                const opacity = absOff > 2 ? 0 : isCenter ? 1 : 0.62;

                return (
                  <div
                    key={proj.id}
                    role="button"
                    tabIndex={isCenter ? 0 : -1}
                    onClick={() => {
                      if (isCenter) onInspectProject(proj);
                      else setGalleryIndex(idx);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (isCenter) onInspectProject(proj);
                        else setGalleryIndex(idx);
                      }
                    }}
                    className="hoverable absolute w-[280px] sm:w-[320px] rounded-xl p-5 glass-panel flex flex-col justify-between gap-3 cursor-pointer transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
                    style={{
                      transform: `translate3d(${tx}px, 0, ${tz}px) rotateY(${ry}deg) scale(${scale})`,
                      opacity,
                      zIndex: 20 - absOff,
                      borderColor: isCenter ? '#00F0FF' : 'rgba(138, 43, 226, 0.25)',
                      pointerEvents: absOff > 2 ? 'none' : 'auto',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="uppercase tracking-wider text-neon-cyan truncate">
                        {proj.status}
                      </span>
                      <span className="text-neon-magenta tabular-nums shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <h3 className="font-display text-lg font-bold text-neon-cyan drop-shadow-[0_0_12px_rgba(0,240,255,0.45)] line-clamp-1">
                        {proj.title}
                      </h3>
                      <p className="font-body text-xs text-white line-clamp-3">{proj.summary}</p>
                    </div>
                    <div className="pt-2 border-t border-neon-cyan/15 flex items-center justify-between gap-2 font-mono text-[11px] text-neon-cyan">
                      <span className="truncate">{proj.focus}</span>
                      {isSafeExternalUrl(proj.liveUrl) && (
                        <span className="text-status-done shrink-0 whitespace-nowrap">
                          {proj.liveProvider || 'Live'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Active Project Spotlight Strip */}
            <div className="pt-4 border-t border-neon-cyan/15 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="font-mono text-xs text-neon-violet">
                  {activeProject.status} · {activeProject.focus}
                  {activeProject.pushedAt ? ` · Updated ${formatRelativeDate(activeProject.pushedAt)}` : ''}
                </span>
                <p className="font-body text-sm text-ink-muted max-w-2xl">
                  {activeProject.summary}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isSafeExternalUrl(activeProject.liveUrl) && (
                  <a
                    href={activeProject.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hoverable inline-flex items-center gap-2 px-4 py-2 rounded-full border border-status-done/60 bg-status-done/15 font-mono text-xs text-emerald-300 hover:bg-status-done hover:text-void transition-colors whitespace-nowrap"
                  >
                    <Globe className="w-4 h-4" aria-hidden="true" />
                    <span>Live Demo</span>
                  </a>
                )}
                {isSafeExternalUrl(activeProject.repoUrl) && (
                  <a
                    href={activeProject.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hoverable inline-flex items-center gap-2 px-4 py-2 rounded-full border border-neon-violet/50 bg-neon-violet/15 font-mono text-xs text-ink-primary hover:border-neon-cyan hover:text-neon-cyan transition-colors whitespace-nowrap"
                  >
                    <Github className="w-4 h-4" aria-hidden="true" />
                    <span>Repository</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => onInspectProject(activeProject)}
                  className="hoverable inline-flex items-center gap-2 px-4 py-2 rounded-full border border-neon-cyan/50 bg-neon-cyan/10 font-mono text-xs text-neon-cyan hover:bg-neon-cyan hover:text-void transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Inspect Project</span>
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Projects Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map((proj) => {
            const hasLiveUrl = isSafeExternalUrl(proj.liveUrl);
            const hasRepoUrl = isSafeExternalUrl(proj.repoUrl);
            const updatedLabel = formatRelativeDate(proj.pushedAt || proj.updatedAt);

            return (
              <article
                key={proj.id}
                role="button"
                tabIndex={0}
                onClick={() => onInspectProject(proj)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onInspectProject(proj);
                  }
                }}
                onMouseMove={(e) => {
                  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
                  const el = e.currentTarget;
                  const r = el.getBoundingClientRect();
                  const rx = ((e.clientY - r.top) / r.height - 0.5) * -10;
                  const ry = ((e.clientX - r.left) / r.width - 0.5) * 10;
                  el.style.transform = `perspective(700px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform =
                    'perspective(700px) rotateX(0deg) rotateY(0deg) translateY(0px)';
                }}
                className="hoverable glass-panel rounded-xl p-6 flex flex-col justify-between gap-5 cursor-pointer transition-transform duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted truncate">
                      {proj.status}
                    </span>
                    <ExternalLink className="w-[18px] h-[18px] text-neon-cyan shrink-0" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-neon-cyan drop-shadow-[0_0_12px_rgba(0,240,255,0.45)]">
                    {proj.title}
                  </h3>
                  <p className="font-body text-sm text-white leading-relaxed line-clamp-4">
                    {proj.summary}
                  </p>
                </div>

                <div className="flex flex-col gap-3 pt-3 border-t border-neon-cyan/15">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="text-neon-violet truncate">{proj.focus}</span>
                    {proj.source === 'github' && (
                      <div className="flex items-center gap-2.5 text-ink-muted tabular-nums shrink-0">
                        <span className="inline-flex items-center gap-1" title="GitHub stars">
                          <Star className="w-3 h-3 text-amber-300" aria-hidden="true" />
                          {proj.stars ?? 0}
                        </span>
                        <span className="inline-flex items-center gap-1" title="GitHub forks">
                          <GitFork className="w-3 h-3 text-neon-cyan" aria-hidden="true" />
                          {proj.forks ?? 0}
                        </span>
                      </div>
                    )}
                  </div>

                  {updatedLabel && (
                    <span className="font-mono text-[10px] text-ink-muted">
                      Updated {updatedLabel}
                      {proj.latestCommit ? ` · ${proj.latestCommit.sha}` : ''}
                    </span>
                  )}

                  {(hasRepoUrl || hasLiveUrl) && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {hasRepoUrl && (
                        <a
                          href={proj.repoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="hoverable inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-neon-cyan/35 bg-void-surface/85 font-mono text-[11px] text-ink-primary hover:border-neon-cyan hover:text-neon-cyan transition-colors whitespace-nowrap"
                        >
                          <Github className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>GitHub Repo</span>
                        </a>
                      )}
                      {hasLiveUrl && (
                        <a
                          href={proj.liveUrl!}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="hoverable inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-status-done/55 bg-status-done/15 font-mono text-[11px] text-emerald-300 hover:bg-status-done hover:text-void transition-colors whitespace-nowrap"
                        >
                          <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Live Demo{proj.liveProvider && proj.liveProvider !== 'Live' ? ` · ${proj.liveProvider}` : ''}</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {filteredProjects.length === 0 && (
          <div className="glass-panel rounded-xl p-8 text-center font-mono text-xs text-ink-muted">
            No projects match this filter yet.
          </div>
        )}
      </div>
    </section>
  );
}
