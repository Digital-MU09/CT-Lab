import { MarkerType, type Edge, type Node } from '@xyflow/react';

export interface ProductionRule {
  id: number;
  lhs: string;
  rhs: string[]; // empty array or ['ε'] represents epsilon
}

export interface CfgGrammar {
  startSymbol: string;
  rules: ProductionRule[];
  nonTerminals: Set<string>;
}

export interface DerivationStep {
  step: number;
  form: string[];
  ruleId: number | null;
  ruleText: string;
}

export interface ParseTreeNode {
  id: string;
  symbol: string;
  isTerminal: boolean;
  children: ParseTreeNode[];
}

export function parseGrammar(text: string): CfgGrammar {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    throw new Error('Grammar cannot be empty.');
  }

  const rules: ProductionRule[] = [];
  const nonTerminals = new Set<string>();
  let ruleId = 1;

  for (const line of lines) {
    const arrowIdx = line.indexOf('->');
    if (arrowIdx === -1) {
      throw new Error(`Invalid rule (missing "->"): ${line}`);
    }
    const lhs = line.slice(0, arrowIdx).trim();
    if (!lhs) {
      throw new Error(`Missing left-hand side in rule: ${line}`);
    }
    nonTerminals.add(lhs);

    const rhsRaw = line.slice(arrowIdx + 2).trim();
    const alternatives = rhsRaw.split('|').map((a) => a.trim());

    for (const alt of alternatives) {
      if (alt === '' || alt === 'ε' || alt === 'eps') {
        rules.push({ id: ruleId++, lhs, rhs: ['ε'] });
      } else {
        // Tokenize by spaces if spaces exist, otherwise character-by-character
        const tokens = alt.includes(' ')
          ? alt.split(/\s+/).filter(Boolean)
          : alt.split('');
        rules.push({ id: ruleId++, lhs, rhs: tokens });
      }
    }
  }

  return {
    startSymbol: rules[0].lhs,
    rules,
    nonTerminals,
  };
}

export function deriveLeftmost(
  grammar: CfgGrammar,
  targetInput: string,
  maxSteps = 400
): { steps: DerivationStep[]; tree: ParseTreeNode } | null {
  const cleanedTarget = targetInput.trim();
  const targetTokens =
    cleanedTarget === '' || cleanedTarget === 'ε'
      ? []
      : cleanedTarget.includes(' ')
        ? cleanedTarget.split(/\s+/).filter(Boolean)
        : cleanedTarget.split('');

  interface SearchNode {
    form: string[];
    steps: DerivationStep[];
    appliedRules: { rule: ProductionRule; ntIndex: number }[];
  }

  const initial: SearchNode = {
    form: [grammar.startSymbol],
    steps: [
      {
        step: 0,
        form: [grammar.startSymbol],
        ruleId: null,
        ruleText: 'Start',
      },
    ],
    appliedRules: [],
  };

  const queue: SearchNode[] = [initial];
  const visited = new Set<string>([grammar.startSymbol]);
  let explored = 0;

  while (queue.length > 0 && explored < maxSteps) {
    const curr = queue.shift()!;
    explored++;

    const firstNtIdx = curr.form.findIndex((sym) =>
      grammar.nonTerminals.has(sym)
    );

    if (firstNtIdx === -1) {
      if (
        curr.form.length === targetTokens.length &&
        curr.form.every((t, i) => t === targetTokens[i])
      ) {
        const tree = buildParseTree(grammar, curr.appliedRules);
        return { steps: curr.steps, tree };
      }
      continue;
    }

    // Prune if terminal prefix doesn't match target
    const terminalPrefix = curr.form.slice(0, firstNtIdx);
    const prefixMatches = terminalPrefix.every(
      (t, i) => i < targetTokens.length && t === targetTokens[i]
    );
    if (!prefixMatches) continue;

    if (curr.form.length > targetTokens.length + 6) continue;

    const nt = curr.form[firstNtIdx];
    const matchingRules = grammar.rules.filter((r) => r.lhs === nt);

    for (const rule of matchingRules) {
      const replacement = rule.rhs[0] === 'ε' ? [] : rule.rhs;
      const nextForm = [
        ...curr.form.slice(0, firstNtIdx),
        ...replacement,
        ...curr.form.slice(firstNtIdx + 1),
      ];
      const key = nextForm.join(' ');
      if (visited.has(key)) continue;
      visited.add(key);

      const ruleText = `#${rule.id}: ${rule.lhs} → ${rule.rhs.join(' ')}`;
      queue.push({
        form: nextForm,
        steps: [
          ...curr.steps,
          {
            step: curr.steps.length,
            form: nextForm.length === 0 ? ['ε'] : nextForm,
            ruleId: rule.id,
            ruleText,
          },
        ],
        appliedRules: [...curr.appliedRules, { rule, ntIndex: firstNtIdx }],
      });
    }
  }

  return null;
}

function buildParseTree(
  grammar: CfgGrammar,
  appliedRules: { rule: ProductionRule }[]
): ParseTreeNode {
  let nodeCounter = 0;
  const root: ParseTreeNode = {
    id: `n${nodeCounter++}`,
    symbol: grammar.startSymbol,
    isTerminal: false,
    children: [],
  };

  const leafQueue: ParseTreeNode[] = [root];

  for (const { rule } of appliedRules) {
    const targetIdx = leafQueue.findIndex(
      (n) => !n.isTerminal && n.symbol === rule.lhs && n.children.length === 0
    );
    if (targetIdx === -1) break;
    const parent = leafQueue[targetIdx];

    const children: ParseTreeNode[] = rule.rhs.map((sym) => ({
      id: `n${nodeCounter++}`,
      symbol: sym,
      isTerminal: !grammar.nonTerminals.has(sym),
      children: [],
    }));
    parent.children = children;

    leafQueue.splice(targetIdx, 1, ...children.filter((c) => !c.isTerminal));
  }

  return root;
}

export function parseTreeToReactFlow(
  root: ParseTreeNode,
  isDark = false
): {
  nodes: Node[];
  edges: Edge[];
} {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  let leafX = 0;
  const edgeColor = isDark ? '#b8b8b8' : '#333333';

  function layout(node: ParseTreeNode, depth: number): number {
    if (node.children.length === 0) {
      const x = leafX * 80 + 60;
      leafX++;
      nodes.push({
        id: node.id,
        position: { x, y: depth * 85 + 30 },
        data: { label: node.symbol },
        style: {
          width: 40,
          height: 26,
          borderRadius: 1,
          border: node.isTerminal
            ? `1px solid ${isDark ? '#686868' : '#888888'}`
            : `1px solid ${isDark ? '#3399ff' : '#2b579a'}`,
          backgroundColor: node.isTerminal
            ? isDark
              ? '#252526'
              : '#ffffff'
            : isDark
              ? '#264f78'
              : '#ebf3fa',
          color: isDark ? '#e1e1e1' : '#1e1e1e',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'Consolas, "Courier New", monospace',
          fontSize: '12px',
          fontWeight: node.isTerminal ? 400 : 600,
        },
      });
      return x;
    }

    const childXs = node.children.map((c) => layout(c, depth + 1));
    const x = (childXs[0] + childXs[childXs.length - 1]) / 2;

    nodes.push({
      id: node.id,
      position: { x, y: depth * 85 + 30 },
      data: { label: node.symbol },
      style: {
        width: 40,
        height: 26,
        borderRadius: 1,
        border: `1px solid ${isDark ? '#3399ff' : '#2b579a'}`,
        backgroundColor: isDark ? '#264f78' : '#ebf3fa',
        color: isDark ? '#e1e1e1' : '#1e1e1e',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'Consolas, "Courier New", monospace',
        fontSize: '12px',
        fontWeight: 600,
      },
    });

    for (const child of node.children) {
      edges.push({
        id: `e-${node.id}-${child.id}`,
        source: node.id,
        target: child.id,
        type: 'straight',
        markerEnd: { type: MarkerType.ArrowClosed, color: edgeColor },
        style: { stroke: edgeColor, strokeWidth: 1.1 },
      });
    }

    return x;
  }

  layout(root, 0);
  return { nodes, edges };
}
