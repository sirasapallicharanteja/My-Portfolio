import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Grid,
  Orbit,
  RotateCcw,
} from 'lucide-react';
import { SLIDES } from '../data/portfolioData';

interface DeckControlsProps {
  activeSlide: number;
  onSelectSlide: (index: number) => void;
  exploreMode: boolean;
  onToggleExplore: () => void;
  dockCollapsed: boolean;
  onToggleDock: () => void;
  autoOrbit: boolean;
  onToggleAutoOrbit: () => void;
  showWireframe: boolean;
  onToggleWireframe: () => void;
  onResetView: () => void;
}

export default function DeckControls({
  activeSlide,
  onSelectSlide,
  exploreMode,
  onToggleExplore,
  dockCollapsed,
  onToggleDock,
  autoOrbit,
  onToggleAutoOrbit,
  showWireframe,
  onToggleWireframe,
  onResetView,
}: DeckControlsProps) {
  const total = SLIDES.length;
  const current = SLIDES[activeSlide] ?? SLIDES[0];

  const handlePrev = () => {
    onSelectSlide((activeSlide - 1 + total) % total);
  };

  const handleNext = () => {
    onSelectSlide((activeSlide + 1) % total);
  };

  return (
    <div
      className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-1.5 transition-transform duration-300 ${
        dockCollapsed ? 'translate-y-[calc(100%-34px)]' : 'translate-y-0'
      }`}
    >
      <button
        type="button"
        onClick={onToggleDock}
        aria-label={dockCollapsed ? 'Show controls dock' : 'Hide controls dock'}
        className="hoverable inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg border border-b-0 border-neon-cyan/30 bg-[#0b0d1b]/95 font-mono text-[10px] uppercase tracking-wider text-ink-muted hover:text-neon-cyan cursor-pointer transition-colors"
      >
        {dockCollapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Show Controls</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hide Controls</span>
          </>
        )}
      </button>

      <nav
        aria-label={exploreMode ? '3D scene explorer controls' : 'Presentation slide controls'}
        className="glass-panel rounded-full px-3.5 py-2 flex items-center gap-2.5 shadow-[0_0_32px_rgba(0,240,255,0.2)] !border-neon-cyan/35 max-w-[94vw] overflow-x-auto"
      >
        {!exploreMode ? (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous slide"
              className="hoverable w-8 h-8 rounded-full border border-neon-cyan/30 bg-void-surface/90 flex items-center justify-center text-ink-primary hover:border-neon-cyan hover:text-neon-cyan transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>

            <div
              className="flex items-center gap-1.5 px-1"
              role="tablist"
              aria-label="Slide indicators"
            >
              {SLIDES.map((slide) => {
                const isActive = slide.index === activeSlide;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-label={`Slide ${slide.index + 1}: ${slide.shortTitle}`}
                    aria-selected={isActive}
                    onClick={() => onSelectSlide(slide.index)}
                    className={`hoverable h-2 rounded-full transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan ${
                      isActive
                        ? 'w-6 bg-neon-cyan shadow-[0_0_10px_#00F0FF]'
                        : 'w-2 bg-ink-muted/40 hover:bg-neon-cyan/70'
                    }`}
                  />
                );
              })}
            </div>

            <span className="hidden sm:inline-block font-mono text-[11px] text-ink-muted tabular-nums pr-1 whitespace-nowrap">
              {String(activeSlide + 1).padStart(2, '0')} / {String(total).padStart(2, '0')} ·{' '}
              <span className="text-neon-cyan">{current.shortTitle}</span>
            </span>

            <button
              type="button"
              onClick={handleNext}
              aria-label="Next slide"
              className="hoverable w-8 h-8 rounded-full border border-neon-cyan/30 bg-void-surface/90 flex items-center justify-center text-ink-primary hover:border-neon-cyan hover:text-neon-cyan transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="h-4 w-px bg-neon-cyan/20 mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={onToggleExplore}
              className="hoverable inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-neon-violet/50 bg-neon-violet/15 font-mono text-[11px] text-ink-primary hover:border-neon-cyan hover:text-neon-cyan transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Compass className="w-3.5 h-3.5 text-neon-cyan" aria-hidden="true" />
              <span>Explore 3D</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              aria-pressed={autoOrbit}
              onClick={onToggleAutoOrbit}
              className={`hoverable inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border font-mono text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                autoOrbit
                  ? 'border-neon-cyan bg-neon-cyan/15 text-neon-cyan'
                  : 'border-neon-cyan/25 bg-void-surface/90 text-ink-muted hover:text-ink-primary'
              }`}
            >
              <Orbit className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Auto-Orbit</span>
            </button>

            <button
              type="button"
              aria-pressed={showWireframe}
              onClick={onToggleWireframe}
              className={`hoverable inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border font-mono text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                showWireframe
                  ? 'border-neon-cyan bg-neon-cyan/15 text-neon-cyan'
                  : 'border-neon-cyan/25 bg-void-surface/90 text-ink-muted hover:text-ink-primary'
              }`}
            >
              <Grid className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lattice</span>
            </button>

            <button
              type="button"
              onClick={onResetView}
              className="hoverable inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-neon-cyan/25 bg-void-surface/90 font-mono text-[11px] text-ink-muted hover:text-neon-cyan hover:border-neon-cyan transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset View</span>
            </button>

            <div className="h-4 w-px bg-neon-cyan/20 mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={onToggleExplore}
              className="hoverable inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-neon-cyan text-void font-mono text-[11px] font-bold hover:shadow-[0_0_16px_rgba(0,240,255,0.45)] transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Return to Deck</span>
            </button>
          </>
        )}
      </nav>
    </div>
  );
}
