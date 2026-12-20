import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

interface IntroSplashProps {
  onComplete: () => void;
}

const FIRST_NAME = 'CHARAN'.split('');
const LAST_NAME = 'TEJA'.split('');
const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const EASE_IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];

interface LightParticle {
  id: number;
  left: string;
  top: string;
  size: number;
  duration: number;
  delay: number;
  driftX: number;
  driftY: number;
  color: string;
  opacity: number;
}

function createParticles(): LightParticle[] {
  const palette = ['#00F0FF', '#A855F7', '#FF2E93', '#FFFFFF'];
  return Array.from({ length: 32 }, (_, idx) => {
    const seed = (idx * 73 + 19) % 97;
    const seed2 = (idx * 41 + 11) % 89;
    const seed3 = (idx * 29 + 7) % 53;
    return {
      id: idx,
      left: `${5 + (seed / 97) * 90}%`,
      top: `${10 + (seed2 / 89) * 80}%`,
      size: 1.4 + (seed3 % 3) * 1.0,
      duration: 2.8 + (seed3 % 5) * 0.38,
      delay: (idx % 10) * 0.12,
      driftX: (idx % 2 === 0 ? 1 : -1) * (8 + (seed3 % 22)),
      driftY: -(26 + (seed3 % 34)),
      color: palette[idx % palette.length],
      opacity: 0.28 + (idx % 5) * 0.14,
    };
  });
}

export default function IntroSplash({ onComplete }: IntroSplashProps) {
  const shouldReduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(true);
  const completedRef = useRef(false);
  const particles = useMemo(() => createParticles(), []);

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setVisible(false);
  }, []);

  useEffect(() => {
    // Reduced-motion gets a swift, calm reveal; full experience plays ~3.0s before dissolving
    const durationMs = shouldReduceMotion ? 600 : 3000;
    const timer = window.setTimeout(finishIntro, durationMs);
    return () => window.clearTimeout(timer);
  }, [finishIntro, shouldReduceMotion]);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        finishIntro();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finishIntro, visible]);

  const letterVariants = {
    hidden: {
      opacity: 0,
      y: shouldReduceMotion ? 0 : 48,
      z: shouldReduceMotion ? 0 : -150,
      rotateX: shouldReduceMotion ? 0 : 76,
      rotateY: shouldReduceMotion ? 0 : -16,
      scale: shouldReduceMotion ? 1 : 0.72,
      filter: shouldReduceMotion ? 'blur(0px)' : 'blur(12px)',
    },
    visible: (index: number) => ({
      opacity: 1,
      y: 0,
      z: 0,
      rotateX: 0,
      rotateY: 0,
      scale: 1,
      filter: 'blur(0px)',
      transition: shouldReduceMotion
        ? { duration: 0.25 }
        : {
            duration: 0.68,
            delay: 0.22 + index * 0.052,
            ease: EASE_OUT_EXPO,
          },
    }),
  };

  return (
    <AnimatePresence onExitComplete={onComplete}>
      {visible && (
        <motion.div
          key="portfolio-intro-splash"
          role="dialog"
          aria-modal="true"
          aria-label="Charan Teja portfolio introduction"
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            pointerEvents: 'none',
            transition: { duration: shouldReduceMotion ? 0.22 : 0.68, ease: EASE_IN_OUT },
          }}
          className="fixed inset-0 z-[100] intro-backdrop flex flex-col items-center justify-center overflow-hidden select-none"
        >
          {/* Ambient perspective depth grid */}
          {!shouldReduceMotion && (
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0, scale: 1.12 }}
              animate={{ opacity: 0.48, scale: 1 }}
              exit={{ opacity: 0, scale: 1.18 }}
              transition={{ duration: 1.45, ease: EASE_OUT_EXPO }}
              className="intro-grid-floor pointer-events-none absolute inset-x-[-20%] bottom-[-18%] h-[58vh]"
            />
          )}

          {/* Central volumetric glow orb that blooms & pulses with the light sweep */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.55 }}
            animate={{
              opacity: shouldReduceMotion ? 0.55 : [0, 0.72, 0.98, 0.65],
              scale: shouldReduceMotion ? 1 : [0.55, 1.05, 1.24, 1.06],
            }}
            exit={{ opacity: 0, scale: 1.42 }}
            transition={{
              duration: shouldReduceMotion ? 0.4 : 2.6,
              times: shouldReduceMotion ? undefined : [0, 0.35, 0.68, 1],
              ease: EASE_OUT_EXPO,
            }}
            className="pointer-events-none intro-core-glow absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(96vw,880px)] h-[min(58vh,430px)] rounded-full"
          />

          {/* Subtle expanding energy ring */}
          {!shouldReduceMotion && (
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0, scale: 0.45 }}
              animate={{ opacity: [0, 0.45, 0.14], scale: [0.45, 1.08, 1.26] }}
              exit={{ opacity: 0, scale: 1.45 }}
              transition={{ duration: 2.3, times: [0, 0.45, 1], ease: EASE_OUT_EXPO }}
              className="pointer-events-none intro-energy-ring absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(78vw,640px)] h-[min(78vw,640px)] rounded-full"
            />
          )}

          {/* Floating luminous starlight particles */}
          {!shouldReduceMotion && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {particles.map((p) => (
                <motion.span
                  key={p.id}
                  initial={{ opacity: 0, y: 20, x: 0, scale: 0.5 }}
                  animate={{
                    opacity: [0, p.opacity, p.opacity * 0.65, 0],
                    y: p.driftY,
                    x: p.driftX,
                    scale: [0.5, 1.2, 0.8],
                  }}
                  transition={{
                    duration: p.duration,
                    delay: p.delay,
                    ease: 'easeOut',
                  }}
                  style={{
                    left: p.left,
                    top: p.top,
                    width: `${p.size}px`,
                    height: `${p.size}px`,
                    backgroundColor: p.color,
                    boxShadow: `0 0 ${p.size * 5}px ${p.color}`,
                  }}
                  className="absolute rounded-full"
                />
              ))}
            </div>
          )}

          {/* Subtle cinematic corner frame ticks */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-5 sm:inset-8">
            <motion.span
              initial={{ opacity: 0, scale: 0.82 }}
              animate={{ opacity: 0.58, scale: 1 }}
              transition={{ duration: 0.8, delay: 0.12, ease: EASE_OUT_EXPO }}
              className="absolute top-0 left-0 w-7 h-7 border-t border-l border-neon-cyan/55"
            />
            <motion.span
              initial={{ opacity: 0, scale: 0.82 }}
              animate={{ opacity: 0.58, scale: 1 }}
              transition={{ duration: 0.8, delay: 0.12, ease: EASE_OUT_EXPO }}
              className="absolute top-0 right-0 w-7 h-7 border-t border-r border-neon-cyan/55"
            />
            <motion.span
              initial={{ opacity: 0, scale: 0.82 }}
              animate={{ opacity: 0.58, scale: 1 }}
              transition={{ duration: 0.8, delay: 0.12, ease: EASE_OUT_EXPO }}
              className="absolute bottom-0 left-0 w-7 h-7 border-b border-l border-neon-magenta/55"
            />
            <motion.span
              initial={{ opacity: 0, scale: 0.82 }}
              animate={{ opacity: 0.58, scale: 1 }}
              transition={{ duration: 0.8, delay: 0.12, ease: EASE_OUT_EXPO }}
              className="absolute bottom-0 right-0 w-7 h-7 border-b border-r border-neon-magenta/55"
            />
          </div>

          {/* Centerpiece Stage */}
          <motion.div
            initial={{ scale: 1 }}
            exit={{
              scale: shouldReduceMotion ? 1 : 1.075,
              y: shouldReduceMotion ? 0 : -14,
              filter: shouldReduceMotion ? 'blur(0px)' : 'blur(8px)',
              transition: { duration: 0.62, ease: EASE_IN_OUT },
            }}
            className="relative z-10 flex flex-col items-center px-6 text-center"
            style={{ perspective: '1400px' }}
          >
            {/* Opening laser ignition streak */}
            {!shouldReduceMotion && (
              <motion.div
                aria-hidden="true"
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: [0, 1, 1], opacity: [0, 1, 0] }}
                transition={{
                  duration: 0.95,
                  times: [0, 0.42, 1],
                  ease: EASE_OUT_EXPO,
                }}
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 w-[min(90vw,780px)] h-[1.5px] bg-gradient-to-r from-transparent via-neon-cyan to-transparent shadow-[0_0_24px_rgba(0,240,255,0.9)]"
              />
            )}

            {/* Outer neon-glow wrapper — keeps drop-shadow intact while child letters animate blur() */}
            <motion.div
              className="relative inline-flex flex-col items-center intro-wordmark-glow"
              initial={shouldReduceMotion ? { scale: 1 } : { scale: 0.96 }}
              animate={{ scale: 1 }}
              transition={{ duration: 2.2, ease: EASE_OUT_EXPO }}
            >
              <h1
                aria-label="CHARAN TEJA"
                className="font-display font-extrabold uppercase leading-[0.95] tracking-[0.14em] sm:tracking-[0.2em] flex flex-wrap items-center justify-center gap-x-[0.38em] gap-y-1 pl-[0.14em] sm:pl-[0.2em]"
                style={{
                  fontSize: 'clamp(2.35rem, 9.2vw, 7.2rem)',
                  transformStyle: 'preserve-3d',
                }}
              >
                <span className="inline-flex whitespace-nowrap" style={{ transformStyle: 'preserve-3d' }}>
                  {FIRST_NAME.map((char, idx) => (
                    <motion.span
                      key={`first-${char}-${idx}`}
                      custom={idx}
                      variants={letterVariants}
                      initial="hidden"
                      animate="visible"
                      className="intro-letter inline-block will-change-transform"
                    >
                      {char}
                    </motion.span>
                  ))}
                </span>

                <span className="inline-flex whitespace-nowrap" style={{ transformStyle: 'preserve-3d' }}>
                  {LAST_NAME.map((char, idx) => (
                    <motion.span
                      key={`last-${char}-${idx}`}
                      custom={FIRST_NAME.length + idx}
                      variants={letterVariants}
                      initial="hidden"
                      animate="visible"
                      className="intro-letter inline-block will-change-transform"
                    >
                      {char}
                    </motion.span>
                  ))}
                </span>
              </h1>

              {/* Diagonal cyan-white-magenta light sweep AFTER all letters finish settling */}
              {!shouldReduceMotion && (
                <motion.div
                  aria-hidden="true"
                  initial={{
                    clipPath: 'polygon(-26% -12%, -6% -12%, -20% 112%, -40% 112%)',
                    opacity: 0,
                  }}
                  animate={{
                    clipPath: [
                      'polygon(-26% -12%, -6% -12%, -20% 112%, -40% 112%)',
                      'polygon(114% -12%, 138% -12%, 124% 112%, 100% 112%)',
                    ],
                    opacity: [0, 1, 1, 0],
                  }}
                  transition={{
                    clipPath: { duration: 1.0, delay: 1.32, ease: EASE_IN_OUT },
                    opacity: {
                      duration: 1.0,
                      delay: 1.32,
                      times: [0, 0.1, 0.88, 1],
                      ease: 'linear',
                    },
                  }}
                  className="pointer-events-none absolute inset-0 flex flex-wrap items-center justify-center gap-x-[0.38em] gap-y-1 pl-[0.14em] sm:pl-[0.2em] font-display font-extrabold uppercase leading-[0.95] tracking-[0.14em] sm:tracking-[0.2em] will-change-[clip-path,opacity]"
                  style={{ fontSize: 'clamp(2.35rem, 9.2vw, 7.2rem)' }}
                >
                  <span className="inline-flex whitespace-nowrap">
                    {FIRST_NAME.map((char, idx) => (
                      <span key={`sweep-f-${char}-${idx}`} className="intro-sweep-letter inline-block">
                        {char}
                      </span>
                    ))}
                  </span>
                  <span className="inline-flex whitespace-nowrap">
                    {LAST_NAME.map((char, idx) => (
                      <span key={`sweep-l-${char}-${idx}`} className="intro-sweep-letter inline-block">
                        {char}
                      </span>
                    ))}
                  </span>
                </motion.div>
              )}

              {/* Subtle traveling flare glint crossing right along the bottom edge */}
              {!shouldReduceMotion && (
                <motion.div
                  aria-hidden="true"
                  initial={{ x: '-45%', opacity: 0 }}
                  animate={{ x: ['-45%', '45%'], opacity: [0, 0.95, 0] }}
                  transition={{
                    duration: 1.05,
                    delay: 1.3,
                    times: [0, 0.5, 1],
                    ease: EASE_IN_OUT,
                  }}
                  className="pointer-events-none absolute -bottom-3 left-1/2 -translate-x-1/2 w-[55%] h-[2px] bg-gradient-to-r from-transparent via-white to-transparent shadow-[0_0_24px_rgba(0,240,255,0.95),0_0_40px_rgba(255,46,147,0.55)]"
                />
              )}
            </motion.div>

            {/* Expanding luminous hairline accent divider */}
            <motion.div
              aria-hidden="true"
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{
                duration: shouldReduceMotion ? 0.2 : 0.78,
                delay: shouldReduceMotion ? 0.05 : 1.24,
                ease: EASE_OUT_EXPO,
              }}
              className="mt-5 sm:mt-6 h-[1.5px] w-[min(74vw,440px)] origin-center bg-gradient-to-r from-transparent via-neon-cyan to-transparent shadow-[0_0_18px_rgba(0,240,255,0.68)]"
            />

            {/* Minimal subtitle lockup */}
            <motion.p
              initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 14, letterSpacing: '0.26em' }}
              animate={{ opacity: 0.92, y: 0, letterSpacing: '0.36em' }}
              transition={{
                duration: shouldReduceMotion ? 0.2 : 0.74,
                delay: shouldReduceMotion ? 0.08 : 1.42,
                ease: EASE_OUT_EXPO,
              }}
              className="mt-4 font-mono text-[10px] sm:text-xs uppercase text-ink-muted pl-[0.36em]"
            >
              AI &amp; ML <span className="text-neon-cyan mx-1.5">·</span> Computer Science{' '}
              <span className="text-neon-magenta mx-1.5">·</span> Developer
            </motion.p>
          </motion.div>

          {/* Subtle progress hairline along bottom edge */}
          {!shouldReduceMotion && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-white/5">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 2.9, ease: [0.22, 1, 0.36, 1] }}
                className="h-full w-full origin-left bg-gradient-to-r from-neon-cyan via-neon-violet to-neon-magenta"
              />
            </div>
          )}

          {/* Non-blocking Skip control */}
          <button
            type="button"
            onClick={finishIntro}
            aria-label="Skip intro animation"
            className="hoverable fixed bottom-6 right-6 z-20 px-4 py-1.5 rounded-full border border-white/15 bg-void-surface/80 font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted hover:text-neon-cyan hover:border-neon-cyan/50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
          >
            Skip
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
