import { useEffect, useState } from 'react';

interface LoaderHudProps {
  ready: boolean;
}

export default function LoaderHud({ ready }: LoaderHudProps) {
  const [progress, setProgress] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setProgress((prev) => {
        const next = Math.min(100, prev + 25);
        if (next >= 100) {
          window.clearInterval(interval);
        }
        return next;
      });
    }, 55);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (ready && progress >= 100) {
      const timeout = window.setTimeout(() => setDismissed(true), 320);
      return () => window.clearTimeout(timeout);
    }
  }, [ready, progress]);

  if (dismissed) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed bottom-5 right-5 z-50 glass-panel rounded-xl px-4 py-3 flex items-center gap-3 pointer-events-none transition-opacity duration-300 ${
        ready && progress >= 100 ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <span className="w-2 h-2 rounded-full bg-neon-cyan shadow-[0_0_8px_#00F0FF]" />
      <span className="font-mono text-xs text-ink-primary">WebGL World</span>
      <div className="w-20 h-1 bg-void-surface rounded-full overflow-hidden border border-neon-cyan/20">
        <div
          className="h-full bg-gradient-to-r from-neon-cyan via-neon-violet to-neon-magenta transition-[width] duration-150"
          style={{ width: `${progress}%` }}
        />
      </div>
      <span className="font-mono text-xs text-neon-cyan tabular-nums">{progress}%</span>
    </div>
  );
}
