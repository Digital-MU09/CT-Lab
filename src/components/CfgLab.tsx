import { useMemo, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  BackgroundVariant,
} from '@xyflow/react';
import {
  deriveLeftmost,
  parseGrammar,
  parseTreeToReactFlow,
  type DerivationStep,
  type ParseTreeNode,
} from '../engine/cfgEngine';
import { TRANSLATIONS, type Language } from '../i18n/translations';

interface CfgLabProps {
  lang?: Language;
  isDark?: boolean;
  initialGrammar?: string;
  initialTarget?: string;
  onCfgChange?: (grammarText: string, targetString: string) => void;
  onStatusChange?: (msg: string) => void;
}

const DEFAULT_GRAMMAR = `S -> aSb | ε`;

const PRESETS = [
  { label: 'aⁿbⁿ', grammar: 'S -> aSb | ε', target: 'aabb' },
  {
    label: 'Balanced ()',
    grammar: 'S -> (S) | SS | ε',
    target: '(())',
  },
  {
    label: 'Palindrome',
    grammar: 'S -> aSa | bSb | a | b | ε',
    target: 'abba',
  },
];

const SYMBOL_KEYS = ['ε', '->', '|', 'λ', '∅'];

export function CfgLab({
  lang = 'en',
  isDark = false,
  initialGrammar = DEFAULT_GRAMMAR,
  initialTarget = 'aabb',
  onCfgChange,
  onStatusChange,
}: CfgLabProps) {
  const t = TRANSLATIONS[lang].cfg;
  const [grammarText, setGrammarText] = useState(initialGrammar);
  const [targetString, setTargetString] = useState(initialTarget);
  const [error, setError] = useState<string | null>(null);
  const [steps, setSteps] = useState<DerivationStep[]>(() => {
    try {
      const g = parseGrammar(initialGrammar);
      return deriveLeftmost(g, initialTarget)?.steps ?? [];
    } catch {
      return [];
    }
  });
  const [tree, setTree] = useState<ParseTreeNode | null>(() => {
    try {
      const g = parseGrammar(initialGrammar);
      return deriveLeftmost(g, initialTarget)?.tree ?? null;
    } catch {
      return null;
    }
  });

  const parsedRules = useMemo(() => {
    try {
      return parseGrammar(grammarText).rules;
    } catch {
      return [];
    }
  }, [grammarText]);

  const { nodes, edges } = useMemo(
    () => (tree ? parseTreeToReactFlow(tree, isDark) : { nodes: [], edges: [] }),
    [tree, isDark]
  );

  const handleDerive = (gText = grammarText, target = targetString) => {
    try {
      const grammar = parseGrammar(gText);
      const result = deriveLeftmost(grammar, target);
      if (!result) {
        setError(`String "${target}" cannot be derived from this grammar.`);
        setSteps([]);
        setTree(null);
        onStatusChange?.(`Derivation failed for "${target}"`);
        return;
      }
      setError(null);
      setSteps(result.steps);
      setTree(result.tree);
      onStatusChange?.(
        `Derived "${target}" in ${result.steps.length - 1} steps`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid grammar.';
      setError(msg);
      setSteps([]);
      setTree(null);
      onStatusChange?.(`CFG error: ${msg}`);
    }
  };

  return (
    <div className="flex flex-1 min-h-0">
      {/* Left Panel: Grammar Editor, Numbered Rules & Derivation Steps */}
      <aside className="w-[400px] flex flex-col border-r border-[#c8c8c8] bg-[#f7f7f7] min-h-0">
        <div className="p-2 bg-[#efefef] border-b border-[#d0d0d0] flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[11px] uppercase tracking-wide text-[#444444]">
              {t.title}
            </span>
            <div className="flex items-center gap-1">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  onClick={() => {
                    setGrammarText(p.grammar);
                    setTargetString(p.target);
                    handleDerive(p.grammar, p.target);
                  }}
                  className="px-1.5 py-0.5 text-[11px] bg-[#ffffff] border border-[#c0c0c0] hover:border-[#0078d7] hover:bg-[#e5f1fb]"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <textarea
            dir="ltr"
            value={grammarText}
            onChange={(e) => {
              setGrammarText(e.target.value);
              onCfgChange?.(e.target.value, targetString);
            }}
            rows={4}
            className="w-full p-1.5 font-mono text-[12px] bg-[#ffffff] border border-[#abadb3] outline-none focus:border-[#0078d7] resize-none"
            placeholder="S -> aSb | ε"
          />

          <div className="flex items-center gap-1 flex-wrap">
            <span className="text-[11px] text-[#555555] me-0.5">{t.symbols}</span>
            {SYMBOL_KEYS.map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => setGrammarText((prev) => `${prev}${sym}`)}
                className="px-2 py-0.5 text-[11px] font-mono bg-[#ffffff] border border-[#adadad] hover:border-[#0078d7] hover:bg-[#e5f1fb]"
                title={`Insert ${sym}`}
              >
                {sym}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <label className="text-[#333333]">{t.target}</label>
            <input
              type="text"
              dir="ltr"
              value={targetString}
              onChange={(e) => setTargetString(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleDerive();
              }}
              className="win-input flex-1 font-mono"
              placeholder="e.g. aabb"
            />
            <button onClick={() => handleDerive()} className="win-btn">
              {t.derive}
            </button>
          </div>

          {error && (
            <div className="border border-[#a94442] bg-[#f2dede] text-[#a94442] px-2 py-1 text-[11px]">
              {error}
            </div>
          )}
        </div>

        {/* Numbered Rules & Leftmost Derivation Table */}
        <div className="p-2 flex flex-col gap-2 flex-1 min-h-0 overflow-auto">
          <div>
            <div className="font-semibold text-[11px] uppercase tracking-wide text-[#444444] mb-1">
              {t.rules}
            </div>
            <div dir="ltr" className="border border-[#c8c8c8] bg-[#ffffff] p-1.5 font-mono text-[11px] flex flex-col gap-0.5">
              {parsedRules.map((r) => (
                <div key={r.id}>
                  <span className="text-[#666666]">#{r.id}</span>{' '}
                  <span className="font-semibold">{r.lhs}</span> →{' '}
                  {r.rhs.join(' ')}
                </div>
              ))}
            </div>
          </div>

          <div className="flex-1 flex flex-col min-h-0">
            <div className="font-semibold text-[11px] uppercase tracking-wide text-[#444444] mb-1">
              {t.derivation}
            </div>
            <div className="border border-[#c8c8c8] bg-[#ffffff] overflow-auto flex-1">
              <table dir="ltr" className="w-full border-collapse text-left text-[12px]">
                <thead>
                  <tr className="bg-gradient-to-b from-[#ffffff] to-[#ededed] border-b border-[#c8c8c8] text-[#333333]">
                    <th className="px-2 py-1 border-r border-[#d8d8d8] w-[42px] font-normal">
                      {t.step}
                    </th>
                    <th className="px-2 py-1 border-r border-[#d8d8d8] font-normal">
                      {t.form}
                    </th>
                    <th className="px-2 py-1 font-normal">{t.rule}</th>
                  </tr>
                </thead>
                <tbody>
                  {steps.map((s) => (
                    <tr key={s.step} className="border-b border-[#e5e5e5]">
                      <td className="px-2 py-1 border-r border-[#e5e5e5] text-[#666666]">
                        {s.step}
                      </td>
                      <td className="px-2 py-1 border-r border-[#e5e5e5] font-semibold">
                        {s.form.join(' ')}
                      </td>
                      <td className="px-2 py-1 text-[11px] text-[#333333]">
                        {s.ruleText}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Panel: Parse Tree Canvas */}
      <section className="flex-1 flex flex-col min-w-0 bg-[#ffffff]">
        <div className="px-2 py-1 bg-[#efefef] border-b border-[#d0d0d0] flex items-center justify-between">
          <span className="font-semibold text-[11px] uppercase tracking-wide text-[#444444]">
            {t.treeTitle}
          </span>
          <span className="text-[11px] text-[#666666]">
            {t.nodes}: {nodes.length}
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
