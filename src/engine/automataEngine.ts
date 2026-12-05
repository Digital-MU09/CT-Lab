import { MarkerType, type Edge, type Node } from '@xyflow/react';
import type { Automaton, SimulationState } from '../types/automata';

export function transitionKey(from: string, symbol: string): string {
  return `${from}::${symbol}`;
}

export function getTargets(
  automaton: Automaton,
  from: string,
  symbol: string
): string[] {
  return automaton.transitions[transitionKey(from, symbol)] ?? [];
}

export function createInitialSimulation(
  automaton: Automaton,
  input: string
): SimulationState {
  const activeStates = automaton.startState ? [automaton.startState] : [];
  if (input.length === 0) {
    const isAccepted = activeStates.some((s) =>
      automaton.acceptStates.includes(s)
    );
    return {
      input,
      index: 0,
      activeStates,
      status: isAccepted ? 'accepted' : 'rejected',
      history: [],
    };
  }
  return {
    input,
    index: 0,
    activeStates,
    status: 'running',
    history: [],
  };
}

export function stepSimulation(
  automaton: Automaton,
  sim: SimulationState
): SimulationState {
  if (sim.status === 'accepted' || sim.status === 'rejected') {
    return sim;
  }
  if (sim.index >= sim.input.length) {
    const isAccepted = sim.activeStates.some((s) =>
      automaton.acceptStates.includes(s)
    );
    return {
      ...sim,
      status: isAccepted ? 'accepted' : 'rejected',
    };
  }

  const symbol = sim.input[sim.index];
  const nextSet = new Set<string>();

  for (const stateId of sim.activeStates) {
    const targets = getTargets(automaton, stateId, symbol);
    for (const t of targets) {
      if (automaton.mode === 'DFA') {
        nextSet.add(t);
        break;
      }
      nextSet.add(t);
    }
  }

  const nextStates = Array.from(nextSet);
  const nextIndex = sim.index + 1;
  const isFinished = nextIndex >= sim.input.length;
  const isAccepted =
    isFinished &&
    nextStates.some((s) => automaton.acceptStates.includes(s));

  const nextStatus =
    nextStates.length === 0
      ? 'rejected'
      : isFinished
        ? isAccepted
          ? 'accepted'
          : 'rejected'
        : 'running';

  return {
    ...sim,
    index: nextIndex,
    activeStates: nextStates,
    status: nextStatus,
    history: [
      ...sim.history,
      { symbol, from: sim.activeStates, to: nextStates },
    ],
  };
}

export function runFullSimulation(
  automaton: Automaton,
  input: string
): SimulationState {
  let current = createInitialSimulation(automaton, input);
  while (current.status === 'running') {
    current = stepSimulation(automaton, current);
  }
  return current;
}

export function toReactFlowGraph(
  automaton: Automaton,
  sim: SimulationState | null,
  isDark = false
): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = automaton.states.map((st) => {
    const isStart = st.id === automaton.startState;
    const isAccept = automaton.acceptStates.includes(st.id);
    const isActive = sim?.activeStates.includes(st.id) ?? false;

    let bg = isDark ? '#2d2d30' : '#FFFDF0';
    let borderColor = isDark ? '#9a9a9e' : '#222222';
    if (isActive) {
      if (sim?.status === 'accepted') {
        bg = isDark ? '#1e3a24' : '#DFF0D8';
        borderColor = isDark ? '#4ec969' : '#2E6B2E';
      } else if (sim?.status === 'rejected') {
        bg = isDark ? '#4a2020' : '#F2DEDE';
        borderColor = isDark ? '#e06c75' : '#A94442';
      } else {
        bg = isDark ? '#264f78' : '#CCE8FF';
        borderColor = isDark ? '#3399ff' : '#0066CC';
      }
    }

    return {
      id: st.id,
      position: { x: st.x, y: st.y },
      data: { label: isStart ? `→ ${st.label}` : st.label },
      style: {
        width: 52,
        height: 52,
        borderRadius: '50%',
        border: isAccept
          ? `3px double ${borderColor}`
          : `1.5px solid ${borderColor}`,
        backgroundColor: bg,
        color: isDark ? '#e1e1e1' : '#1e1e1e',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'Consolas, "Courier New", monospace',
        fontSize: '12px',
        fontWeight: 600,
      },
    };
  });

  // Group parallel edges between the same (source, target) pair for symbols in Σ
  const grouped = new Map<string, string[]>();
  for (const [key, targets] of Object.entries(automaton.transitions)) {
    const [from, symbol] = key.split('::');
    if (!automaton.alphabet.includes(symbol)) continue;
    for (const to of targets) {
      const pairKey = `${from}::${to}`;
      const existing = grouped.get(pairKey) ?? [];
      if (!existing.includes(symbol)) {
        grouped.set(pairKey, [...existing, symbol]);
      }
    }
  }

  const edgeColor = isDark ? '#c8c8c8' : '#222222';
  const edges: Edge[] = Array.from(grouped.entries()).map(
    ([pairKey, symbols]) => {
      const [source, target] = pairKey.split('::');
      return {
        id: `e-${source}-${target}`,
        source,
        target,
        label: symbols.join(', '),
        markerEnd: { type: MarkerType.ArrowClosed, color: edgeColor },
        style: { stroke: edgeColor, strokeWidth: 1.25 },
        labelStyle: {
          fontFamily: 'Consolas, "Courier New", monospace',
          fontSize: 12,
          fontWeight: 600,
          fill: isDark ? '#e1e1e1' : '#1e1e1e',
        },
        labelBgStyle: {
          fill: isDark ? '#1e1e1e' : '#ffffff',
          fillOpacity: 0.95,
        },
      };
    }
  );

  return { nodes, edges };
}
