import { MessageSquare } from 'lucide-react';
import { HIGHLIGHTS, PROFILE } from '../../data/portfolioData';

interface PortfolioSlideProps {
  onNavigateContact: () => void;
}

const HEADING_LETTERS = 'Portfolio'.split('');

export default function PortfolioSlide({ onNavigateContact }: PortfolioSlideProps) {
  return (
    <section id="zone-about" className="deck-slide">
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-10 pb-24 min-h-full flex flex-col justify-center gap-10">
        <div className="max-w-4xl mx-auto flex flex-col items-center text-center gap-6">
          <h1
            aria-label="Portfolio"
            className="hoverable font-display text-6xl sm:text-7xl md:text-8xl font-extrabold tracking-tight leading-none whitespace-nowrap select-none text-center"
          >
            <span className="hero-vibrant-text">
              {HEADING_LETTERS.map((char, idx) => (
                <span key={`${char}-${idx}`} className="hero-letter">
                  {char}
                </span>
              ))}
            </span>
          </h1>

          <p className="font-body text-lg sm:text-xl md:text-2xl font-medium text-white max-w-3xl leading-relaxed text-pretty bg-[#05050A]/82 border border-neon-cyan/20 rounded-2xl px-6 py-4 shadow-[0_10px_40px_rgba(5,5,10,0.92)] drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
            {PROFILE.summary}
          </p>

          <div className="flex items-center justify-center pt-3">
            <button
              type="button"
              onClick={onNavigateContact}
              className="hoverable group glass-panel inline-flex items-center gap-3 px-7 py-3.5 rounded-full !border-neon-cyan/60 bg-gradient-to-r from-neon-cyan/15 via-neon-violet/15 to-neon-magenta/15 text-ink-primary font-semibold text-sm shadow-[0_0_28px_rgba(0,240,255,0.22)] hover:!border-neon-magenta/80 hover:shadow-[0_0_36px_rgba(0,240,255,0.45),0_0_24px_rgba(255,46,147,0.3)] transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
            >
              <span className="w-2 h-2 rounded-full bg-neon-cyan shadow-[0_0_10px_#00F0FF]" />
              <span className="tracking-wide whitespace-nowrap">Start a Conversation</span>
              <MessageSquare
                className="w-[18px] h-[18px] text-neon-cyan group-hover:translate-x-0.5 transition-transform"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-8">
          {HIGHLIGHTS.map((item) => {
            const borderClass =
              item.accent === 'cyan'
                ? '!border-neon-cyan/45'
                : item.accent === 'violet'
                ? '!border-purple-400/50'
                : '!border-pink-400/50';
            const titleClass =
              item.accent === 'cyan'
                ? 'text-neon-cyan'
                : item.accent === 'violet'
                ? 'text-purple-300'
                : 'text-pink-300';

            return (
              <div key={item.title} className={`glass-panel rounded-xl p-6 flex flex-col gap-2.5 ${borderClass}`}>
                <span className={`font-mono text-xs font-semibold tracking-wider uppercase ${titleClass}`}>
                  {item.title}
                </span>
                <p className="font-body text-sm text-ink-primary leading-relaxed">{item.text}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
