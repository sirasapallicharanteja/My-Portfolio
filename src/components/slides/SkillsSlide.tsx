import { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { AI_PLATFORMS, SKILLS, type SkillItem } from '../../data/portfolioData';
import { formatRelativeDate } from '../../utils/githubMerge';

interface SkillsSlideProps {
  skills?: SkillItem[];
  syncedAt?: string | null;
  refreshing?: boolean;
  onRefreshGithub?: () => void;
}

export default function SkillsSlide({
  skills = SKILLS,
  syncedAt = null,
  refreshing = false,
  onRefreshGithub,
}: SkillsSlideProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [autoOrbit, setAutoOrbit] = useState(() => {
    if (typeof window === 'undefined') return true;
    return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const autoOrbitRef = useRef(autoOrbit);
  const rotRef = useRef({ x: 0.28, y: 0.42 });
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0 });

  useEffect(() => {
    autoOrbitRef.current = autoOrbit;
  }, [autoOrbit]);

  const sphereCoords = useMemo(() => {
    const radius = 126;
    const total = skills.length;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    return skills.map((_, i) => {
      const y = 1 - (i / (total - 1 || 1)) * 2;
      const rAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      return {
        ox: Math.cos(theta) * rAtY * radius,
        oy: y * radius,
        oz: Math.sin(theta) * rAtY * radius,
        radius,
      };
    });
  }, [skills]);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;

    const renderSphere = () => {
      if (autoOrbitRef.current && !dragRef.current.active && !prefersReducedMotion) {
        rotRef.current.y += 0.0045;
      }

      const sinX = Math.sin(rotRef.current.x);
      const cosX = Math.cos(rotRef.current.x);
      const sinY = Math.sin(rotRef.current.y);
      const cosY = Math.cos(rotRef.current.y);
      const fov = 360;

      sphereCoords.forEach((c, i) => {
        const el = nodeRefs.current[i];
        if (!el) return;

        const x1 = c.ox * cosY - c.oz * sinY;
        const z1 = c.oz * cosY + c.ox * sinY;
        const y2 = c.oy * cosX - z1 * sinX;
        const z2 = z1 * cosX + c.oy * sinX;

        const scale = fov / (fov - z2);
        const alpha = Math.max(0.32, Math.min(1, ((z2 + c.radius) / (2 * c.radius)) * 0.72 + 0.32));

        el.style.transform = `translate3d(${x1.toFixed(1)}px, ${y2.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
        el.style.opacity = alpha.toFixed(2);
        el.style.zIndex = String(Math.round(z2 + c.radius + 10));
      });

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(renderSphere);
      }
    };

    renderSphere();

    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      rotRef.current.y += dx * 0.007;
      rotRef.current.x -= dy * 0.007;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
    };

    const onPointerUp = () => {
      dragRef.current.active = false;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [sphereCoords]);

  const safeActiveIdx = activeIdx < skills.length ? activeIdx : 0;
  const activeSkill = skills[safeActiveIdx] ?? skills[0];

  return (
    <section id="zone-skills" className="deck-slide">
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-10 pb-24 min-h-full flex flex-col justify-center gap-8">
        <div className="flex flex-col items-center text-center">
          <h2 className="font-display text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-center">
            <span className="hero-vibrant-text">Skills</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Interactive 3D Sphere Stage */}
          <div className="lg:col-span-7 glass-panel rounded-2xl p-6 flex flex-col justify-between gap-4 min-h-[420px]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-neon-cyan shadow-[0_0_10px_#00F0FF]" />
                <span className="font-mono text-xs text-ink-muted">
                  Drag to rotate · Click any node to inspect
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-pressed={autoOrbit}
                  onClick={() => setAutoOrbit((v) => !v)}
                  className="hoverable px-2.5 py-1 rounded-md border border-neon-cyan/30 bg-void-surface/85 font-mono text-[11px] text-ink-muted hover:text-neon-cyan hover:border-neon-cyan transition-colors cursor-pointer whitespace-nowrap"
                >
                  {autoOrbit ? 'Orbit: On' : 'Orbit: Off'}
                </button>
                {onRefreshGithub && (
                  <button
                    type="button"
                    onClick={onRefreshGithub}
                    disabled={refreshing}
                    title={syncedAt ? `GitHub synced ${formatRelativeDate(syncedAt)}` : 'Sync skills from GitHub'}
                    className="hoverable inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-neon-cyan/30 bg-void-surface/85 font-mono text-[11px] text-ink-muted hover:text-neon-cyan hover:border-neon-cyan disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{refreshing ? 'Syncing' : 'Sync'}</span>
                  </button>
                )}
                <span className="font-mono text-[11px] text-neon-violet tabular-nums">
                  {skills.length} Nodes
                </span>
              </div>
            </div>

            <div
              ref={stageRef}
              onPointerDown={(e) => {
                dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
              }}
              className="relative flex-1 min-h-[320px] flex items-center justify-center overflow-hidden select-none cursor-grab active:cursor-grabbing touch-none"
            >
              <div className="pointer-events-none absolute w-[260px] h-[260px] sm:w-[300px] sm:h-[300px] rounded-full border border-neon-cyan/20 shadow-[0_0_50px_rgba(0,240,255,0.08)]" />
              <div className="pointer-events-none absolute w-[210px] h-[210px] sm:w-[240px] sm:h-[240px] rounded-full border border-dashed border-neon-violet/30 rotate-12" />
              <div className="pointer-events-none absolute w-3 h-3 rounded-full bg-neon-magenta/80 shadow-[0_0_24px_#FF2E93]" />

              {skills.map((skill, idx) => {
                const isSelected = idx === safeActiveIdx;
                return (
                  <button
                    key={skill.name}
                    ref={(el) => {
                      nodeRefs.current[idx] = el;
                    }}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveIdx(idx);
                    }}
                    className={`hoverable absolute px-3 py-1.5 rounded-full border font-mono text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      isSelected
                        ? 'border-neon-cyan bg-neon-cyan/20 text-neon-cyan shadow-[0_0_22px_rgba(0,240,255,0.45)]'
                        : 'border-neon-violet/35 bg-void-surface/90 text-ink-primary shadow-[0_0_12px_rgba(138,43,226,0.15)] hover:border-neon-cyan/70'
                    }`}
                  >
                    {skill.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Active Skill Inspector & Quick-Select List */}
          <div className="lg:col-span-5 glass-panel rounded-2xl p-6 md:p-8 flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-neon-cyan">
                  {activeSkill.category}
                </span>
                <span className="font-mono text-xs text-neon-magenta tabular-nums">
                  {String(safeActiveIdx + 1).padStart(2, '0')} / {String(skills.length).padStart(2, '0')}
                </span>
              </div>
              <h3 className="font-display text-2xl md:text-3xl font-bold text-ink-primary">
                {activeSkill.name}
              </h3>
              <p className="font-body text-sm md:text-base text-ink-muted leading-relaxed">
                {activeSkill.desc}
              </p>
              {activeSkill.source === 'github' && activeSkill.repoCount !== undefined && (
                <p className="font-mono text-[11px] text-neon-cyan">
                  GitHub: detected in {activeSkill.repoCount}{' '}
                  {activeSkill.repoCount === 1 ? 'public repository' : 'public repositories'}
                  {activeSkill.repositories && activeSkill.repositories.length > 0
                    ? ` · ${activeSkill.repositories.slice(0, 3).join(', ')}`
                    : ''}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2.5 pt-4 border-t border-neon-cyan/15">
              <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                Select Skill Node
              </span>
              <div className="flex flex-wrap gap-2">
                {skills.map((skill, idx) => {
                  const isSelected = idx === safeActiveIdx;
                  return (
                    <button
                      key={skill.name}
                      type="button"
                      onClick={() => setActiveIdx(idx)}
                      className={`hoverable px-3 py-1.5 rounded-full font-mono text-xs cursor-pointer transition-colors whitespace-nowrap ${
                        isSelected
                          ? 'bg-neon-cyan text-void font-semibold'
                          : 'border border-neon-cyan/25 bg-void-surface/85 text-ink-muted hover:text-neon-cyan hover:border-neon-cyan/50'
                      }`}
                    >
                      {skill.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* AI Platforms & Tools Strip */}
        <div className="flex flex-col gap-4 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs uppercase tracking-widest text-neon-cyan">
              AI Platforms &amp; Tools
            </span>
            <span className="font-mono text-[11px] text-ink-muted">
              LLMs, research engines &amp; modern AI workflows
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {AI_PLATFORMS.map((platform) => {
              const vendorColor =
                platform.accent === 'cyan'
                  ? 'text-neon-cyan'
                  : platform.accent === 'violet'
                  ? 'text-purple-300'
                  : 'text-neon-magenta';

              return (
                <div key={platform.name} className="glass-panel rounded-xl p-5 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-[15px] text-ink-primary whitespace-nowrap">
                      {platform.name}
                    </span>
                    <span className={`font-mono text-[10px] uppercase shrink-0 whitespace-nowrap ${vendorColor}`}>
                      {platform.vendor}
                    </span>
                  </div>
                  <p className="font-body text-xs text-ink-muted leading-relaxed">{platform.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
