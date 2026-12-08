import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { PROJECTS, type ProjectItem } from '../../data/portfolioData';

interface ProjectsSlideProps {
  onInspectProject: (project: ProjectItem) => void;
}

type FilterMode = 'all' | 'completed' | 'concept';

export default function ProjectsSlide({ onInspectProject }: ProjectsSlideProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [galleryIndex, setGalleryIndex] = useState(0);

  const filteredProjects = useMemo(() => {
    if (filter === 'completed') return PROJECTS.filter((p) => p.isCompleted);
    if (filter === 'concept') return PROJECTS.filter((p) => !p.isCompleted);
    return PROJECTS;
  }, [filter]);

  const safeIndex = galleryIndex < filteredProjects.length ? galleryIndex : 0;
  const activeProject = filteredProjects[safeIndex] ?? PROJECTS[0];

  const handleFilterChange = (next: FilterMode) => {
    setFilter(next);
    setGalleryIndex(0);
  };

  const handlePrev = () => {
    setGalleryIndex((prev) => (prev - 1 + filteredProjects.length) % filteredProjects.length);
  };

  const handleNext = () => {
    setGalleryIndex((prev) => (prev + 1) % filteredProjects.length);
  };

  return (
    <section id="zone-projects" className="deck-slide">
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-10 pb-24 min-h-full flex flex-col justify-center gap-8">
        <div className="flex flex-col items-center text-center gap-6">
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
                { id: 'all', label: `All (${PROJECTS.length})` },
                { id: 'completed', label: `Completed (${PROJECTS.filter((p) => p.isCompleted).length})` },
                { id: 'concept', label: `Concepts (${PROJECTS.filter((p) => !p.isCompleted).length})` },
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
        </div>

        {/* 3D Perspective Coverflow Showcase */}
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
                {String(safeIndex + 1).padStart(2, '0')} / {String(filteredProjects.length).padStart(2, '0')}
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
                    <span className="uppercase tracking-wider text-neon-cyan">{proj.status}</span>
                    <span className="text-neon-magenta tabular-nums">0{idx + 1}</span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <h3 className="font-display text-lg font-bold text-neon-cyan drop-shadow-[0_0_12px_rgba(0,240,255,0.45)]">
                      {proj.title}
                    </h3>
                    <p className="font-body text-xs text-white line-clamp-3">{proj.summary}</p>
                  </div>
                  <div className="pt-2 border-t border-neon-cyan/15 font-mono text-[11px] text-neon-cyan">
                    {proj.focus}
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
              </span>
              <p className="font-body text-sm text-ink-muted max-w-2xl">{activeProject.summary}</p>
            </div>
            <button
              type="button"
              onClick={() => onInspectProject(activeProject)}
              className="hoverable shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-full border border-neon-cyan/50 bg-neon-cyan/10 font-mono text-xs text-neon-cyan hover:bg-neon-cyan hover:text-void transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Inspect Project</span>
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Projects Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map((proj) => (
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
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                    {proj.status}
                  </span>
                  <ExternalLink className="w-[18px] h-[18px] text-neon-cyan shrink-0" aria-hidden="true" />
                </div>
                <h3 className="font-display text-xl font-bold text-neon-cyan drop-shadow-[0_0_12px_rgba(0,240,255,0.45)]">
                  {proj.title}
                </h3>
                <p className="font-body text-sm text-white leading-relaxed">{proj.summary}</p>
              </div>
              <div className="pt-3 border-t border-neon-cyan/15 font-mono text-[11px] text-neon-violet">
                {proj.focus}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
