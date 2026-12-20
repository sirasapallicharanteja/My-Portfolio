import { useState } from 'react';
import { Check, Copy, ExternalLink, Github, Mail } from 'lucide-react';
import { PROFILE } from '../../data/portfolioData';

export default function ContactSlide() {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <section id="zone-contact" className="deck-slide">
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-10 pb-24 min-h-full flex flex-col justify-center gap-10">
        <div className="flex flex-col items-center text-center gap-3">
          <h2 className="font-display text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-center">
            <span className="hero-vibrant-text">Contact</span>
          </h2>
          <p className="font-mono text-xs tracking-wider uppercase text-ink-muted">
            Direct Channels · Open Source &amp; Collaborations
          </p>
        </div>

        <div className="max-w-2xl mx-auto w-full">
          <div className="glass-panel rounded-2xl p-8 md:p-12 flex flex-col items-center justify-center text-center gap-6 relative overflow-hidden shadow-[0_0_40px_rgba(0,240,255,0.12)] !border-neon-cyan/35">
            <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-neon-cyan via-neon-violet to-neon-magenta" />

            <p className="font-body text-sm md:text-base text-white/90 max-w-md leading-relaxed">
              Reach out directly for responsive web development, AI/ML research, presentations, or startup collaborations.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3.5 pt-1">
              <a
                href={`mailto:${PROFILE.email}`}
                className="hoverable btn-shimmer inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-gradient-to-r from-neon-cyan via-[#60A5FA] to-neon-violet font-mono text-sm font-bold text-void hover:shadow-[0_0_26px_rgba(0,240,255,0.6)] hover:-translate-y-0.5 transition-all whitespace-nowrap shrink-0"
              >
                <Mail className="w-[18px] h-[18px]" aria-hidden="true" />
                <span>Email</span>
              </a>

              <a
                href={PROFILE.github}
                target="_blank"
                rel="noopener noreferrer"
                className="hoverable inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full border border-neon-cyan/50 bg-neon-cyan/10 font-mono text-sm font-semibold text-neon-cyan hover:bg-neon-cyan hover:text-void hover:shadow-[0_0_24px_rgba(0,240,255,0.45)] hover:-translate-y-0.5 transition-all whitespace-nowrap shrink-0"
              >
                <Github className="w-[18px] h-[18px]" aria-hidden="true" />
                <span>GitHub</span>
              </a>

              <a
                href={PROFILE.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="hoverable inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full border border-neon-magenta/60 bg-neon-magenta/15 font-mono text-sm font-semibold text-ink-primary hover:bg-neon-magenta/30 hover:border-neon-magenta hover:shadow-[0_0_26px_rgba(255,46,147,0.5)] hover:-translate-y-0.5 transition-all whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-[18px] h-[18px]" aria-hidden="true" />
                <span>LinkedIn</span>
              </a>

              <button
                type="button"
                onClick={handleCopyEmail}
                className="hoverable inline-flex items-center gap-2 px-5 py-3.5 rounded-full border border-neon-violet/50 bg-neon-violet/15 font-mono text-xs font-semibold text-purple-200 hover:border-neon-cyan hover:text-neon-cyan transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-status-done" aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{copied ? 'Copied Email' : 'Copy Address'}</span>
              </button>
            </div>

            <p className="font-mono text-xs text-ink-muted select-all">{PROFILE.email}</p>
          </div>
        </div>

        <p className="text-center font-mono text-xs text-ink-muted pt-4">
          © 2026 Charan Teja · B.Tech CSE (AI &amp; ML)
        </p>
      </div>
    </section>
  );
}
