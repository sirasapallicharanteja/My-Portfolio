import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { ProjectItem } from '../../data/portfolioData';

interface ProjectModalProps {
  project: ProjectItem | null;
  onClose: () => void;
}

export default function ProjectModal({ project, onClose }: ProjectModalProps) {
  useEffect(() => {
    if (!project) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project, onClose]);

  if (!project) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-void/85 flex items-center justify-center p-4"
    >
      <div className="glass-panel rounded-xl max-w-lg w-full p-6 flex flex-col gap-4 border-neon-cyan/40">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="font-mono text-xs uppercase text-neon-cyan">{project.status}</span>
            <h3 id="modal-title" className="font-display text-2xl font-bold text-ink-primary">
              {project.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project details"
            className="hoverable w-9 h-9 rounded-full border border-neon-cyan/30 flex items-center justify-center text-ink-primary hover:border-neon-magenta cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="font-body text-sm text-ink-muted leading-relaxed">{project.summary}</p>
        <div className="pt-2 border-t border-neon-cyan/15 font-mono text-xs text-neon-violet">
          Focus: {project.focus}
        </div>
      </div>
    </div>
  );
}
