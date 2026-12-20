import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import ThreeWorldCanvas from './components/ThreeWorldCanvas';
import CustomCursor from './components/CustomCursor';
import LoaderHud from './components/LoaderHud';
import IntroSplash from './components/IntroSplash';
import Navbar from './components/Navbar';
import DeckControls from './components/DeckControls';
import PortfolioSlide from './components/slides/PortfolioSlide';
import SkillsSlide from './components/slides/SkillsSlide';
import ProjectsSlide from './components/slides/ProjectsSlide';
import ProjectModal from './components/slides/ProjectModal';
import EndorsementsSlide from './components/slides/EndorsementsSlide';
import ContactSlide from './components/slides/ContactSlide';
import ResumeSlide from './components/slides/ResumeSlide';
import { PROJECTS, SKILLS, SLIDES, type ProjectItem } from './data/portfolioData';
import type { OrbitCardItem } from './three/orbitWorld';
import { useGithubPortfolio } from './hooks/useGithubPortfolio';
import { mergeProjectsWithGithub, mergeSkillsWithGithub } from './utils/githubMerge';

export default function App() {
  const [activeSlide, setActiveSlide] = useState(0);
  const [worldReady, setWorldReady] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [selectedOrbitItem, setSelectedOrbitItem] = useState<OrbitCardItem | null>(null);
  const [exploreMode, setExploreMode] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [autoOrbit, setAutoOrbit] = useState(true);
  const [showWireframe, setShowWireframe] = useState(true);
  const [resetViewSignal, setResetViewSignal] = useState(0);

  const [vrState, setVrState] = useState<{ supported: boolean; enterVr: (() => void) | null }>({
    supported: false,
    enterVr: null,
  });

  const trackRef = useRef<HTMLDivElement | null>(null);
  const githubSync = useGithubPortfolio();

  const mergedProjects = useMemo(
    () => mergeProjectsWithGithub(PROJECTS, githubSync.data?.repositories ?? []),
    [githubSync.data?.repositories]
  );

  const mergedSkills = useMemo(
    () => mergeSkillsWithGithub(SKILLS, githubSync.data?.skills ?? []),
    [githubSync.data?.skills]
  );

  const selectSlide = useCallback((index: number) => {
    const clamped = Math.max(0, Math.min(SLIDES.length - 1, index));
    setExploreMode(false);
    setSelectedOrbitItem(null);
    setActiveSlide(clamped);
    const targetSlideEl = trackRef.current?.children[clamped] as HTMLElement | undefined;
    if (targetSlideEl) {
      targetSlideEl.scrollTop = 0;
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!introDone || selectedProject) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        if (selectedOrbitItem) setSelectedOrbitItem(null);
        else if (exploreMode) setExploreMode(false);
      } else if (!exploreMode && e.key === 'ArrowRight') {
        e.preventDefault();
        selectSlide((activeSlide + 1) % SLIDES.length);
      } else if (!exploreMode && e.key === 'ArrowLeft') {
        e.preventDefault();
        selectSlide((activeSlide - 1 + SLIDES.length) % SLIDES.length);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSlide, exploreMode, introDone, selectedOrbitItem, selectedProject, selectSlide]);

  const handleVrSupport = useCallback((supported: boolean, enterVr: (() => void) | null) => {
    setVrState({ supported, enterVr });
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-void text-ink-primary">
      {!introDone && <IntroSplash onComplete={() => setIntroDone(true)} />}
      {introDone && !worldReady && <LoaderHud ready={worldReady} />}
      <CustomCursor />

      <ThreeWorldCanvas
        activeSlide={activeSlide}
        exploreMode={exploreMode}
        autoOrbit={autoOrbit}
        showWireframe={showWireframe}
        resetViewSignal={resetViewSignal}
        onSelectOrbitItem={setSelectedOrbitItem}
        onReady={() => setWorldReady(true)}
        onVrSupportChange={handleVrSupport}
      />

      <div className="fixed inset-0 z-0 film-grain pointer-events-none" aria-hidden="true" />

      <Navbar
        activeSlide={activeSlide}
        onSelectSlide={selectSlide}
        vrSupported={vrState.supported}
        onEnterVr={vrState.enterVr}
      />

      {exploreMode && (
        <div className="fixed top-20 left-6 z-30 pointer-events-none flex flex-col gap-2">
          <div className="glass-panel rounded-xl px-4 py-2.5 flex flex-col gap-0.5">
            <span className="font-mono text-xs text-amber-300">Solar System Explorer</span>
            <span className="font-mono text-[11px] text-ink-muted">
              Drag to orbit · Scroll to zoom · Click any planet to inspect
            </span>
          </div>
          <div className="glass-panel rounded-xl px-3.5 py-2 flex flex-wrap items-center gap-3 font-mono text-[11px]">
            <span className="text-amber-300">Sun · Charan Teja</span>
            <span className="text-neon-cyan">Inner Belt · Projects</span>
            <span className="text-neon-magenta">Middle Belt · Works</span>
            <span className="text-purple-300">Outer Belt · Tools</span>
          </div>
        </div>
      )}

      {exploreMode && selectedOrbitItem && (
        <div
          role="dialog"
          aria-label={selectedOrbitItem.title}
          className="fixed top-20 right-6 z-30 max-w-sm w-[calc(100vw-3rem)]"
        >
          <div className="glass-panel rounded-2xl p-5 flex flex-col gap-3 border-neon-cyan/45">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <span
                  className="font-mono text-[11px] uppercase tracking-wider"
                  style={{ color: selectedOrbitItem.accentHex }}
                >
                  {selectedOrbitItem.kind} · {selectedOrbitItem.subtitle}
                </span>
                <h3 className="font-display text-lg font-bold text-white">
                  {selectedOrbitItem.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close inspector"
                onClick={() => setSelectedOrbitItem(null)}
                className="hoverable w-8 h-8 rounded-full border border-neon-cyan/30 flex items-center justify-center text-ink-primary hover:border-neon-magenta cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="font-body text-xs sm:text-sm text-ink-primary leading-relaxed">
              {selectedOrbitItem.description}
            </p>
          </div>
        </div>
      )}

      <main
        className={`relative z-10 w-screen h-[calc(100vh-4rem)] overflow-hidden transition-opacity duration-300 ${
          exploreMode ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
        }`}
      >
        <div
          ref={trackRef}
          className="flex h-full will-change-transform transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            width: `${SLIDES.length * 100}vw`,
            transform: `translate3d(-${activeSlide * 100}vw, 0, 0)`,
          }}
        >
          <PortfolioSlide
            onNavigateContact={() => selectSlide(4)}
            onNavigateProjects={() => selectSlide(2)}
            onNavigateResume={() => selectSlide(5)}
            repoCount={githubSync.data?.repositories.length ?? 0}
            liveDemoCount={
              githubSync.data?.repositories.filter((r) => Boolean(r.liveUrl)).length ?? 0
            }
            languageCount={
              githubSync.data?.skills.filter((s) => s.kind === 'language').length ?? 0
            }
          />
          <SkillsSlide
            skills={mergedSkills}
            ghSkills={githubSync.data?.skills ?? []}
            syncedAt={githubSync.data?.syncedAt ?? null}
            refreshing={githubSync.refreshing}
            onRefreshGithub={githubSync.refresh}
          />
          <ProjectsSlide
            projects={mergedProjects}
            activity={githubSync.data?.activity ?? null}
            onInspectProject={setSelectedProject}
            syncedAt={githubSync.data?.syncedAt ?? null}
            loading={githubSync.loading}
            refreshing={githubSync.refreshing}
            syncError={githubSync.error}
            onRefreshGithub={githubSync.refresh}
          />
          <EndorsementsSlide />
          <ContactSlide />
          <ResumeSlide />
        </div>
      </main>

      <DeckControls
        activeSlide={activeSlide}
        onSelectSlide={selectSlide}
        exploreMode={exploreMode}
        onToggleExplore={() => {
          setSelectedOrbitItem(null);
          setExploreMode((prev) => !prev);
        }}
        dockCollapsed={dockCollapsed}
        onToggleDock={() => setDockCollapsed((prev) => !prev)}
        autoOrbit={autoOrbit}
        onToggleAutoOrbit={() => setAutoOrbit((prev) => !prev)}
        showWireframe={showWireframe}
        onToggleWireframe={() => setShowWireframe((prev) => !prev)}
        onResetView={() => setResetViewSignal((n) => n + 1)}
      />

      <ProjectModal project={selectedProject} onClose={() => setSelectedProject(null)} />
    </div>
  );
}
