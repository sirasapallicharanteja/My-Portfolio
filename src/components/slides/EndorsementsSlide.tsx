import { type FormEvent, useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { INITIAL_ENDORSEMENTS, type EndorsementItem } from '../../data/portfolioData';

const STORAGE_KEY = 'charan_portfolio_endorsements_v1';

export default function EndorsementsSlide() {
  const [endorsements, setEndorsements] = useState<EndorsementItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as EndorsementItem[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const cleaned = parsed.filter((item) => item.id !== 'slot-client');
          if (cleaned.length > 0) return cleaned;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return INITIAL_ENDORSEMENTS;
  });

  const [authorInput, setAuthorInput] = useState('');
  const [quoteInput, setQuoteInput] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(endorsements));
    } catch {
      // Ignore storage errors
    }
  }, [endorsements]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const author = authorInput.trim();
    const quote = quoteInput.trim();
    if (!author || !quote) return;

    const initials =
      author
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0] || '')
        .join('')
        .toUpperCase() || 'PE';

    const newItem: EndorsementItem = {
      id: `note-${Date.now()}`,
      slotLabel: 'Posted Live',
      quote,
      initials,
      author,
      sublabel: 'Verified Wall Note',
      accent: 'emerald',
    };

    setEndorsements((prev) => [newItem, ...prev]);
    setAuthorInput('');
    setQuoteInput('');
  };

  return (
    <section id="zone-endorsements" className="deck-slide">
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-10 pb-24 min-h-full flex flex-col justify-center gap-8">
        <div className="flex flex-col items-center text-center gap-3">
          <h2 className="font-display text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-center">
            <span className="hero-vibrant-text">Peer Endorsements</span>
          </h2>
          <p className="font-mono text-xs tracking-wider uppercase text-white/90">
            Open Source · Peer Notes
          </p>
        </div>

        <div
          className={`grid grid-cols-1 gap-6 items-stretch ${
            endorsements.length === 2
              ? 'md:grid-cols-2 max-w-4xl mx-auto w-full'
              : 'md:grid-cols-3'
          }`}
        >
          {endorsements.map((item) => {
            const borderColor =
              item.accent === 'violet'
                ? '!border-purple-400/40'
                : item.accent === 'magenta'
                ? '!border-pink-400/40'
                : '!border-neon-cyan/35';
            const topGradient =
              item.accent === 'violet'
                ? 'from-neon-violet via-neon-magenta to-transparent'
                : item.accent === 'magenta'
                ? 'from-neon-magenta via-neon-cyan to-transparent'
                : 'from-neon-cyan via-neon-violet to-transparent';
            const labelTone =
              item.accent === 'emerald'
                ? 'text-status-done'
                : item.accent === 'violet'
                ? 'text-purple-300'
                : item.accent === 'magenta'
                ? 'text-pink-300'
                : 'text-neon-cyan';

            return (
              <article
                key={item.id}
                className={`glass-panel rounded-2xl p-7 flex flex-col justify-between gap-6 relative overflow-hidden shadow-[0_0_40px_rgba(0,240,255,0.1)] ${borderColor}`}
              >
                <div className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${topGradient}`} />
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-display text-4xl leading-none select-none ${labelTone}`}>
                      “
                    </span>
                    <span className={`font-mono text-[10px] uppercase tracking-wider ${labelTone}`}>
                      {item.slotLabel}
                    </span>
                  </div>
                  <p className="font-body text-sm md:text-[15px] text-white/95 leading-relaxed">
                    {item.quote}
                  </p>
                </div>

                <div className="pt-4 border-t border-neon-cyan/15 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-neon-cyan/15 border border-neon-cyan/50 flex items-center justify-center font-mono text-xs font-bold text-neon-cyan shrink-0">
                    {item.initials}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-display text-sm font-bold text-ink-primary truncate">
                      {item.author}
                    </span>
                    <span className="font-mono text-[11px] text-ink-muted truncate">
                      {item.sublabel}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Endorsement Composer Bar */}
        <form
          onSubmit={handleSubmit}
          className="glass-panel rounded-2xl p-6 md:p-7 flex flex-col lg:flex-row lg:items-end gap-4 shadow-[0_0_32px_rgba(138,43,226,0.14)] !border-neon-violet/35"
        >
          <div className="flex flex-col gap-1.5 lg:w-1/4">
            <label
              htmlFor="endorse-author"
              className="font-mono text-[11px] uppercase tracking-wider text-neon-cyan"
            >
              Your Name &amp; Role
            </label>
            <input
              id="endorse-author"
              type="text"
              required
              value={authorInput}
              onChange={(e) => setAuthorInput(e.target.value)}
              placeholder="e.g. Aarav · CSE Peer"
              className="w-full rounded-xl bg-void/90 border border-neon-cyan/25 px-4 py-2.5 font-mono text-xs text-ink-primary placeholder:text-ink-muted/60 focus:border-neon-cyan focus:outline-none focus:ring-1 focus:ring-neon-cyan"
            />
          </div>

          <div className="flex flex-col gap-1.5 flex-1">
            <label
              htmlFor="endorse-quote"
              className="font-mono text-[11px] uppercase tracking-wider text-neon-magenta"
            >
              Endorsement Note
            </label>
            <input
              id="endorse-quote"
              type="text"
              required
              value={quoteInput}
              onChange={(e) => setQuoteInput(e.target.value)}
              placeholder="Share feedback on collaboration, research, or code..."
              className="w-full rounded-xl bg-void/90 border border-neon-cyan/25 px-4 py-2.5 font-mono text-xs text-ink-primary placeholder:text-ink-muted/60 focus:border-neon-cyan focus:outline-none focus:ring-1 focus:ring-neon-cyan"
            />
          </div>

          <button
            type="submit"
            className="hoverable shrink-0 inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-neon-cyan via-neon-violet to-neon-magenta text-void font-mono text-xs font-bold hover:shadow-[0_0_24px_rgba(0,240,255,0.45)] transition-all cursor-pointer whitespace-nowrap"
          >
            <span>Post Endorsement</span>
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </form>
      </div>
    </section>
  );
}
