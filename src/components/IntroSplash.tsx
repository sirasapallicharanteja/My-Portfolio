import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

interface IntroSplashProps {
  onComplete: () => void;
}

const FIRST_NAME = 'CHARAN'.split('');
const LAST_NAME = 'TEJA'.split('');
const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const EASE_IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];

interface WarpStar {
  x: number;
  y: number;
  z: number;
  prevZ: number;
  color: string;
  size: number;
  twinklePhase: number;
}

/**
 * Lightweight 2D warp-speed starfield & volumetric aurora glow canvas.
 * Runs only while the intro overlay is mounted and cleans up on unmount.
 */
function WarpStarfieldCanvas({ active }: { active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = ['#00F0FF', '#7DD3FC', '#A855F7', '#FF2E93', '#FFFFFF'];
    const starCount = window.innerWidth < 640 ? 48 : 88;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    const startTime = performance.now();

    const makeStar = (initialSpread = false): WarpStar => {
      const z = initialSpread ? Math.random() * 1100 + 80 : 1000 + Math.random() * 350;
      return {
        x: (Math.random() - 0.5) * 1800,
        y: (Math.random() - 0.5) * 1100,
        z,
        prevZ: z,
        color: palette[Math.floor(Math.random() * palette.length)],
        size: 0.9 + Math.random() * 1.9,
        twinklePhase: Math.random() * Math.PI * 2,
      };
    };

    const stars: WarpStar[] = Array.from({ length: starCount }, () => makeStar(true));

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const draw = (now: number) => {
      const elapsed = (now - startTime) / 1000;
      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;

      // Dynamic warp speed: brisk launch -> silky cruise -> slow dramatic settle
      const warpSpeed =
        elapsed < 0.75
          ? 24 + elapsed * 18
          : elapsed < 1.9
            ? Math.max(4.5, 37 - (elapsed - 0.75) * 26)
            : 4.2;

      // Subtle breathing nebula blooms behind the center stage
      const pulse = 0.85 + Math.sin(elapsed * 2.1) * 0.15;
      const g1 = ctx.createRadialGradient(cx - width * 0.12, cy - height * 0.05, 0, cx - width * 0.12, cy - height * 0.05, Math.max(width, height) * 0.42);
      g1.addColorStop(0, `rgba(0, 240, 255, ${0.13 * pulse})`);
      g1.addColorStop(0.5, `rgba(138, 43, 226, ${0.06 * pulse})`);
      g1.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      const g2 = ctx.createRadialGradient(cx + width * 0.14, cy + height * 0.06, 0, cx + width * 0.14, cy + height * 0.06, Math.max(width, height) * 0.38);
      g2.addColorStop(0, `rgba(255, 46, 147, ${0.1 * pulse})`);
      g2.addColorStop(0.45, `rgba(138, 43, 226, ${0.07 * pulse})`);
      g2.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, width, height);

      // Perspective star streaks
      const fov = Math.min(width, height) * 0.65;
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        s.prevZ = s.z;
        s.z -= warpSpeed;

        if (s.z <= 28) {
          const fresh = makeStar(false);
          s.x = fresh.x;
          s.y = fresh.y;
          s.z = fresh.z;
          s.prevZ = fresh.z;
          s.color = fresh.color;
          s.size = fresh.size;
          continue;
        }

        const sx = cx + (s.x / s.z) * fov;
        const sy = cy + (s.y / s.z) * fov;
        const px = cx + (s.x / s.prevZ) * fov;
        const py = cy + (s.y / s.prevZ) * fov;

        if (sx < -60 || sx > width + 60 || sy < -60 || sy > height + 60) continue;

        const depth = 1 - s.z / 1350;
        const twinkle = 0.72 + Math.sin(elapsed * 4.5 + s.twinklePhase) * 0.28;
        const alpha = Math.min(0.95, Math.max(0.08, depth * 0.92 * twinkle));
        const r = Math.max(0.55, depth * s.size * 1.45);

        ctx.save();
        ctx.globalAlpha = alpha * 0.75;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = r * 0.9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(sx, sy);
        ctx.stroke();

        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(sx, sy, r * 0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full"
    />
  );
}

export default function IntroSplash({ onComplete }: IntroSplashProps) {
  const shouldReduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(true);
  const completedRef = useRef(false);

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setVisible(false);
  }, []);

  useEffect(() => {
    const durationMs = shouldReduceMotion ? 600 : 3250;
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
      y: shouldReduceMotion ? 0 : 52,
      z: shouldReduceMotion ? 0 : -190,
      rotateX: shouldReduceMotion ? 0 : 80,
      rotateY: shouldReduceMotion ? 0 : -18,
      scale: shouldReduceMotion ? 1 : 0.68,
      filter: shouldReduceMotion ? 'blur(0px)' : 'blur(14px)',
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
            duration: 0.72,
            delay: 0.26 + index * 0.054,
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
            transition: { duration: shouldReduceMotion ? 0.22 : 0.72, ease: EASE_IN_OUT },
          }}
          className="fixed inset-0 z-[100] intro-backdrop flex flex-col items-center justify-center overflow-hidden select-none"
        >
          {/* Warp-speed starfield & volumetric aurora blooms */}
          {!shouldReduceMotion && <WarpStarfieldCanvas active={visible} />}

          {/* Ambient perspective depth grid */}
          {!shouldReduceMotion && (
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0, scale: 1.16 }}
              animate={{ opacity: 0.52, scale: 1 }}
              exit={{ opacity: 0, scale: 1.24 }}
              transition={{ duration: 1.5, ease: EASE_OUT_EXPO }}
              className="intro-grid-floor pointer-events-none absolute inset-x-[-20%] bottom-[-18%] h-[58vh]"
            />
          )}

          {/* Central volumetric glow orb that blooms & pulses with the light sweep */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{
              opacity: shouldReduceMotion ? 0.55 : [0, 0.75, 1, 0.68],
              scale: shouldReduceMotion ? 1 : [0.5, 1.04, 1.28, 1.08],
            }}
            exit={{ opacity: 0, scale: 1.48 }}
            transition={{
              duration: shouldReduceMotion ? 0.4 : 2.9,
              times: shouldReduceMotion ? undefined : [0, 0.34, 0.66, 1],
              ease: EASE_OUT_EXPO,
            }}
            className="pointer-events-none intro-core-glow absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(98vw,940px)] h-[min(62vh,460px)] rounded-full"
          />

          {/* Twin counter-rotating orbital energy rings */}
          {!shouldReduceMotion && (
            <>
              <motion.div
                aria-hidden="true"
                initial={{ opacity: 0, scale: 0.4, rotate: -24 }}
                animate={{ opacity: [0, 0.52, 0.24], scale: [0.4, 1.02, 1.12], rotate: 38 }}
                exit={{ opacity: 0, scale: 1.45, rotate: 64 }}
                transition={{ duration: 3.1, times: [0, 0.42, 1], ease: EASE_OUT_EXPO }}
                className="pointer-events-none intro-orbit-outer absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(86vw,700px)] h-[min(86vw,700px)] rounded-full"
              >
                <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-neon-cyan shadow-[0_0_16px_#00F0FF,0_0_28px_#00F0FF]" />
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-neon-magenta shadow-[0_0_14px_#FF2E93,0_0_26px_#FF2E93]" />
              </motion.div>

              <motion.div
                aria-hidden="true"
                initial={{ opacity: 0, scale: 0.32, rotate: 30 }}
                animate={{ opacity: [0, 0.4, 0.18], scale: [0.32, 0.92, 1.02], rotate: -48 }}
                exit={{ opacity: 0, scale: 1.32, rotate: -72 }}
                transition={{ duration: 3.1, times: [0, 0.45, 1], ease: EASE_OUT_EXPO }}
                className="pointer-events-none intro-orbit-inner absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(68vw,520px)] h-[min(68vw,520px)] rounded-full"
              />
            </>
          )}

          {/* Opening shockwave ring */}
          {!shouldReduceMotion && (
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0, scale: 0.15 }}
              animate={{ opacity: [0, 0.72, 0], scale: [0.15, 1.55, 1.9] }}
              transition={{ duration: 1.25, times: [0, 0.28, 1], ease: EASE_OUT_EXPO }}
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(76vw,560px)] h-[min(76vw,560px)] rounded-full border border-neon-cyan/55 shadow-[0_0_40px_rgba(0,240,255,0.45)]"
            />
          )}

          {/* Cinema top & bottom velvet letterbox bars parting on exit */}
          {!shouldReduceMotion && (
            <>
              <motion.div
                aria-hidden="true"
                initial={{ scaleY: 1 }}
                animate={{ scaleY: 1 }}
                exit={{ scaleY: 0, transition: { duration: 0.65, ease: EASE_IN_OUT } }}
                className="pointer-events-none absolute inset-x-0 top-0 h-[7vh] max-h-14 origin-top bg-[#030308] border-b border-white/[0.06]"
              />
              <motion.div
                aria-hidden="true"
                initial={{ scaleY: 1 }}
                animate={{ scaleY: 1 }}
                exit={{ scaleY: 0, transition: { duration: 0.65, ease: EASE_IN_OUT } }}
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[7vh] max-h-14 origin-bottom bg-[#030308] border-t border-white/[0.06]"
              />
            </>
          )}

          {/* Subtle cinematic corner frame ticks */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-6 sm:inset-10">
            <motion.span
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 0.62, scale: 1 }}
              transition={{ duration: 0.85, delay: 0.14, ease: EASE_OUT_EXPO }}
              className="absolute top-0 left-0 w-7 h-7 border-t border-l border-neon-cyan/60"
            />
            <motion.span
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 0.62, scale: 1 }}
              transition={{ duration: 0.85, delay: 0.14, ease: EASE_OUT_EXPO }}
              className="absolute top-0 right-0 w-7 h-7 border-t border-r border-neon-cyan/60"
            />
            <motion.span
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 0.62, scale: 1 }}
              transition={{ duration: 0.85, delay: 0.14, ease: EASE_OUT_EXPO }}
              className="absolute bottom-0 left-0 w-7 h-7 border-b border-l border-neon-magenta/60"
            />
            <motion.span
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 0.62, scale: 1 }}
              transition={{ duration: 0.85, delay: 0.14, ease: EASE_OUT_EXPO }}
              className="absolute bottom-0 right-0 w-7 h-7 border-b border-r border-neon-magenta/60"
            />
          </div>

          {/* Centerpiece Stage */}
          <motion.div
            initial={{ scale: 1 }}
            exit={{
              scale: shouldReduceMotion ? 1 : 1.12,
              y: shouldReduceMotion ? 0 : -16,
              filter: shouldReduceMotion ? 'blur(0px)' : 'blur(10px)',
              transition: { duration: 0.66, ease: EASE_IN_OUT },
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
                  duration: 0.92,
                  times: [0, 0.38, 1],
                  ease: EASE_OUT_EXPO,
                }}
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 w-[min(94vw,860px)] h-[2px] bg-gradient-to-r from-transparent via-neon-cyan to-transparent shadow-[0_0_28px_rgba(0,240,255,0.95),0_0_48px_rgba(255,46,147,0.45)]"
              />
            )}

            {/* Quiet editorial intro lead-in */}
            <motion.p
              initial={{ opacity: 0, y: shouldReduceMotion ? 0 : -10 }}
              animate={{ opacity: 0.78, y: 0 }}
              transition={{
                duration: shouldReduceMotion ? 0.2 : 0.7,
                delay: shouldReduceMotion ? 0.04 : 0.16,
                ease: EASE_OUT_EXPO,
              }}
              className="mb-4 sm:mb-5 font-mono text-[10px] sm:text-xs uppercase tracking-[0.38em] text-neon-cyan/85 pl-[0.38em]"
            >
              Welcome to the portfolio of
            </motion.p>

            {/* Outer neon-glow wrapper — keeps drop-shadow intact while child letters animate blur() */}
            <motion.div
              className="relative inline-flex flex-col items-center intro-wordmark-glow"
              initial={shouldReduceMotion ? { scale: 1 } : { scale: 0.94 }}
              animate={{ scale: 1 }}
              transition={{ duration: 2.3, ease: EASE_OUT_EXPO }}
            >
              <motion.h1
                aria-label="CHARAN TEJA"
                initial={
                  shouldReduceMotion
                    ? undefined
                    : { letterSpacing: '0.26em' }
                }
                animate={
                  shouldReduceMotion
                    ? undefined
                    : { letterSpacing: '0.16em' }
                }
                transition={{ duration: 1.5, delay: 0.22, ease: EASE_OUT_EXPO }}
                className="font-display font-extrabold uppercase leading-[0.95] flex flex-wrap items-center justify-center gap-x-[0.36em] gap-y-1 pl-[0.16em]"
                style={{
                  fontSize: 'clamp(2.45rem, 9.6vw, 7.6rem)',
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
              </motion.h1>

              {/* Diagonal cyan-white-magenta light sweep AFTER all letters finish settling */}
              {!shouldReduceMotion && (
                <motion.div
                  aria-hidden="true"
                  initial={{
                    clipPath: 'polygon(-26% -12%, -4% -12%, -18% 112%, -40% 112%)',
                    opacity: 0,
                    letterSpacing: '0.16em',
                  }}
                  animate={{
                    clipPath: [
                      'polygon(-26% -12%, -4% -12%, -18% 112%, -40% 112%)',
                      'polygon(114% -12%, 140% -12%, 126% 112%, 100% 112%)',
                    ],
                    opacity: [0, 1, 1, 0],
                  }}
                  transition={{
                    clipPath: { duration: 1.05, delay: 1.38, ease: EASE_IN_OUT },
                    opacity: {
                      duration: 1.05,
                      delay: 1.38,
                      times: [0, 0.1, 0.88, 1],
                      ease: 'linear',
                    },
                  }}
                  className="pointer-events-none absolute inset-0 flex flex-wrap items-center justify-center gap-x-[0.36em] gap-y-1 pl-[0.16em] font-display font-extrabold uppercase leading-[0.95] will-change-[clip-path,opacity]"
                  style={{ fontSize: 'clamp(2.45rem, 9.6vw, 7.6rem)' }}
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

              {/* Subtle second-pass prism glint line along bottom of letters */}
              {!shouldReduceMotion && (
                <motion.div
                  aria-hidden="true"
                  initial={{ x: '-52%', opacity: 0 }}
                  animate={{ x: ['-52%', '52%'], opacity: [0, 1, 0] }}
                  transition={{
                    duration: 1.08,
                    delay: 1.36,
                    times: [0, 0.5, 1],
                    ease: EASE_IN_OUT,
                  }}
                  className="pointer-events-none absolute -bottom-3.5 left-1/2 -translate-x-1/2 w-[58%] h-[2px] bg-gradient-to-r from-transparent via-white to-transparent shadow-[0_0_26px_rgba(0,240,255,0.95),0_0_46px_rgba(255,46,147,0.62)]"
                />
              )}
            </motion.div>

            {/* Expanding luminous accent divider with center star flare */}
            <div className="relative mt-6 sm:mt-7 flex items-center justify-center">
              <motion.div
                aria-hidden="true"
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 1 }}
                transition={{
                  duration: shouldReduceMotion ? 0.2 : 0.8,
                  delay: shouldReduceMotion ? 0.05 : 1.3,
                  ease: EASE_OUT_EXPO,
                }}
                className="h-[1.5px] w-[min(76vw,480px)] origin-center bg-gradient-to-r from-transparent via-neon-cyan to-transparent shadow-[0_0_18px_rgba(0,240,255,0.75)]"
              />
              {!shouldReduceMotion && (
                <motion.span
                  aria-hidden="true"
                  initial={{ opacity: 0, scale: 0, rotate: 45 }}
                  animate={{ opacity: [0, 1, 0.45], scale: [0, 1.45, 0.9], rotate: 45 }}
                  transition={{ duration: 0.9, delay: 1.65, times: [0, 0.4, 1], ease: EASE_OUT_EXPO }}
                  className="absolute w-2 h-2 bg-white shadow-[0_0_16px_#FFFFFF,0_0_28px_#00F0FF,0_0_42px_#FF2E93]"
                />
              )}
            </div>

            {/* Minimal subtitle lockup */}
            <motion.p
              initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 14, letterSpacing: '0.26em' }}
              animate={{ opacity: 0.94, y: 0, letterSpacing: '0.36em' }}
              transition={{
                duration: shouldReduceMotion ? 0.2 : 0.78,
                delay: shouldReduceMotion ? 0.08 : 1.48,
                ease: EASE_OUT_EXPO,
              }}
              className="mt-4 font-mono text-[10px] sm:text-xs uppercase text-ink-muted pl-[0.36em]"
            >
              AI &amp; ML <span className="text-neon-cyan mx-1.5">·</span> Computer Science{' '}
              <span className="text-neon-magenta mx-1.5">·</span> Developer
            </motion.p>
          </motion.div>

          {/* Subtle progress hairline inside bottom letterbox edge */}
          {!shouldReduceMotion && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-white/5 z-20">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 3.15, ease: [0.22, 1, 0.36, 1] }}
                className="h-full w-full origin-left bg-gradient-to-r from-neon-cyan via-neon-violet to-neon-magenta"
              />
            </div>
          )}

          {/* Non-blocking Skip control */}
          <button
            type="button"
            onClick={finishIntro}
            aria-label="Skip intro animation"
            className="hoverable fixed bottom-6 right-6 z-30 px-4 py-1.5 rounded-full border border-white/15 bg-void-surface/85 font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted hover:text-neon-cyan hover:border-neon-cyan/50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
          >
            Skip
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
