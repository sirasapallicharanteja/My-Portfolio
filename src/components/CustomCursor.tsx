import { useEffect, useState } from 'react';

export default function CustomCursor() {
  const [pos, setPos] = useState({ x: -100, y: -100 });
  const [isHover, setIsHover] = useState(false);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const finePointer = window.matchMedia?.('(pointer: fine)').matches;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reducedMotion) return;

    setEnabled(true);

    const onMove = (e: MouseEvent) => {
      setPos({ x: e.clientX, y: e.clientY });
      const target = e.target as HTMLElement | null;
      setIsHover(Boolean(target?.closest('a, button, input, textarea, [role="button"], .hoverable')));
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 pointer-events-none z-[9999] transition-[width,height] duration-150"
      style={{
        width: isHover ? 34 : 24,
        height: isHover ? 34 : 24,
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%) rotate(${isHover ? 36 : 0}deg)`,
        transition: 'transform 120ms cubic-bezier(0.16, 1, 0.3, 1), width 150ms ease, height 150ms ease',
      }}
    >
      <svg
        viewBox="0 0 24 24"
        className="w-full h-full"
        style={{
          filter: isHover
            ? 'drop-shadow(0 0 10px rgba(255, 46, 147, 0.85))'
            : 'drop-shadow(0 0 8px rgba(0, 240, 255, 0.75))',
        }}
      >
        <path
          d="M12 1.8L14.85 8.6L22.2 9.25L16.6 14.05L18.3 21.25L12 17.4L5.7 21.25L7.4 14.05L1.8 9.25L9.15 8.6L12 1.8Z"
          fill={isHover ? 'rgba(255, 46, 147, 0.28)' : 'rgba(0, 240, 255, 0.16)'}
          stroke={isHover ? '#FF2E93' : '#00F0FF'}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
