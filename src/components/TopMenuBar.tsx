import { useEffect, useRef, useState } from 'react';
import { TRANSLATIONS, type Language } from '../i18n/translations';

export type ModuleTab = 'dfa-nfa' | 'regex-nfa' | 'cfg-lab' | 'quiz';

interface MenuItem {
  label: string;
  shortcut?: string;
  onClick: () => void;
  separatorBefore?: boolean;
}

interface TopMenuBarProps {
  lang: Language;
  isDark: boolean;
  activeTab: ModuleTab;
  showStatusBar: boolean;
  onChangeLang: (lang: Language) => void;
  onToggleDark: () => void;
  onSelectTab: (tab: ModuleTab) => void;
  onNew: () => void;
  onOpen: () => void;
  onSave: () => void;
  onSaveAs: () => void;
  onClearInputs: () => void;
  onToggleStatusBar: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onShowReference: () => void;
  onCheckUpdates: () => void;
  onShowAbout: () => void;
  availableUpdateVersion?: string | null;
  onOpenUpdateDialog?: () => void;
}

type MenuName = 'File' | 'Edit' | 'View' | 'Tools' | 'Language' | 'Help';

export function TopMenuBar({
  lang,
  isDark,
  activeTab,
  showStatusBar,
  onChangeLang,
  onToggleDark,
  onSelectTab,
  onNew,
  onOpen,
  onSave,
  onSaveAs,
  onClearInputs,
  onToggleStatusBar,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onShowReference,
  onCheckUpdates,
  onShowAbout,
  availableUpdateVersion,
  onOpenUpdateDialog,
}: TopMenuBarProps) {
  const [openMenu, setOpenMenu] = useState<MenuName | null>(null);
  const barRef = useRef<HTMLElement | null>(null);
  const t = TRANSLATIONS[lang];

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
      } else if (e.ctrlKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (e.shiftKey) onSaveAs();
        else onSave();
      } else if (e.ctrlKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        onOpen();
      }
    };
    window.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onOpen, onSave, onSaveAs]);

  const menus: Record<MenuName, MenuItem[]> = {
    File: [
      { label: t.menu.newWorkspace, onClick: onNew },
      {
        label: t.menu.openProject,
        shortcut: 'Ctrl+O',
        onClick: onOpen,
        separatorBefore: true,
      },
      { label: t.menu.save, shortcut: 'Ctrl+S', onClick: onSave },
      { label: t.menu.saveAs, shortcut: 'Ctrl+Shift+S', onClick: onSaveAs },
    ],
    Edit: [{ label: t.menu.clearModule, onClick: onClearInputs }],
    View: [
      {
        label: `${activeTab === 'dfa-nfa' ? '✓ ' : '   '}${t.tabs.dfaNfa}`,
        onClick: () => onSelectTab('dfa-nfa'),
      },
      {
        label: `${activeTab === 'regex-nfa' ? '✓ ' : '   '}${t.tabs.regexNfa}`,
        onClick: () => onSelectTab('regex-nfa'),
      },
      {
        label: `${activeTab === 'cfg-lab' ? '✓ ' : '   '}${t.tabs.cfgLab}`,
        onClick: () => onSelectTab('cfg-lab'),
      },
      {
        label: `${activeTab === 'quiz' ? '✓ ' : '   '}${t.tabs.quiz}`,
        onClick: () => onSelectTab('quiz'),
      },
      {
        label: `${showStatusBar ? '✓ ' : '   '}${t.menu.statusBar}`,
        onClick: onToggleStatusBar,
        separatorBefore: true,
      },
      {
        label: `${isDark ? '✓ ' : '   '}${t.menu.darkMode}`,
        onClick: onToggleDark,
      },
      {
        label: t.menu.zoomIn,
        shortcut: 'Ctrl++',
        onClick: onZoomIn,
        separatorBefore: true,
      },
      {
        label: t.menu.zoomOut,
        shortcut: 'Ctrl+-',
        onClick: onZoomOut,
      },
      {
        label: t.menu.resetZoom,
        shortcut: 'Ctrl+0',
        onClick: onResetZoom,
      },
    ],
    Tools: [
      { label: t.tabs.dfaNfa, onClick: () => onSelectTab('dfa-nfa') },
      { label: t.tabs.regexNfa, onClick: () => onSelectTab('regex-nfa') },
      { label: t.tabs.cfgLab, onClick: () => onSelectTab('cfg-lab') },
      { label: t.tabs.quiz, onClick: () => onSelectTab('quiz') },
    ],
    Language: [
      {
        label: `${lang === 'en' ? '✓ ' : '   '}${t.menu.english}`,
        onClick: () => onChangeLang('en'),
      },
      {
        label: `${lang === 'ar' ? '✓ ' : '   '}${t.menu.arabic}`,
        onClick: () => onChangeLang('ar'),
      },
    ],
    Help: [
      { label: t.menu.quickRef, onClick: onShowReference },
      { label: t.menu.checkUpdates, onClick: onCheckUpdates, separatorBefore: true },
      { label: t.menu.about, onClick: onShowAbout, separatorBefore: true },
    ],
  };

  const menuList: { key: MenuName; label: string }[] = [
    { key: 'File', label: t.menu.file },
    { key: 'Edit', label: t.menu.edit },
    { key: 'View', label: t.menu.view },
    { key: 'Tools', label: t.menu.tools },
    { key: 'Language', label: t.menu.language },
    { key: 'Help', label: t.menu.help },
  ];

  return (
    <header
      ref={barRef}
      className="relative z-50 flex items-center h-[22px] px-2 bg-[#f5f6f7] border-b border-[#d0d0d0] text-[12px] gap-1"
    >
      <span className="font-semibold text-[#1e1e1e] px-2 border-e border-[#d0d0d0]">
        {t.appTitle}
      </span>
      {menuList.map(({ key, label }) => {
        const isOpen = openMenu === key;
        return (
          <div key={key} className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(isOpen ? null : key)}
              onMouseEnter={() => {
                if (openMenu !== null) setOpenMenu(key);
              }}
              className={
                isOpen
                  ? 'px-2 py-0.5 bg-[#cce8ff] outline outline-1 outline-[#0078d7]'
                  : 'px-2 py-0.5 hover:bg-[#e5f1fb] hover:outline hover:outline-1 hover:outline-[#0078d7]'
              }
            >
              {label}
            </button>
            {isOpen && (
              <div
                className={`absolute top-[21px] min-w-[215px] bg-[#f5f6f7] border border-[#999999] py-1 shadow-sm z-50 ${
                  lang === 'ar' ? 'right-0' : 'left-0'
                }`}
              >
                {menus[key].map((item, idx) => (
                  <div key={idx}>
                    {item.separatorBefore && (
                      <div className="my-1 border-t border-[#d4d4d4]" />
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        item.onClick();
                      }}
                      className="w-full text-start px-3 py-1 flex items-center justify-between gap-4 hover:bg-[#e5f1fb] hover:outline hover:outline-1 hover:outline-[#0078d7] text-[#1e1e1e]"
                    >
                      <span className="whitespace-pre">{item.label}</span>
                      {item.shortcut && (
                        <span
                          dir="ltr"
                          className="text-[11px] text-[#666666] font-mono"
                        >
                          {item.shortcut}
                        </span>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
      {availableUpdateVersion && (
        <button
          type="button"
          onClick={onOpenUpdateDialog}
          className="ms-auto px-2 py-0.5 text-[11px] font-semibold bg-[#cce8ff] border border-[#0078d7] text-[#004578] hover:bg-[#b8dcfa]"
          title={`${t.dialogs.updateTitle} (v${availableUpdateVersion})`}
        >
          ↓ {t.dialogs.updateBadge} v{availableUpdateVersion}
        </button>
      )}
    </header>
  );
}
