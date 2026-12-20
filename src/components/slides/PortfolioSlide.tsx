import { ArrowRight, FileText, Github, MessageSquare } from 'lucide-react';
import { HIGHLIGHTS, PROFILE } from '../../data/portfolioData';

interface PortfolioSlideProps {
  onNavigateContact: () => void;
  onNavigateProjects?: () => void;
  onNavigateResume?: () => void;
  repoCount?: number;
  liveDemoCount?: number;
  languageCount?: number;
}

const HEADING_LETTERS = 'Portfolio'.split('');

export default function PortfolioSlide({
  onNavigateContact,
  onNavigateProjects,
  onNavigateResume,
  repoCount = 0,
  liveDemoCount = 0,
  languageCount = 0,
}: PortfolioSlideProps) {
  const hasLiveStats = repoCount > 0;

  return (
    <section id="zone-about" className="deck-slide">
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-10 pb-24 min-h-full flex flex-col justify-center gap-9">
        <div className="relative max-w-4xl mx-auto flex flex-col items-center text-center gap-5">
          {/* Soft ambient aurora aura framing the hero title */}
          <div
            aria-hidden="true"
            className="pointer-events-none hero-aura absolute -top-12 left-1/2 -translate-x-1/2 w-[90vw] max-w-[780px] h-[260px] rounded-full -z-10"
          />

          <p className="font-mono text-[11px] sm:text-xs tracking-[0.22em] uppercase text-neon-cyan/90">
            {PROFILE.brand} <span aria-hidden="true" className="text-ink-muted mx-1.5">·</span> B.Tech CSE (AI &amp; ML) <span aria-hidden="true" className="text-ink-muted mx-1.5">·</span> Bengaluru
          </p>

          <h1
            aria-label="Portfolio"
            className="hoverable font-display text-6xl sm:text-7xl md:text-8xl lg:text-[96px] font-extrabold tracking-tight leading-none whitespace-nowrap select-none text-center"
          >
            <span className="hero-vibrant-text">
              {HEADING_LETTERS.map((char, idx) => (
                <span key={`${char}-${idx}`} className="hero-letter">
                  {char}
                </span>
              ))}
            </span>
          </h1>

          <div className="relative w-full max-w-3xl glass-panel rounded-2xl px-6 py-5 sm:px-8 sm:py-6 overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-neon-cyan/80 to-transparent"
            />
            <p className="font-body text-base sm:text-lg md:text-[21px] font-medium text-white leading-relaxed text-pretty">
              {PROFILE.summary}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {onNavigateProjects && (
              <button
                type="button"
                onClick={onNavigateProjects}
                className="hoverable btn-shimmer group inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-gradient-to-r from-neon-cyan via-[#60A5FA] to-neon-magenta text-void font-semibold text-sm shadow-[0_0_28px_rgba(0,240,255,0.34)] hover:shadow-[0_0_40px_rgba(0,240,255,0.55),0_0_26px_rgba(255,46,147,0.35)] hover:-translate-y-0.5 transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan whitespace-nowrap"
              >
                <span className="tracking-wide">Explore Projects</span>
                <ArrowRight
                  className="w-4 h-4 group-hover:translate-x-0.5 transition-transform"
                  aria-hidden="true"
                />
              </button>
            )}

            {onNavigateResume && (
              <button
                type="button"
                onClick={onNavigateResume}
                className="hoverable inline-flex items-center gap-2 px-6 py-3.5 rounded-full glass-panel !border-neon-cyan/45 text-ink-primary font-semibold text-sm hover:!border-neon-cyan hover:text-neon-cyan hover:-translate-y-0.5 transition-all duration-200 cursor-pointer whitespace-nowrap"
              >
                <FileText className="w-4 h-4 text-neon-cyan" aria-hidden="true" />
                <span>View Resume</span>
              </button>
            )}

            <button
              type="button"
              onClick={onNavigateContact}
              className="hoverable group inline-flex items-center gap-2 px-6 py-3.5 rounded-full glass-panel !border-neon-magenta/45 text-ink-primary font-semibold text-sm hover:!border-neon-magenta hover:text-pink-200 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer whitespace-nowrap"
            >
              <MessageSquare
                className="w-4 h-4 text-neon-magenta group-hover:translate-x-0.5 transition-transform"
                aria-hidden="true"
              />
              <span>Contact</span>
            </button>

            <a
              href={PROFILE.github}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open GitHub profile"
              className="hoverable inline-flex items-center justify-center w-12 h-12 rounded-full glass-panel !border-neon-violet/45 text-ink-primary hover:!border-neon-cyan hover:text-neon-cyan hover:-translate-y-0.5 transition-all duration-200"
            >
              <Github className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>

          {/* Live verified GitHub activity strip */}
          {hasLiveStats && (
            <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-7 pt-2 font-mono text-xs text-ink-muted tabular-nums">
              <span>
                <strong className="text-neon-cyan font-semibold">{repoCount}</strong> Public Repos
              </span>
              <span aria-hidden="true" className="text-neon-cyan/40">·</span>
              <span>
                <strong className="text-status-done font-semibold">{liveDemoCount}</strong> Live Demos
              </span>
              <span aria-hidden="true" className="text-neon-cyan/40">·</span>
              <span>
                <strong className="text-purple-300 font-semibold">{languageCount}</strong> Languages
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 max-w-4xl mx-auto w-full">
          {HIGHLIGHTS.map((item) => {
            const isCyan = item.accent === 'cyan';
            const borderClass = isCyan ? '!border-neon-cyan/40' : '!border-pink-400/45';
            const titleClass = isCyan ? 'text-neon-cyan' : 'text-pink-300';
            const topGradient = isCyan
              ? 'from-transparent via-neon-cyan/80 to-transparent'
              : 'from-transparent via-neon-magenta/80 to-transparent';

            return (
              <div
                key={item.title}
                className={`glass-panel relative overflow-hidden rounded-2xl p-6 sm:p-7 flex flex-col gap-2.5 hover:-translate-y-1 ${borderClass}`}
              >
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${topGradient}`}
                />
                <span className={`font-mono text-xs font-semibold tracking-[0.14em] uppercase ${titleClass}`}>
                  {item.title}
                </span>
                <p className="font-body text-sm sm:text-[15px] text-ink-primary leading-relaxed">
                  {item.text}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
