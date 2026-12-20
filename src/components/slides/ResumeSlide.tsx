import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_RESUME,
  RESUME_STORAGE_KEY,
  type ResumeData,
  type ResumeEntryItem,
} from '../../data/resumeData';
import {
  exportResumeToDocx,
  exportResumeToPdf,
  formatResumeAsPlainText,
} from '../../utils/resumeExport';

function safeDisplayUrl(rawUrl: string): string {
  return rawUrl
    .trim()
    .replace(/^https?:\/\/(www\.)?/i, '')
    .replace(/\/$/, '');
}

function isSafeHttpUrl(rawUrl: string | undefined): rawUrl is string {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export default function ResumeSlide() {
  const [resume, setResume] = useState<ResumeData>(() => {
    try {
      const saved = localStorage.getItem(RESUME_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ResumeData;
        if (parsed && typeof parsed.fullName === 'string' && Array.isArray(parsed.projects)) {
          return parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_RESUME;
  });

  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [newCert, setNewCert] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify(resume));
    } catch {
      // Ignore storage errors
    }
  }, [resume]);

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(formatResumeAsPlainText(resume));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setExportError('Unable to copy text to clipboard in this browser.');
    }
  };

  const handleDownloadPdf = () => {
    setExportError(null);
    try {
      exportResumeToPdf(resume);
    } catch {
      setExportError('Failed to generate PDF resume. Please try Print to PDF.');
    }
  };

  const handleDownloadDocx = async () => {
    setExportError(null);
    setExportingDocx(true);
    try {
      await exportResumeToDocx(resume);
    } catch {
      setExportError('Failed to generate DOCX resume.');
    } finally {
      setExportingDocx(false);
    }
  };

  const handleReset = () => {
    setResume(DEFAULT_RESUME);
    try {
      localStorage.removeItem(RESUME_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const updateEntry = (
    section: 'projects' | 'openSource',
    id: string,
    patch: Partial<ResumeEntryItem>
  ) => {
    setResume((prev) => ({
      ...prev,
      [section]: prev[section].map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const validCertifications = resume.certifications.map((c) => c.trim()).filter(Boolean);

  return (
    <section id="zone-resume" className="deck-slide">
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-10 pb-28 min-h-full flex flex-col gap-6">
        <div className="flex flex-col items-center text-center gap-2.5 print:hidden">
          <h2 className="font-display text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-center">
            <span className="hero-vibrant-text">Resume</span>
          </h2>
          <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-ink-muted">
            One-Page Executive Format · ATS-Friendly · PDF &amp; DOCX
          </p>
        </div>

        {/* Sleek Floating Action Dock */}
        <div className="max-w-[856px] mx-auto w-full glass-panel rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 border-neon-cyan/30 print:hidden">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="hoverable inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-neon-cyan via-[#38bdf8] to-neon-violet text-void font-mono text-xs font-bold shadow-[0_0_22px_rgba(0,240,255,0.3)] hover:shadow-[0_0_30px_rgba(0,240,255,0.5)] transition-all cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download PDF</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadDocx}
              disabled={exportingDocx}
              className="hoverable inline-flex items-center gap-2 px-4 py-2 rounded-full border border-neon-cyan/45 bg-neon-cyan/10 font-mono text-xs text-neon-cyan hover:bg-neon-cyan hover:text-void disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{exportingDocx ? 'Generating…' : 'Download DOCX'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="hoverable inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-neon-violet/45 bg-neon-violet/15 font-mono text-xs text-ink-primary hover:border-neon-cyan hover:text-neon-cyan transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Print</span>
            </button>

            <button
              type="button"
              onClick={handleCopyText}
              className="hoverable inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-neon-cyan/25 bg-void-surface/90 font-mono text-xs text-ink-muted hover:text-neon-cyan hover:border-neon-cyan transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-status-done" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{copied ? 'Copied' : 'Copy Text'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className={`hoverable inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border font-mono text-xs transition-colors cursor-pointer whitespace-nowrap ${
                editing
                  ? 'border-neon-magenta bg-neon-magenta/20 text-pink-200'
                  : 'border-neon-cyan/30 bg-void-surface/90 text-ink-primary hover:border-neon-cyan'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{editing ? 'Done Editing' : 'Edit'}</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              title="Reset resume back to default verified details"
              className="hoverable inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-neon-cyan/20 bg-void-surface/90 font-mono text-xs text-ink-muted hover:text-ink-primary hover:border-neon-cyan transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {exportError && (
          <p className="font-mono text-xs text-amber-300 text-center print:hidden">{exportError}</p>
        )}

        <div
          className={`grid grid-cols-1 gap-7 items-start ${
            editing ? 'xl:grid-cols-12' : 'max-w-[856px] mx-auto w-full'
          }`}
        >
          {/* Optional Live Editor Panel */}
          {editing && (
            <div className="xl:col-span-5 glass-panel rounded-2xl p-5 flex flex-col gap-5 print:hidden max-h-[84vh] overflow-y-auto">
              <div className="flex flex-col gap-3">
                <h3 className="font-mono text-xs uppercase tracking-wider text-neon-cyan">
                  Personal &amp; Contact Information
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={resume.fullName}
                    onChange={(e) => setResume((p) => ({ ...p, fullName: e.target.value }))}
                    placeholder="Full Name"
                    className="rounded-lg bg-void/90 border border-neon-cyan/25 px-3 py-2 font-mono text-xs text-ink-primary focus:border-neon-cyan focus:outline-none"
                  />
                  <input
                    type="text"
                    value={resume.phone}
                    onChange={(e) => setResume((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="[Phone Number]"
                    className="rounded-lg bg-void/90 border border-neon-cyan/25 px-3 py-2 font-mono text-xs text-ink-primary focus:border-neon-cyan focus:outline-none"
                  />
                  <input
                    type="text"
                    value={resume.location}
                    onChange={(e) => setResume((p) => ({ ...p, location: e.target.value }))}
                    placeholder="City, Country"
                    className="rounded-lg bg-void/90 border border-neon-cyan/25 px-3 py-2 font-mono text-xs text-ink-primary focus:border-neon-cyan focus:outline-none"
                  />
                  <input
                    type="email"
                    value={resume.email}
                    onChange={(e) => setResume((p) => ({ ...p, email: e.target.value }))}
                    placeholder="Email Address"
                    className="rounded-lg bg-void/90 border border-neon-cyan/25 px-3 py-2 font-mono text-xs text-ink-primary focus:border-neon-cyan focus:outline-none"
                  />
                </div>
                <input
                  type="text"
                  value={resume.headline}
                  onChange={(e) => setResume((p) => ({ ...p, headline: e.target.value }))}
                  placeholder="Professional Headline"
                  className="rounded-lg bg-void/90 border border-neon-cyan/25 px-3 py-2 font-mono text-xs text-ink-primary focus:border-neon-cyan focus:outline-none"
                />
                <input
                  type="url"
                  value={resume.github}
                  onChange={(e) => setResume((p) => ({ ...p, github: e.target.value }))}
                  placeholder="GitHub URL"
                  className="rounded-lg bg-void/90 border border-neon-cyan/25 px-3 py-2 font-mono text-xs text-ink-primary focus:border-neon-cyan focus:outline-none"
                />
                <input
                  type="url"
                  value={resume.linkedin}
                  onChange={(e) => setResume((p) => ({ ...p, linkedin: e.target.value }))}
                  placeholder="LinkedIn URL"
                  className="rounded-lg bg-void/90 border border-neon-cyan/25 px-3 py-2 font-mono text-xs text-ink-primary focus:border-neon-cyan focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="font-mono text-xs uppercase tracking-wider text-neon-cyan">
                  Professional Summary
                </label>
                <textarea
                  rows={4}
                  value={resume.summary}
                  onChange={(e) => setResume((p) => ({ ...p, summary: e.target.value }))}
                  className="rounded-lg bg-void/90 border border-neon-cyan/25 px-3 py-2 font-body text-xs text-ink-primary leading-relaxed focus:border-neon-cyan focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-2">
                <h3 className="font-mono text-xs uppercase tracking-wider text-neon-cyan">
                  Technical Skills
                </h3>
                {resume.skills.map((row) => (
                  <div key={row.id} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={row.category}
                      onChange={(e) =>
                        setResume((p) => ({
                          ...p,
                          skills: p.skills.map((s) =>
                            s.id === row.id ? { ...s, category: e.target.value } : s
                          ),
                        }))
                      }
                      className="rounded-lg bg-void/90 border border-neon-cyan/25 px-2.5 py-1.5 font-mono text-[11px] text-ink-primary focus:border-neon-cyan focus:outline-none"
                    />
                    <input
                      type="text"
                      value={row.items}
                      onChange={(e) =>
                        setResume((p) => ({
                          ...p,
                          skills: p.skills.map((s) =>
                            s.id === row.id ? { ...s, items: e.target.value } : s
                          ),
                        }))
                      }
                      className="sm:col-span-2 rounded-lg bg-void/90 border border-neon-cyan/25 px-2.5 py-1.5 font-body text-[11px] text-ink-primary focus:border-neon-cyan focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-3">
                <h3 className="font-mono text-xs uppercase tracking-wider text-neon-cyan">
                  Projects (one bullet per line)
                </h3>
                {resume.projects.map((proj) => (
                  <div key={proj.id} className="rounded-lg border border-neon-cyan/15 p-3 flex flex-col gap-2">
                    <input
                      type="text"
                      value={proj.title}
                      onChange={(e) => updateEntry('projects', proj.id, { title: e.target.value })}
                      className="rounded bg-void/90 border border-neon-cyan/20 px-2.5 py-1.5 font-mono text-xs text-ink-primary"
                    />
                    <textarea
                      rows={3}
                      value={proj.bullets.join('\n')}
                      onChange={(e) =>
                        updateEntry('projects', proj.id, {
                          bullets: e.target.value.split('\n'),
                        })
                      }
                      className="rounded bg-void/90 border border-neon-cyan/20 px-2.5 py-1.5 font-body text-xs text-ink-primary leading-relaxed"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-2">
                <label className="font-mono text-xs uppercase tracking-wider text-neon-cyan">
                  Research &amp; Technical Interests
                </label>
                <textarea
                  rows={2}
                  value={resume.interests}
                  onChange={(e) => setResume((p) => ({ ...p, interests: e.target.value }))}
                  className="rounded-lg bg-void/90 border border-neon-cyan/25 px-3 py-2 font-body text-xs text-ink-primary focus:border-neon-cyan focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-2">
                <h3 className="font-mono text-xs uppercase tracking-wider text-neon-cyan">
                  Verified Certifications &amp; Achievements
                </h3>
                <p className="font-body text-[11px] text-ink-muted">
                  Only add verified certificates or awards. This section stays hidden until an item is added.
                </p>
                {resume.certifications.map((cert, idx) => (
                  <div key={`${cert}-${idx}`} className="flex items-center gap-2">
                    <span className="flex-1 text-xs text-ink-primary bg-void/80 border border-neon-cyan/20 rounded px-2.5 py-1.5">
                      {cert}
                    </span>
                    <button
                      type="button"
                      aria-label="Remove certification"
                      onClick={() =>
                        setResume((p) => ({
                          ...p,
                          certifications: p.certifications.filter((_, i) => i !== idx),
                        }))
                      }
                      className="p-1.5 rounded border border-neon-magenta/40 text-pink-300 hover:bg-neon-magenta/20 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCert}
                    onChange={(e) => setNewCert(e.target.value)}
                    placeholder="Add verified certification or achievement"
                    className="flex-1 rounded-lg bg-void/90 border border-neon-cyan/25 px-3 py-1.5 font-body text-xs text-ink-primary focus:border-neon-cyan focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = newCert.trim();
                      if (!trimmed) return;
                      setResume((p) => ({ ...p, certifications: [...p.certifications, trimmed] }));
                      setNewCert('');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-neon-cyan/15 border border-neon-cyan/40 text-neon-cyan font-mono text-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Executive One-Page ATS-Friendly Resume Paper Sheet */}
          <article
            id="printable-resume-sheet"
            className={`${
              editing ? 'xl:col-span-7' : 'w-full'
            } bg-white text-[#111827] rounded-lg overflow-hidden shadow-[0_0_0_1px_rgba(0,240,255,0.2),0_32px_96px_rgba(0,0,0,0.78),0_0_72px_rgba(30,58,95,0.35)] font-body leading-snug`}
          >
            {/* Refined Deep Navy Top Accent Bar */}
            <div className="h-[7px] w-full bg-gradient-to-r from-[#0F2544] via-[#1E3A5F] to-[#2B5488]" />

            <div className="px-8 py-8 sm:px-12 sm:py-10">
              {/* 1. Name and Contact Information */}
              <header className="text-center pb-4 border-b border-[#CBD5E1]">
                <h1 className="text-[30px] sm:text-[34px] font-bold tracking-[0.02em] text-[#0F172A] leading-tight">
                  {resume.fullName || 'Charan Teja'}
                </h1>
                {resume.headline.trim() && (
                  <p className="text-[13px] font-medium tracking-[0.02em] text-[#1E3A5F] mt-1">
                    {resume.headline}
                  </p>
                )}
                <p className="text-[11px] text-[#334155] mt-2 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
                  {resume.location.trim() && <span>{resume.location}</span>}
                  {resume.phone.trim() && (
                    <>
                      <span className="text-[#94A3B8]" aria-hidden="true">·</span>
                      <span>{resume.phone}</span>
                    </>
                  )}
                  {resume.email.trim() && (
                    <>
                      <span className="text-[#94A3B8]" aria-hidden="true">·</span>
                      <a
                        href={`mailto:${resume.email}`}
                        className="text-[#1E3A5F] hover:underline font-medium"
                      >
                        {resume.email}
                      </a>
                    </>
                  )}
                  {isSafeHttpUrl(resume.github) && (
                    <>
                      <span className="text-[#94A3B8]" aria-hidden="true">·</span>
                      <a
                        href={resume.github}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#1E3A5F] hover:underline font-medium"
                      >
                        {safeDisplayUrl(resume.github)}
                      </a>
                    </>
                  )}
                  {isSafeHttpUrl(resume.linkedin) && (
                    <>
                      <span className="text-[#94A3B8]" aria-hidden="true">·</span>
                      <a
                        href={resume.linkedin}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#1E3A5F] hover:underline font-medium"
                      >
                        {safeDisplayUrl(resume.linkedin)}
                      </a>
                    </>
                  )}
                </p>
              </header>

              {/* 2. Professional Summary */}
              {resume.summary.trim() && (
                <section className="mt-5">
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1E3A5F] border-b-[1.5px] border-[#1E3A5F] pb-1 mb-2.5">
                    Professional Summary
                  </h2>
                  <p className="text-[11.5px] text-[#1E293B] leading-[1.55] text-pretty">
                    {resume.summary}
                  </p>
                </section>
              )}

              {/* 3. Education */}
              {resume.education.length > 0 && (
                <section className="mt-5">
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1E3A5F] border-b-[1.5px] border-[#1E3A5F] pb-1 mb-2.5">
                    Education
                  </h2>
                  <div className="flex flex-col gap-2.5">
                    {resume.education.map((edu, idx) => (
                      <div
                        key={edu.id}
                        className={idx > 0 ? 'pt-2 border-t border-[#E2E8F0]' : ''}
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="text-[12.2px] font-bold text-[#0F172A]">
                            {edu.institution}
                          </span>
                          <span className="text-[10.5px] font-semibold tracking-wide text-[#1E3A5F] tabular-nums shrink-0">
                            {edu.period}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-baseline justify-between gap-2 mt-0.5">
                          <span className="text-[11px] text-[#334155]">{edu.degree}</span>
                          {edu.detail.trim() && (
                            <span className="text-[11px] font-semibold text-[#0F172A] tabular-nums shrink-0">
                              {edu.detail}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* 4. Technical Skills — Crisp Two-Column Aligned Grid */}
              {resume.skills.length > 0 && (
                <section className="mt-5">
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1E3A5F] border-b-[1.5px] border-[#1E3A5F] pb-1 mb-2.5">
                    Technical Skills
                  </h2>
                  <div className="grid grid-cols-1 gap-1.5 text-[11.3px]">
                    {resume.skills.map((row) => (
                      <div
                        key={row.id}
                        className="grid grid-cols-1 sm:grid-cols-[148px_1fr] gap-0.5 sm:gap-3 items-baseline"
                      >
                        <span className="font-bold text-[#0F172A]">{row.category}</span>
                        <span className="text-[#1E293B] leading-[1.45]">{row.items}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* 5. Projects */}
              {resume.projects.length > 0 && (
                <section className="mt-5">
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1E3A5F] border-b-[1.5px] border-[#1E3A5F] pb-1 mb-2.5">
                    Projects
                  </h2>
                  <div className="flex flex-col gap-3.5">
                    {resume.projects.map((proj, idx) => (
                      <div
                        key={proj.id}
                        className={idx > 0 ? 'pt-2.5 border-t border-[#E2E8F0]' : ''}
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="text-[12.3px] font-bold text-[#0F172A]">
                            {proj.title}
                          </h3>
                          <span className="text-[10.5px] font-semibold tracking-wide text-[#1E3A5F] shrink-0">
                            {proj.period}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-baseline justify-between gap-2 mt-0.5 mb-1.5">
                          <span className="text-[10.8px] italic text-[#334155]">
                            {proj.subtitle}
                          </span>
                          {isSafeHttpUrl(proj.link) && (
                            <a
                              href={proj.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10.2px] text-[#1E3A5F] hover:underline shrink-0"
                            >
                              {safeDisplayUrl(proj.link)}
                            </a>
                          )}
                        </div>
                        <ul className="list-disc pl-4 space-y-1 text-[11px] text-[#1E293B] leading-[1.46] marker:text-[#1E3A5F]">
                          {proj.bullets
                            .map((b) => b.trim())
                            .filter(Boolean)
                            .map((bullet, i) => (
                              <li key={`${proj.id}-b-${i}`}>{bullet}</li>
                            ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* 6. Open-Source Contributions */}
              {resume.openSource.length > 0 && (
                <section className="mt-5">
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1E3A5F] border-b-[1.5px] border-[#1E3A5F] pb-1 mb-2.5">
                    Open-Source Contributions
                  </h2>
                  <div className="flex flex-col gap-3.5">
                    {resume.openSource.map((item, idx) => (
                      <div
                        key={item.id}
                        className={idx > 0 ? 'pt-2.5 border-t border-[#E2E8F0]' : ''}
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="text-[12.3px] font-bold text-[#0F172A]">
                            {item.title}
                          </h3>
                          <span className="text-[10.5px] font-semibold tracking-wide text-[#1E3A5F] shrink-0">
                            {item.period}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-baseline justify-between gap-2 mt-0.5 mb-1.5">
                          <span className="text-[10.8px] italic text-[#334155]">
                            {item.subtitle}
                          </span>
                          {isSafeHttpUrl(item.link) && (
                            <a
                              href={item.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10.2px] text-[#1E3A5F] hover:underline shrink-0"
                            >
                              {safeDisplayUrl(item.link)}
                            </a>
                          )}
                        </div>
                        <ul className="list-disc pl-4 space-y-1 text-[11px] text-[#1E293B] leading-[1.46] marker:text-[#1E3A5F]">
                          {item.bullets
                            .map((b) => b.trim())
                            .filter(Boolean)
                            .map((bullet, i) => (
                              <li key={`${item.id}-b-${i}`}>{bullet}</li>
                            ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* 7. Research and Technical Interests */}
              {resume.interests.trim() && (
                <section className="mt-5">
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1E3A5F] border-b-[1.5px] border-[#1E3A5F] pb-1 mb-2">
                    Research and Technical Interests
                  </h2>
                  <p className="text-[11.2px] text-[#1E293B] leading-[1.5]">{resume.interests}</p>
                </section>
              )}

              {/* 8. Certifications and Achievements (shown only when verified items exist) */}
              {validCertifications.length > 0 && (
                <section className="mt-5">
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1E3A5F] border-b-[1.5px] border-[#1E3A5F] pb-1 mb-2">
                    Certifications and Achievements
                  </h2>
                  <ul className="list-disc pl-4 space-y-1 text-[11px] text-[#1E293B] marker:text-[#1E3A5F]">
                    {validCertifications.map((cert, i) => (
                      <li key={`${cert}-${i}`}>{cert}</li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </article>
        </div>

        <p className="text-center font-mono text-[11px] text-ink-muted print:hidden">
          US Letter · Selectable ATS text · Black, white &amp; navy · Edit any field above and re-export anytime
        </p>
      </div>
    </section>
  );
}
