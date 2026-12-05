import { useCallback, useEffect, useRef, useState } from 'react';
import { DfaNfaLab, DEFAULT_AUTOMATON } from './components/DfaNfaLab';
import { RegexToNfaLab } from './components/RegexToNfaLab';
import { CfgLab } from './components/CfgLab';
import { QuizLab } from './components/QuizLab';
import { TopMenuBar, type ModuleTab } from './components/TopMenuBar';
import { TRANSLATIONS, type Language } from './i18n/translations';
import type { Automaton } from './types/automata';
import {
  openProjectFile,
  saveFile,
  saveFileAs,
} from './utils/fileSystem';
import {
  APP_VERSION,
  GITHUB_REPO_URL,
  checkForUpdates,
  getIgnoredUpdateVersion,
  openExternalUrl,
  setIgnoredUpdateVersion,
  type UpdateInfo,
} from './utils/updateChecker';

interface CtLabProject {
  version: number;
  automaton: Automaton;
  regex: string;
  cfgGrammar: string;
  cfgTarget: string;
}

const DEFAULT_PROJECT: CtLabProject = {
  version: 1,
  automaton: DEFAULT_AUTOMATON,
  regex: '(a|b)*ab',
  cfgGrammar: 'S -> aSb | ε',
  cfgTarget: 'aabb',
};

export function App() {
  const [lang, setLang] = useState<Language>('en');
  const [isDark, setIsDark] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [activeTab, setActiveTab] = useState<ModuleTab>('dfa-nfa');
  const [statusMessage, setStatusMessage] = useState('Ready');
  const [showStatusBar, setShowStatusBar] = useState(true);
  const [workspaceVersion, setWorkspaceVersion] = useState(0);
  const [project, setProject] = useState<CtLabProject>(DEFAULT_PROJECT);
  const [currentFileName, setCurrentFileName] = useState<string | null>(null);
  const [dialog, setDialog] = useState<'reference' | 'about' | 'update' | null>(null);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);

  const t = TRANSLATIONS[lang];
  const tabs: { id: ModuleTab; label: string }[] = [
    { id: 'dfa-nfa', label: t.tabs.dfaNfa },
    { id: 'regex-nfa', label: t.tabs.regexNfa },
    { id: 'cfg-lab', label: t.tabs.cfgLab },
    { id: 'quiz', label: t.tabs.quiz },
  ];

  const fileHandleRef = useRef<FileSystemFileHandle | null>(null);
  const projectRef = useRef<CtLabProject>(DEFAULT_PROJECT);

  const updateProject = useCallback((patch: Partial<CtLabProject>) => {
    projectRef.current = { ...projectRef.current, ...patch };
  }, []);

  const handleNew = useCallback(() => {
    fileHandleRef.current = null;
    projectRef.current = DEFAULT_PROJECT;
    setProject(DEFAULT_PROJECT);
    setCurrentFileName(null);
    setWorkspaceVersion((v) => v + 1);
    setStatusMessage('New workspace created');
  }, []);

  const handleOpen = useCallback(async () => {
    try {
      const opened = await openProjectFile();
      if (!opened) return;
      const parsed = JSON.parse(opened.content) as Partial<CtLabProject>;
      const loaded: CtLabProject = {
        version: 1,
        automaton: parsed.automaton ?? DEFAULT_AUTOMATON,
        regex: parsed.regex ?? '(a|b)*ab',
        cfgGrammar: parsed.cfgGrammar ?? 'S -> aSb | ε',
        cfgTarget: parsed.cfgTarget ?? 'aabb',
      };
      fileHandleRef.current = opened.handle;
      projectRef.current = loaded;
      setProject(loaded);
      setCurrentFileName(opened.name);
      setWorkspaceVersion((v) => v + 1);
      setStatusMessage(`Opened "${opened.name}"`);
    } catch {
      setStatusMessage('Failed to open file: invalid CT Lab JSON');
    }
  }, []);

  const handleSave = useCallback(async () => {
    try {
      const json = JSON.stringify(projectRef.current, null, 2);
      const saved = await saveFile(
        json,
        fileHandleRef.current,
        currentFileName ?? 'ct-lab-project.json'
      );
      if (!saved) return;
      fileHandleRef.current = saved.handle;
      setCurrentFileName(saved.name);
      setStatusMessage(`Saved "${saved.name}"`);
    } catch {
      setStatusMessage('Save cancelled or failed');
    }
  }, [currentFileName]);

  const handleSaveAs = useCallback(async () => {
    try {
      const json = JSON.stringify(projectRef.current, null, 2);
      const saved = await saveFileAs(
        json,
        currentFileName ?? 'ct-lab-project.json'
      );
      if (!saved) return;
      fileHandleRef.current = saved.handle;
      setCurrentFileName(saved.name);
      setStatusMessage(`Saved as "${saved.name}"`);
    } catch {
      setStatusMessage('Save As cancelled or failed');
    }
  }, [currentFileName]);

  const handleZoomIn = useCallback(() => {
    setZoomLevel((z) => Math.min(1.5, Math.round((z + 0.1) * 10) / 10));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoomLevel((z) => Math.max(0.7, Math.round((z - 0.1) * 10) / 10));
  }, []);

  const handleResetZoom = useCallback(() => {
    setZoomLevel(1);
  }, []);

  useEffect(() => {
    document.documentElement.style.zoom = String(zoomLevel);
  }, [zoomLevel]);

  useEffect(() => {
    const handleZoomKey = (e: KeyboardEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') {
        e.preventDefault();
        handleZoomIn();
      } else if (e.key === '-' || e.code === 'NumpadSubtract') {
        e.preventDefault();
        handleZoomOut();
      } else if (e.key === '0' || e.code === 'Numpad0') {
        e.preventDefault();
        handleResetZoom();
      }
    };
    window.addEventListener('keydown', handleZoomKey, { capture: true });
    return () =>
      window.removeEventListener('keydown', handleZoomKey, { capture: true });
  }, [handleZoomIn, handleZoomOut, handleResetZoom]);

  useEffect(() => {
    let active = true;
    checkForUpdates().then((info) => {
      if (!active || !info) return;
      setUpdateInfo(info);
      if (getIgnoredUpdateVersion() !== info.version) {
        setDialog('update');
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleManualCheckUpdates = useCallback(async () => {
    const info = await checkForUpdates();
    if (info) {
      setUpdateInfo(info);
      setDialog('update');
    } else {
      setStatusMessage(t.dialogs.upToDate);
    }
  }, [t.dialogs.upToDate]);

  const handleClearInputs = useCallback(() => {
    setWorkspaceVersion((v) => v + 1);
    setStatusMessage('Reset active module');
  }, []);

  const activeTabLabel = tabs.find((tab) => tab.id === activeTab)?.label ?? '';

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className={`flex flex-col h-screen w-screen bg-[#f0f0f0] text-[#1e1e1e] overflow-hidden ${
        isDark ? 'dark' : ''
      }`}
    >
      <TopMenuBar
        lang={lang}
        isDark={isDark}
        activeTab={activeTab}
        showStatusBar={showStatusBar}
        onChangeLang={setLang}
        onToggleDark={() => setIsDark((d) => !d)}
        onSelectTab={setActiveTab}
        onNew={handleNew}
        onOpen={handleOpen}
        onSave={handleSave}
        onSaveAs={handleSaveAs}
        onClearInputs={handleClearInputs}
        onToggleStatusBar={() => setShowStatusBar((s) => !s)}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onResetZoom={handleResetZoom}
        onShowReference={() => setDialog('reference')}
        onCheckUpdates={handleManualCheckUpdates}
        onShowAbout={() => setDialog('about')}
        availableUpdateVersion={updateInfo?.version ?? null}
        onOpenUpdateDialog={() => setDialog('update')}
      />

      {/* Classic Desktop Tabs */}
      <nav className="flex items-end h-[26px] px-2 pt-1 bg-[#e8e8e8] border-b border-[#b8b8b8] gap-0.5">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={
                isActive
                  ? 'px-3 h-[23px] bg-[#ffffff] border-t border-l border-r border-[#b8b8b8] text-[#1e1e1e] font-semibold -mb-[1px] z-10'
                  : 'px-3 h-[21px] bg-[#dcdcdc] border-t border-l border-r border-[#b8b8b8] text-[#444444] hover:bg-[#eaeaea]'
              }
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Main Split Workspace */}
      <main className="flex-1 flex min-h-0 bg-[#ffffff]">
        {activeTab === 'dfa-nfa' ? (
          <DfaNfaLab
            key={`dfa-${workspaceVersion}`}
            lang={lang}
            isDark={isDark}
            initialAutomaton={project.automaton}
            onAutomatonChange={(automaton) => updateProject({ automaton })}
            onStatusChange={setStatusMessage}
          />
        ) : activeTab === 'regex-nfa' ? (
          <RegexToNfaLab
            key={`regex-${workspaceVersion}`}
            lang={lang}
            isDark={isDark}
            initialRegex={project.regex}
            onRegexChange={(regex) => updateProject({ regex })}
            onStatusChange={setStatusMessage}
          />
        ) : activeTab === 'cfg-lab' ? (
          <CfgLab
            key={`cfg-${workspaceVersion}`}
            lang={lang}
            isDark={isDark}
            initialGrammar={project.cfgGrammar}
            initialTarget={project.cfgTarget}
            onCfgChange={(cfgGrammar, cfgTarget) =>
              updateProject({ cfgGrammar, cfgTarget })
            }
            onStatusChange={setStatusMessage}
          />
        ) : (
          <QuizLab lang={lang} onStatusChange={setStatusMessage} />
        )}
      </main>

      {/* Bottom Status Bar */}
      {showStatusBar && (
        <footer className="flex items-center justify-between h-[22px] px-2 bg-[#f0f0f0] border-t border-[#d0d0d0] text-[11px] text-[#444444]">
          <span>
            {statusMessage} | {t.status.module}: {activeTabLabel}
            {currentFileName ? ` | ${t.status.file}: ${currentFileName}` : ''}
          </span>
          <span>
            {Math.round(zoomLevel * 100)}% | {t.status.version}
          </span>
        </footer>
      )}

      {/* Classic Desktop Dialogs */}
      {dialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20">
          <div className="w-[420px] bg-[#f0f0f0] border border-[#7a7a7a] shadow-md">
            <div className="flex items-center justify-between px-2.5 py-1 bg-[#e1e1e1] border-b border-[#b8b8b8] font-semibold text-[12px]">
              <span>
                {dialog === 'reference'
                  ? t.dialogs.refTitle
                  : dialog === 'update'
                    ? t.dialogs.updateTitle
                    : t.dialogs.aboutTitle}
              </span>
              <button
                onClick={() => setDialog(null)}
                className="px-1.5 text-[#333333] hover:bg-[#e81123] hover:text-white"
              >
                ×
              </button>
            </div>
            <div className="p-3 bg-[#ffffff] text-[12px] leading-relaxed border-b border-[#d0d0d0]">
              {dialog === 'reference' ? (
                <div className="flex flex-col gap-1.5 text-[12px]">
                  <div>
                    <strong dir="ltr">{t.dialogs.refDfaLabel}</strong>{' '}
                    {t.dialogs.refDfaBody}
                  </div>
                  <div>
                    <strong dir="ltr">{t.dialogs.refRegexLabel}</strong>{' '}
                    {t.dialogs.refRegexBody}
                  </div>
                  <div>
                    <strong>{t.dialogs.refCfgLabel}</strong>{' '}
                    {t.dialogs.refCfgBody}
                  </div>
                  <div>
                    <strong>{t.dialogs.refShortcutsLabel}</strong>{' '}
                    {t.dialogs.refShortcutsBody}
                  </div>
                </div>
              ) : dialog === 'update' && updateInfo ? (
                <div className="flex flex-col gap-2">
                  <div>{t.dialogs.updateBody}</div>
                  <div className="font-mono font-semibold text-[#004578]" dir="ltr">
                    v{APP_VERSION} → v{updateInfo.version}
                  </div>
                  {updateInfo.notes && (
                    <div className="border border-[#d0d0d0] bg-[#f7f7f7] p-2 text-[11px] max-h-[120px] overflow-auto whitespace-pre-wrap">
                      {updateInfo.notes}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="font-semibold">
                    {t.dialogs.aboutHeading}
                  </div>
                  <div className="text-[#444444]">
                    {t.dialogs.aboutBody}
                  </div>
                  <div className="pt-1 border-t border-[#e5e5e5] text-[11px]">
                    <span className="font-semibold me-1">
                      {t.dialogs.aboutSourceLabel}
                    </span>
                    <a
                      href={GITHUB_REPO_URL}
                      onClick={(e) => {
                        e.preventDefault();
                        openExternalUrl(GITHUB_REPO_URL);
                      }}
                      dir="ltr"
                      className="text-[#0066cc] underline font-mono cursor-pointer"
                    >
                      {GITHUB_REPO_URL}
                    </a>
                  </div>
                </div>
              )}
            </div>
            <div className="px-3 py-2 flex justify-end gap-1.5 bg-[#f0f0f0]">
              {dialog === 'update' && updateInfo ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      openExternalUrl(updateInfo.url);
                      setDialog(null);
                    }}
                    className="win-btn"
                  >
                    {t.dialogs.updateNow}
                  </button>
                  <button onClick={() => setDialog(null)} className="win-btn">
                    {t.dialogs.remindLater}
                  </button>
                  <button
                    onClick={() => {
                      setIgnoredUpdateVersion(updateInfo.version);
                      setDialog(null);
                    }}
                    className="win-btn"
                  >
                    {t.dialogs.dontRemind}
                  </button>
                </>
              ) : (
                <button onClick={() => setDialog(null)} className="win-btn">
                  {t.dialogs.ok}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
