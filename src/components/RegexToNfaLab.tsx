import { useMemo, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  BackgroundVariant,
} from '@xyflow/react';
import type { Automaton, SimulationState } from '../types/automata';
import { TRANSLATIONS, type Language } from '../i18n/translations';
import { regexToNfaNoEpsilon } from '../engine/regexToNfaEngine';
import {
  createInitialSimulation,
  runFullSimulation,
  stepSimulation,
  toReactFlowGraph,
  transitionKey,
} from '../engine/automataEngine';

interface RegexToNfaLabProps {
  lang?: Language;
  isDark?: boolean;
  initialRegex?: string;
  onRegexChange?: (regex: string) => void;
  onStatusChange?: (msg: string) => void;
}

const PRESETS = ['(a|b)*ab', 'a(a|b)*', '(0|1)*01', 'ab*a'];

export function RegexToNfaLab({
  lang = 'en',
  isDark = false,
  initialRegex = '(a|b)*ab',
  onRegexChange,
  onStatusChange,
}: RegexToNfaLabProps) {
  const t = TRANSLATIONS[lang].regex;
  const dfaT = TRANSLATIONS[lang].dfa;
  const [regex, setRegex] = useState(initialRegex);
  const [error, setError] = useState<string | null>(null);
  const [nfa, setNfa] = useState<Automaton>(() =>
    regexToNfaNoEpsilon(initialRegex)
  );
  const [testInput, setTestInput] = useState('aab');
  const [sim, setSim] = useState<SimulationState | null>(null);

  const { nodes, edges } = useMemo(
    () => toReactFlowGraph(nfa, sim, isDark),
    [nfa, sim, isDark]
  );

  const handleConvert = (expr = regex) => {
    try {
      const result = regexToNfaNoEpsilon(expr);
      setNfa(result);
      setError(null);
      setSim(null);
      onRegexChange?.(expr);
      onStatusChange?.(
        `Converted "${expr}" → NFA (No-ε) with ${result.states.length} states`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid regex.';
      setError(msg);
      onStatusChange?.(`Regex error: ${msg}`);
    }
  };

  const handleStep = () => {
    setSim((prev) => {
      const current = prev ?? createInitialSimulation(nfa, testInput);
      if (prev === null) return current;
      const next = stepSimulation(nfa, current);
      if (next.status === 'accepted' || next.status === 'rejected') {
        onStatusChange?.(
          `"${testInput}" ${
            next.status === 'accepted' ? dfaT.accepted : dfaT.rejected
          }`
        );
      }
      return next;
    });
  };

  const handleRun = () => {
    const result = runFullSimulation(nfa, testInput);
    setSim(result);
    onStatusChange?.(
      `"${testInput}" ${
        result.status === 'accepted' ? dfaT.accepted : dfaT.rejected
      }`
    );
  };

  const handleReset = () => {
    setSim(null);
    onStatusChange?.('Simulation reset');
  };

  return (
    <div className="flex flex-1 min-h-0">
      {/* Left Panel: Regex Input, Transition Table & String Tester */}
      <aside className="w-[380px] flex flex-col border-r border-[#c8c8c8] bg-[#f7f7f7] min-h-0">
        <div className="p-2 bg-[#efefef] border-b border-[#d0d0d0] flex flex-col gap-1.5">
          <div className="font-semibold text-[11px] uppercase tracking-wide text-[#444444]">
            {t.title}
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              dir="ltr"
              value={regex}
              onChange={(e) => setRegex(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleConvert();
              }}
              className="win-input flex-1 font-mono"
              placeholder="e.g. (a|b)*ab"
            />
            <button onClick={() => handleConvert()} className="win-btn">
              {t.convert}
            </button>
          </div>
          <div className="flex items-center gap-1 flex-wrap">
            <span className="text-[11px] text-[#555555]">{t.examples}</span>
            {PRESETS.map((p) => (
              <button
                key={p}
                onClick={() => {
                  setRegex(p);
                  handleConvert(p);
                }}
                className="px-1.5 py-0.5 text-[11px] font-mono bg-[#ffffff] border border-[#c0c0c0] hover:border-[#0078d7] hover:bg-[#e5f1fb]"
              >
                {p}
              </button>
            ))}
          </div>
          {error && (
            <div className="border border-[#a94442] bg-[#f2dede] text-[#a94442] px-2 py-1 text-[11px]">
              {error}
            </div>
          )}
        </div>

        {/* Generated NFA (No-ε) Transition Table */}
        <div className="p-2 flex flex-col gap-1.5 flex-1 min-h-0 overflow-auto">
          <div className="font-semibold text-[11px] uppercase tracking-wide text-[#444444]">
            {t.tableTitle}
          </div>
          <div className="border border-[#c8c8c8] bg-[#ffffff] overflow-auto">
            <table dir="ltr" className="w-full border-collapse text-left text-[12px]">
              <thead>
                <tr className="bg-gradient-to-b from-[#ffffff] to-[#ededed] border-b border-[#c8c8c8] text-[#333333]">
                  <th className="px-2 py-1 border-r border-[#d8d8d8] font-normal">{t.state}</th>
                  {nfa.alphabet.map((sym) => (
                    <th
                      key={sym}
                      className="px-2 py-1 border-r border-[#d8d8d8] font-normal"
                    >
                      {sym}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {nfa.states.map((st) => {
                  const isStart = st.id === nfa.startState;
                  const isAccept = nfa.acceptStates.includes(st.id);
                  const isActive = sim?.activeStates.includes(st.id) ?? false;
                  const prefix = `${isStart ? '→ ' : ''}${isAccept ? '* ' : ''}`;
                  return (
                    <tr
                      key={st.id}
                      className={`border-b border-[#e5e5e5] ${
                        isActive ? 'bg-[#e5f1fb]' : ''
                      }`}
                    >
                      <td className="px-2 py-1 border-r border-[#e5e5e5] font-semibold">
                        {prefix}
                        {st.label}
                      </td>
                      {nfa.alphabet.map((sym) => {
                        const targets =
                          nfa.transitions[transitionKey(st.id, sym)] ?? [];
                        return (
                          <td
                            key={sym}
                            className="px-2 py-1 border-r border-[#e5e5e5]"
                          >
                            {targets.length > 0 ? targets.join(', ') : '-'}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* String Tester */}
        <div className="border-t border-[#c8c8c8] bg-[#efefef] p-2 flex flex-col gap-1.5">
          <div className="font-semibold text-[11px] uppercase tracking-wide text-[#444444]">
            {t.testString}
          </div>
          <div className="flex items-center gap-1.5">
            <label className="text-[#333333]">{t.input}</label>
            <input
              type="text"
              dir="ltr"
              value={testInput}
              onChange={(e) => {
                setTestInput(e.target.value);
                setSim(null);
              }}
              className="win-input flex-1 font-mono"
            />
            <button onClick={handleStep} className="win-btn">
              {dfaT.step}
            </button>
            <button onClick={handleRun} className="win-btn">
              {dfaT.run}
            </button>
            <button onClick={handleReset} className="win-btn">
              {dfaT.reset}
            </button>
          </div>
          {sim && (
            <div className="border border-[#c8c8c8] bg-[#ffffff] px-2 py-1 text-[11px] font-mono flex items-center justify-between">
              <span>
                {dfaT.stepLabel} {sim.index}/{sim.input.length} |{' '}
                {dfaT.activeLabel}:{' '}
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
                  ? dfaT.accepted
                  : sim.status === 'rejected'
                    ? dfaT.rejected
                    : dfaT.running}
              </span>
            </div>
          )}
        </div>
      </aside>

      {/* Right Panel: React Flow Diagram Canvas */}
      <section className="flex-1 flex flex-col min-w-0 bg-[#ffffff]">
        <div className="px-2 py-1 bg-[#efefef] border-b border-[#d0d0d0] flex items-center justify-between">
          <span className="font-semibold text-[11px] uppercase tracking-wide text-[#444444]">
            {t.diagramTitle}
          </span>
          <span className="text-[11px] text-[#666666]">
            {t.statesCount}: {nfa.states.length} | {t.alphabetLabel}: {'{'}
            {nfa.alphabet.join(', ')}
            {'}'}
          </span>
        </div>
        <div dir="ltr" className="flex-1 relative ct-diagram-canvas">
          <ReactFlow
            nodes={nodes}
            edges={edges}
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
