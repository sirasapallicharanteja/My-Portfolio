import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Glasses } from 'lucide-react';
import { PROFILE, SLIDES } from '../data/portfolioData';

interface NavbarProps {
  activeSlide: number;
  onSelectSlide: (index: number) => void;
  vrSupported: boolean;
  onEnterVr: (() => void) | null;
}

export default function Navbar({
  activeSlide,
  onSelectSlide,
  vrSupported,
  onEnterVr,
}: NavbarProps) {
  const [audioOn, setAudioOn] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  useEffect(() => {
    return () => {
      try {
        oscRef.current?.stop();
        audioCtxRef.current?.close();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const toggleAudio = async () => {
    if (!audioOn) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;

      const ctx = audioCtxRef.current ?? new AC();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 110;
      gain.gain.value = 0.025;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();

      oscRef.current = osc;
      gainRef.current = gain;
      setAudioOn(true);
    } else {
      try {
        oscRef.current?.stop();
        oscRef.current?.disconnect();
        gainRef.current?.disconnect();
      } catch {
        // Ignore stop errors
      }
      oscRef.current = null;
      gainRef.current = null;
      setAudioOn(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 relative bg-[#050612]/92 border-b border-neon-cyan/20 shadow-[0_6px_32px_rgba(0,0,0,0.45)]">
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-neon-cyan/60 to-transparent" />
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onSelectSlide(0)}
          className="hoverable flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan rounded whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-neon-cyan to-neon-magenta shadow-[0_0_12px_#00F0FF]" />
          <span className="font-display font-bold text-base tracking-wide text-ink-primary">
            {PROFILE.brand}
          </span>
        </button>

        <nav aria-label="Virtual zones" className="hidden md:flex items-center gap-3.5 lg:gap-4">
          {SLIDES.map((slide) => {
            const isActive = slide.index === activeSlide;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => onSelectSlide(slide.index)}
                aria-current={isActive ? 'page' : undefined}
                className={`hoverable relative font-mono text-xs uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan rounded px-1 py-1.5 ${
                  isActive
                    ? 'text-neon-cyan font-semibold'
                    : 'text-ink-muted hover:text-neon-cyan'
                }`}
              >
                {slide.navLabel}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-1 -bottom-[1px] h-[2px] rounded-full bg-gradient-to-r from-neon-cyan via-neon-violet to-neon-magenta shadow-[0_0_10px_rgba(0,240,255,0.8)]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {vrSupported && onEnterVr && (
            <button
              type="button"
              onClick={onEnterVr}
              className="hoverable inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-neon-violet/50 bg-neon-violet/15 font-mono text-xs text-ink-primary hover:border-neon-cyan cursor-pointer whitespace-nowrap shrink-0"
            >
              <Glasses className="w-4 h-4" aria-hidden="true" />
              <span>Enter VR</span>
            </button>
          )}
          <button
            type="button"
            aria-pressed={audioOn}
            onClick={toggleAudio}
            className={`hoverable inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border font-mono text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan ${
              audioOn
                ? 'border-neon-cyan bg-neon-cyan/15 text-neon-cyan'
                : 'border-neon-cyan/30 bg-void-surface/85 text-ink-muted hover:text-neon-cyan hover:border-neon-cyan'
            }`}
          >
            {audioOn ? (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{audioOn ? 'Audio: On' : 'Audio: Off'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
