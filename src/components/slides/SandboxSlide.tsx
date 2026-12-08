import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ExternalLink, Globe, Loader2, Play, RotateCcw, Search, Terminal } from 'lucide-react';
import { SANDBOX_PRESETS, type SandboxPreset } from '../../data/portfolioData';

type SandboxMode = 'code' | 'research';

interface GroundedSource {
  title: string;
  url: string;
}

const RESEARCH_SUGGESTIONS = [
  'Latest Transformer and LLM architecture breakthroughs',
  'Google Summer of Code AI and ML open-source organizations',
  'Three.js and WebGPU web 3D rendering trends',
  'Python and TypeScript developer tooling updates',
];

export default function SandboxSlide() {
  const [mode, setMode] = useState<SandboxMode>('code');

  // Code Sandbox state
  const [presetId, setPresetId] = useState<SandboxPreset['id']>('detective');
  const [code, setCode] = useState(SANDBOX_PRESETS[0].code);
  const [output, setOutput] = useState('');
  const [isError, setIsError] = useState(false);
  const [timingMs, setTimingMs] = useState('0.40 ms');

  // Search Grounding Research state
  const [query, setQuery] = useState(RESEARCH_SUGGESTIONS[0]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [answer, setAnswer] = useState<string>('');
  const [sources, setSources] = useState<GroundedSource[]>([]);

  const activePreset = SANDBOX_PRESETS.find((p) => p.id === presetId) ?? SANDBOX_PRESETS[0];

  const executeCode = useCallback((source: string) => {
    const logs: string[] = [];
    const t0 = performance.now();
    try {
      const fn = new Function('console', source);
      fn({
        log: (...args: unknown[]) =>
          logs.push(
            args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ')
          ),
        warn: (...args: unknown[]) =>
          logs.push(
            '[warn] ' +
              args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ')
          ),
        error: (...args: unknown[]) =>
          logs.push(
            '[error] ' +
              args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ')
          ),
      });
      setOutput(logs.length ? logs.join('\n') : '[No stdout output]');
      setIsError(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setOutput(`[Runtime Error] ${msg}`);
      setIsError(true);
    }
    setTimingMs(`${(performance.now() - t0).toFixed(2)} ms`);
  }, []);

  useEffect(() => {
    executeCode(SANDBOX_PRESETS[0].code);
  }, [executeCode]);

  const handleSelectPreset = (preset: SandboxPreset) => {
    setPresetId(preset.id);
    setCode(preset.code);
    executeCode(preset.code);
  };

  const handleReset = () => {
    setCode(activePreset.code);
    executeCode(activePreset.code);
  };

  const runSearchQuery = async (searchText: string) => {
    const trimmed = searchText.trim();
    if (trimmed.length < 2 || searching) return;

    setSearching(true);
    setSearchError(null);

    try {
      const res = await fetch('/api/research/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed }),
      });

      const data = (await res.json()) as {
        answer?: string;
        sources?: GroundedSource[];
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }

      setAnswer(data.answer || 'No summary returned for this query.');
      setSources(Array.isArray(data.sources) ? data.sources : []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach search grounding service.';
      setSearchError(msg);
      setAnswer('');
      setSources([]);
    } finally {
      setSearching(false);
    }
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearchQuery(query);
  };

  return (
    <section id="zone-playground" className="deck-slide">
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-10 pb-24 min-h-full flex flex-col justify-center gap-8">
        <div className="flex flex-col items-center text-center gap-5">
          <h2 className="font-display text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-center">
            <span className="hero-vibrant-text">Sandbox</span>
          </h2>

          {/* Mode Toggle: Code Sandbox vs Live Web Research */}
          <div
            className="inline-flex items-center gap-1.5 p-1 rounded-full border border-neon-cyan/25 bg-void-surface/90"
            role="tablist"
            aria-label="Sandbox mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'code'}
              onClick={() => setMode('code')}
              className={`hoverable inline-flex items-center gap-2 px-4 py-1.5 rounded-full font-mono text-xs transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'code'
                  ? 'bg-neon-cyan text-void font-semibold'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Code Sandbox</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={mode === 'research'}
              onClick={() => setMode('research')}
              className={`hoverable inline-flex items-center gap-2 px-4 py-1.5 rounded-full font-mono text-xs transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'research'
                  ? 'bg-neon-cyan text-void font-semibold'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Live Web Research</span>
            </button>
          </div>

          {mode === 'code' ? (
            <div
              className="flex flex-wrap items-center justify-center gap-2"
              role="tablist"
              aria-label="Sandbox presets"
            >
              {SANDBOX_PRESETS.map((preset) => {
                const isSelected = preset.id === presetId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => handleSelectPreset(preset)}
                    className={`hoverable px-3.5 py-1.5 rounded-full font-mono text-xs cursor-pointer transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-neon-violet text-white font-semibold border border-neon-violet'
                        : 'border border-neon-cyan/30 bg-void-surface/85 text-ink-muted hover:text-neon-cyan'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-2 max-w-3xl">
              {RESEARCH_SUGGESTIONS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => {
                    setQuery(topic);
                    void runSearchQuery(topic);
                  }}
                  className="hoverable px-3 py-1.5 rounded-full border border-neon-cyan/25 bg-void-surface/85 font-mono text-[11px] text-ink-muted hover:text-neon-cyan hover:border-neon-cyan/60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {topic}
                </button>
              ))}
            </div>
          )}
        </div>

        {mode === 'code' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Code Editor */}
            <div className="lg:col-span-7 glass-panel rounded-2xl overflow-hidden flex flex-col">
              <div className="px-5 py-3 bg-void-surface/95 border-b border-neon-cyan/20 flex items-center justify-between gap-3">
                <span className="font-mono text-xs text-neon-cyan truncate">
                  {activePreset.file}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="hoverable inline-flex items-center gap-1 px-3 py-1 rounded border border-neon-cyan/30 font-mono text-[11px] text-ink-muted hover:text-ink-primary cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => executeCode(code)}
                    className="hoverable inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-neon-cyan text-void font-mono text-xs font-bold hover:shadow-[0_0_16px_rgba(0,240,255,0.5)] cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    <span>Run</span>
                  </button>
                </div>
              </div>
              <label htmlFor="sandbox-code" className="sr-only">
                Interactive JavaScript Sandbox Editor
              </label>
              <textarea
                id="sandbox-code"
                spellCheck={false}
                rows={10}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full flex-1 bg-void/95 p-5 font-mono text-xs leading-relaxed text-ink-primary border-0 focus:ring-0 focus:outline-none resize-none"
              />
            </div>

            {/* Live Terminal Output */}
            <div className="lg:col-span-5 glass-panel rounded-2xl overflow-hidden flex flex-col">
              <div className="px-5 py-3 bg-void-surface/95 border-b border-neon-violet/25 flex items-center justify-between">
                <span className="font-mono text-xs text-neon-violet">stdout · live-sandbox</span>
                <span className="font-mono text-[11px] text-status-done tabular-nums">
                  {timingMs}
                </span>
              </div>
              <pre
                aria-live="polite"
                className={`flex-1 p-5 bg-void/95 font-mono text-xs leading-relaxed whitespace-pre-wrap overflow-x-auto ${
                  isError ? 'text-neon-magenta' : 'text-neon-cyan'
                }`}
              >
                {output}
              </pre>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <form
              onSubmit={handleSearchSubmit}
              className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
            >
              <label htmlFor="research-query" className="sr-only">
                Search topic with Google Search grounding
              </label>
              <input
                id="research-query"
                type="text"
                required
                minLength={2}
                maxLength={500}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ask a current technical, AI/ML, or open-source question..."
                className="flex-1 rounded-xl bg-void/90 border border-neon-cyan/25 px-4 py-2.5 font-body text-sm text-ink-primary placeholder:text-ink-muted/60 focus:border-neon-cyan focus:outline-none focus:ring-1 focus:ring-neon-cyan"
              />
              <button
                type="submit"
                disabled={searching}
                className="hoverable inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-neon-cyan text-void font-mono text-xs font-bold hover:shadow-[0_0_20px_rgba(0,240,255,0.45)] transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {searching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Searching...</span>
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" aria-hidden="true" />
                    <span>Search Web</span>
                  </>
                )}
              </button>
            </form>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 glass-panel rounded-2xl p-6 flex flex-col gap-3 min-h-[240px]">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-neon-cyan/15">
                  <span className="font-mono text-xs text-neon-cyan">
                    Grounded Research Brief
                  </span>
                  <span className="font-mono text-[11px] text-ink-muted">
                    Google Search Grounding
                  </span>
                </div>

                {searching ? (
                  <div className="flex-1 flex items-center justify-center py-8 font-mono text-xs text-ink-muted">
                    Querying live Google Search results...
                  </div>
                ) : searchError ? (
                  <div className="rounded-xl border border-neon-magenta/40 bg-neon-magenta/10 p-4 font-mono text-xs text-neon-magenta">
                    {searchError}
                  </div>
                ) : answer ? (
                  <div className="font-body text-sm text-white/95 leading-relaxed whitespace-pre-wrap">
                    {answer}
                  </div>
                ) : (
                  <div className="flex-1 flex items-center justify-center py-8 font-body text-sm text-ink-muted text-center">
                    Pick a suggested AI/ML topic above or enter any query to retrieve up-to-date answers with verified Google Search sources.
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 glass-panel rounded-2xl p-6 flex flex-col gap-3 min-h-[240px]">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-neon-violet/20">
                  <span className="font-mono text-xs text-purple-300">Cited Web Sources</span>
                  <span className="font-mono text-[11px] text-neon-magenta tabular-nums">
                    {sources.length} {sources.length === 1 ? 'link' : 'links'}
                  </span>
                </div>

                {sources.length > 0 ? (
                  <ul className="flex flex-col gap-2.5 overflow-y-auto max-h-[260px] pr-1">
                    {sources.map((src) => (
                      <li key={src.url}>
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hoverable flex items-center justify-between gap-3 rounded-xl border border-neon-cyan/20 bg-void-surface/85 px-3.5 py-2.5 text-xs text-ink-primary hover:border-neon-cyan hover:text-neon-cyan transition-colors"
                        >
                          <span className="font-body truncate">{src.title}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="flex-1 flex items-center justify-center py-8 font-mono text-xs text-ink-muted text-center">
                    Verified source links appear here after running a search query.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
