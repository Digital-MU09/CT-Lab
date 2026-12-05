import { useCallback, useMemo, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  BackgroundVariant,
  type Node,
  type OnNodeDrag,
} from '@xyflow/react';
import type {
  Automaton,
  AutomatonMode,
  SimulationState,
} from '../types/automata';
import { TRANSLATIONS, type Language } from '../i18n/translations';
import {
  createInitialSimulation,
  runFullSimulation,
  stepSimulation,
  toReactFlowGraph,
  transitionKey,
} from '../engine/automataEngine';

export const DEFAULT_AUTOMATON: Automaton = {
  mode: 'DFA',
  states: [
    { id: 'q0', label: 'q0', x: 100, y: 140 },
    { id: 'q1', label: 'q1', x: 280, y: 140 },
    { id: 'q2', label: 'q2', x: 460, y: 140 },
  ],
  alphabet: ['a', 'b'],
  transitions: {
    'q0::a': ['q1'],
    'q0::b': ['q0'],
    'q1::a': ['q1'],
    'q1::b': ['q2'],
    'q2::a': ['q1'],
    'q2::b': ['q0'],
  },
  startState: 'q0',
  acceptStates: ['q2'],
};

interface DfaNfaLabProps {
  lang?: Language;
  isDark?: boolean;
  initialAutomaton?: Automaton;
  onAutomatonChange?: (automaton: Automaton) => void;
  onStatusChange?: (msg: string) => void;
}

export function DfaNfaLab({
  lang = 'en',
  isDark = false,
  initialAutomaton,
  onAutomatonChange,
  onStatusChange,
}: DfaNfaLabProps) {
  const t = TRANSLATIONS[lang].dfa;
  const [automaton, setAutomatonState] = useState<Automaton>(
    initialAutomaton ?? DEFAULT_AUTOMATON
  );
  const setAutomaton = useCallback(
    (updater: Automaton | ((prev: Automaton) => Automaton)) => {
      setAutomatonState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        onAutomatonChange?.(next);
        return next;
      });
    },
    [onAutomatonChange]
  );
  const [alphabetText, setAlphabetText] = useState('a, b');
  const [inputString, setInputString] = useState('ab');
  const [sim, setSim] = useState<SimulationState | null>(null);

  const { nodes, edges } = useMemo(
    () => toReactFlowGraph(automaton, sim, isDark),
    [automaton, sim, isDark]
  );

  const handleModeChange = (mode: AutomatonMode) => {
    setAutomaton((prev) => ({ ...prev, mode }));
    setSim(null);
    onStatusChange?.(`Switched to ${mode} mode`);
  };

  const handleAlphabetApply = () => {
    const parsed = Array.from(
      new Set(
        alphabetText
          .split(',')
          .map((s) => s.trim())
          .filter((s) => s.length > 0)
      )
    );
    if (parsed.length === 0) return;
    setAutomaton((prev) => {
      const nextTransitions: Record<string, string[]> = {};
      for (const [k, targets] of Object.entries(prev.transitions)) {
        const [, sym] = k.split('::');
        if (parsed.includes(sym)) {
          nextTransitions[k] = targets;
        }
      }
      return { ...prev, alphabet: parsed, transitions: nextTransitions };
    });
    setSim(null);
    onStatusChange?.(`Alphabet updated: {${parsed.join(', ')}}`);
  };

  const handleAddState = () => {
    const nextIdx = automaton.states.length;
    let id = `q${nextIdx}`;
    const existingIds = new Set(automaton.states.map((s) => s.id));
    let counter = nextIdx;
    while (existingIds.has(id)) {
      counter += 1;
      id = `q${counter}`;
    }
    const newState = {
      id,
      label: id,
      x: 100 + (nextIdx % 4) * 140,
      y: 100 + Math.floor(nextIdx / 4) * 110,
    };
    setAutomaton((prev) => ({
      ...prev,
      states: [...prev.states, newState],
      startState: prev.startState || id,
    }));
    setSim(null);
    onStatusChange?.(`Added state ${id}`);
  };

  const handleRemoveState = (id: string) => {
    setAutomaton((prev) => {
      const remaining = prev.states.filter((s) => s.id !== id);
      const nextTransitions: Record<string, string[]> = {};
      for (const [k, targets] of Object.entries(prev.transitions)) {
        const [from] = k.split('::');
        if (from === id) continue;
        const filtered = targets.filter((t) => t !== id);
        if (filtered.length > 0) nextTransitions[k] = filtered;
      }
      return {
        ...prev,
        states: remaining,
        transitions: nextTransitions,
        startState:
          prev.startState === id ? (remaining[0]?.id ?? '') : prev.startState,
        acceptStates: prev.acceptStates.filter((s) => s !== id),
      };
    });
    setSim(null);
  };

  const handleToggleAccept = (id: string) => {
    setAutomaton((prev) => {
      const exists = prev.acceptStates.includes(id);
      return {
        ...prev,
        acceptStates: exists
          ? prev.acceptStates.filter((s) => s !== id)
          : [...prev.acceptStates, id],
      };
    });
    setSim(null);
  };

  const handleSetStart = (id: string) => {
    setAutomaton((prev) => ({ ...prev, startState: id }));
    setSim(null);
  };

  const handleTransitionChange = (
    from: string,
    symbol: string,
    rawValue: string
  ) => {
    const validIds = new Set(automaton.states.map((s) => s.id));
    const parsed = rawValue
      .split(',')
      .map((s) => s.trim())
      .filter((s) => validIds.has(s));

    const targets = automaton.mode === 'DFA' ? parsed.slice(0, 1) : parsed;
    const key = transitionKey(from, symbol);

    setAutomaton((prev) => {
      const next = { ...prev.transitions };
      if (targets.length === 0) {
        delete next[key];
      } else {
        next[key] = targets;
      }
      return { ...prev, transitions: next };
    });
    setSim(null);
  };

  const handleNodeDragStop: OnNodeDrag<Node> = useCallback(
    (_event, node) => {
      setAutomaton((prev) => ({
        ...prev,
        states: prev.states.map((st) =>
          st.id === node.id
            ? { ...st, x: node.position.x, y: node.position.y }
            : st
        ),
      }));
    },
    []
  );

  const handleStep = () => {
    setSim((prev) => {
      const current = prev ?? createInitialSimulation(automaton, inputString);
      if (prev === null) {
        onStatusChange?.(`Simulation started on "${inputString}"`);
        return current;
      }
      const next = stepSimulation(automaton, current);
      if (next.status === 'accepted') {
        onStatusChange?.(`"${inputString}" ${t.accepted}`);
      } else if (next.status === 'rejected') {
        onStatusChange?.(`"${inputString}" ${t.rejected}`);
      }
      return next;
    });
  };

  const handleRun = () => {
    const result = runFullSimulation(automaton, inputString);
    setSim(result);
    onStatusChange?.(
      `"${inputString}" ${
        result.status === 'accepted' ? t.accepted : t.rejected
      }`
    );
  };

  const handleReset = () => {
    setSim(null);
    onStatusChange?.('Simulation reset');
  };

  return (
    <div className="flex flex-1 min-h-0">
      {/* Left Panel: Controls, Transition Table & Simulator */}
      <aside className="w-[380px] flex flex-col border-r border-[#c8c8c8] bg-[#f7f7f7] min-h-0">
        {/* Mode & Alphabet Bar */}
        <div className="px-2 py-1.5 bg-[#efefef] border-b border-[#d0d0d0] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <span className="font-semibold text-[11px] text-[#333333] me-1">
              {t.mode}
            </span>
            {(['DFA', 'NFA'] as AutomatonMode[]).map((m) => (
              <button
                key={m}
                onClick={() => handleModeChange(m)}
                className={
                  automaton.mode === m
                    ? 'px-2.5 h-[22px] text-[11px] font-semibold bg-[#dce8f5] border border-[#5c85b8] text-[#1e1e1e] rounded-[2px]'
                    : 'px-2.5 h-[22px] text-[11px] bg-gradient-to-b from-[#f5f5f5] to-[#e5e5e5] border border-[#adadad] text-[#333333] rounded-[2px] hover:border-[#7a7a7a]'
                }
              >
                {m}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <span className="text-[11px] text-[#333333]">{t.alphabet}</span>
            <input
              type="text"
              dir="ltr"
              value={alphabetText}
              onChange={(e) => setAlphabetText(e.target.value)}
              className="win-input w-[72px] font-mono"
              title="Comma-separated alphabet symbols"
            />
            <button onClick={handleAlphabetApply} className="win-btn">
              {t.set}
            </button>
          </div>
        </div>

        {/* Transition Table */}
        <div className="p-2 flex flex-col gap-1.5 flex-1 min-h-0 overflow-auto">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[12px] text-[#333333]">
              {t.transitionTable}
            </span>
            <button onClick={handleAddState} className="win-btn">
              {t.addState}
            </button>
          </div>

          <div className="border border-[#c8c8c8] bg-[#ffffff] overflow-auto">
            <table className="w-full border-collapse text-left text-[12px]">
              <thead>
                <tr className="bg-gradient-to-b from-[#ffffff] to-[#ededed] border-b border-[#c8c8c8] text-[#333333]">
                    <th className="px-1.5 py-1 border-r border-[#d8d8d8] w-[48px] font-normal">
                      {t.flags}
                    </th>
                    <th className="px-2 py-1 border-r border-[#d8d8d8] font-normal">{t.state}</th>
                  {automaton.alphabet.map((sym) => (
                    <th
                      key={sym}
                      className="px-2 py-1 border-r border-[#d8d8d8] font-normal"
                    >
                      {sym}
                    </th>
                  ))}
                  <th className="px-1.5 py-1 w-[28px]"></th>
                </tr>
              </thead>
              <tbody>
                {automaton.states.map((st) => {
                  const isStart = st.id === automaton.startState;
                  const isAccept = automaton.acceptStates.includes(st.id);
                  const isActive = sim?.activeStates.includes(st.id) ?? false;
                  return (
                    <tr
                      key={st.id}
                      className={`border-b border-[#e5e5e5] ${
                        isActive ? 'bg-[#e5f1fb]' : ''
                      }`}
                    >
                      <td className="px-1 py-0.5 border-r border-[#e5e5e5] whitespace-nowrap">
                        <button
                          onClick={() => handleSetStart(st.id)}
                          title="Set as Start State"
                          className={`px-1 text-[11px] border rounded-[1px] ${
                            isStart
                              ? 'bg-[#dce8f5] border-[#5c85b8] text-[#1e1e1e] font-semibold'
                              : 'bg-[#f5f5f5] border-[#c8c8c8] text-[#888888]'
                          }`}
                        >
                          →
                        </button>
                        <button
                          onClick={() => handleToggleAccept(st.id)}
                          title="Toggle Accept State"
                          className={`ml-0.5 px-1 text-[11px] border rounded-[1px] ${
                            isAccept
                              ? 'bg-[#e6e6e6] border-[#707070] text-[#1e1e1e] font-semibold'
                              : 'bg-[#f5f5f5] border-[#c8c8c8] text-[#888888]'
                          }`}
                        >
                          *
                        </button>
                      </td>
                      <td className="px-2 py-1 border-r border-[#e5e5e5] font-semibold text-[#1e1e1e]">
                        {st.label}
                      </td>
                      {automaton.alphabet.map((sym) => {
                        const val = (
                          automaton.transitions[transitionKey(st.id, sym)] ?? []
                        ).join(', ');
                        return (
                          <td
                            key={sym}
                            className="p-0.5 border-r border-[#e5e5e5]"
                          >
                            <input
                              type="text"
                              value={val}
                              placeholder="-"
                              onChange={(e) =>
                                handleTransitionChange(
                                  st.id,
                                  sym,
                                  e.target.value
                                )
                              }
                              className="w-full px-1 py-0.5 font-mono text-[12px] bg-transparent focus:bg-[#ffffff] focus:outline focus:outline-1 focus:outline-[#0078d7]"
                            />
                          </td>
                        );
                      })}
                      <td className="px-1 py-0.5 text-center">
                        <button
                          onClick={() => handleRemoveState(st.id)}
                          title={`Remove ${st.label}`}
                          className="text-[#888888] hover:text-[#a94442] font-bold"
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="text-[11px] text-[#666666]">
            {t.tip}
            {automaton.mode === 'NFA' && t.nfaTip}
          </div>
        </div>

        {/* String Simulator */}
        <div className="border-t border-[#c8c8c8] bg-[#efefef] p-2 flex flex-col gap-1.5">
          <div className="font-semibold text-[11px] uppercase tracking-wide text-[#444444]">
            {t.simulator}
          </div>
          <div className="flex items-center gap-1.5">
            <label className="text-[#333333]">{t.input}</label>
            <input
              type="text"
              dir="ltr"
              value={inputString}
              onChange={(e) => {
                setInputString(e.target.value);
                setSim(null);
              }}
              className="win-input flex-1 font-mono"
            />
            <button onClick={handleStep} className="win-btn">
              {t.step}
            </button>
            <button onClick={handleRun} className="win-btn">
              {t.run}
            </button>
            <button onClick={handleReset} className="win-btn">
              {t.reset}
            </button>
          </div>
          {sim && (
            <div className="border border-[#c8c8c8] bg-[#ffffff] px-2 py-1 text-[11px] font-mono flex items-center justify-between">
              <span>
                {t.stepLabel} {sim.index}/{sim.input.length} | {t.activeLabel}:{' '}
                <span dir="ltr">
                  {sim.activeStates.length > 0
                    ? `{${sim.activeStates.join(', ')}}`
                    : '∅'}
                </span>
              </span>
              <span
                className={
                  sim.status === 'accepted'
                    ? 'font-bold text-[#2e6b2e]'
                    : sim.status === 'rejected'
                      ? 'font-bold text-[#a94442]'
                      : 'font-bold text-[#0066cc]'
                }
              >
                {sim.status === 'accepted'
                  ? t.accepted
                  : sim.status === 'rejected'
                    ? t.rejected
                    : t.running}
              </span>
            </div>
          )}
        </div>
      </aside>

      {/* Right Panel: React Flow Diagram Canvas */}
      <section className="flex-1 flex flex-col min-w-0 bg-[#ffffff]">
        <div className="px-2 py-1 bg-[#efefef] border-b border-[#d0d0d0] flex items-center justify-between">
          <span className="font-semibold text-[11px] uppercase tracking-wide text-[#444444]">
            {t.diagramTitle} ({automaton.mode})
          </span>
          <span className="text-[11px] text-[#666666]">
            {t.statesCount}: {automaton.states.length} | {t.alphabetLabel}: {'{'}
            {automaton.alphabet.join(', ')}
            {'}'}
          </span>
        </div>
        <div dir="ltr" className="flex-1 relative ct-diagram-canvas">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodeDragStop={handleNodeDragStop}
            style={{ backgroundColor: '#ffffff' }}
            fitView
          >
            <Background
              variant={BackgroundVariant.Lines}
              gap={20}
              lineWidth={0.5}
              color={isDark ? '#2a2a2d' : '#f0f0f0'}
            />
            <Controls />
          </ReactFlow>
        </div>
      </section>
    </div>
  );
}
