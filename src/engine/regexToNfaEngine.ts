import type { Automaton, AutomatonState, TransitionMap } from '../types/automata';
import { transitionKey } from './automataEngine';

interface ThompsonNfa {
  start: number;
  accept: number;
  transitions: Map<number, Map<string, Set<number>>>;
  alphabet: Set<string>;
}

const EPSILON = 'ε';

function insertConcatOperators(regex: string): string {
  const output: string[] = [];
  const isLiteral = (ch: string) =>
    ch !== '(' && ch !== ')' && ch !== '|' && ch !== '*';

  for (let i = 0; i < regex.length; i++) {
    const c1 = regex[i];
    output.push(c1);
    if (i + 1 < regex.length) {
      const c2 = regex[i + 1];
      const leftCanConcat = isLiteral(c1) || c1 === ')' || c1 === '*';
      const rightCanConcat = isLiteral(c2) || c2 === '(';
      if (leftCanConcat && rightCanConcat) {
        output.push('.');
      }
    }
  }
  return output.join('');
}

function toPostfix(regex: string): string {
  const cleaned = regex.replace(/\s+/g, '');
  if (cleaned.length === 0) {
    throw new Error('Regular expression cannot be empty.');
  }

  const withConcat = insertConcatOperators(cleaned);
  const precedence: Record<string, number> = { '|': 1, '.': 2, '*': 3 };
  const stack: string[] = [];
  const output: string[] = [];

  for (const ch of withConcat) {
    if (ch === '(') {
      stack.push(ch);
    } else if (ch === ')') {
      while (stack.length > 0 && stack[stack.length - 1] !== '(') {
        output.push(stack.pop()!);
      }
      if (stack.length === 0) {
        throw new Error('Mismatched parentheses in regular expression.');
      }
      stack.pop();
    } else if (ch in precedence) {
      while (
        stack.length > 0 &&
        stack[stack.length - 1] !== '(' &&
        (precedence[stack[stack.length - 1]] ?? 0) >= precedence[ch]
      ) {
        output.push(stack.pop()!);
      }
      stack.push(ch);
    } else {
      output.push(ch);
    }
  }

  while (stack.length > 0) {
    const top = stack.pop()!;
    if (top === '(') {
      throw new Error('Mismatched parentheses in regular expression.');
    }
    output.push(top);
  }

  return output.join('');
}

function buildThompsonNfa(postfix: string): ThompsonNfa {
  let nextId = 0;
  const newState = () => nextId++;
  const transitions = new Map<number, Map<string, Set<number>>>();
  const alphabet = new Set<string>();

  const addEdge = (from: number, sym: string, to: number) => {
    if (!transitions.has(from)) transitions.set(from, new Map());
    const bySym = transitions.get(from)!;
    if (!bySym.has(sym)) bySym.set(sym, new Set());
    bySym.get(sym)!.add(to);
  };

  const stack: { start: number; accept: number }[] = [];

  for (const ch of postfix) {
    if (ch === '*') {
      const frag = stack.pop();
      if (!frag) throw new Error('Invalid "*" operator.');
      const start = newState();
      const accept = newState();
      addEdge(start, EPSILON, frag.start);
      addEdge(start, EPSILON, accept);
      addEdge(frag.accept, EPSILON, frag.start);
      addEdge(frag.accept, EPSILON, accept);
      stack.push({ start, accept });
    } else if (ch === '.') {
      const right = stack.pop();
      const left = stack.pop();
      if (!left || !right) throw new Error('Invalid concatenation.');
      addEdge(left.accept, EPSILON, right.start);
      stack.push({ start: left.start, accept: right.accept });
    } else if (ch === '|') {
      const right = stack.pop();
      const left = stack.pop();
      if (!left || !right) throw new Error('Invalid "|" union operator.');
      const start = newState();
      const accept = newState();
      addEdge(start, EPSILON, left.start);
      addEdge(start, EPSILON, right.start);
      addEdge(left.accept, EPSILON, accept);
      addEdge(right.accept, EPSILON, accept);
      stack.push({ start, accept });
    } else {
      const start = newState();
      const accept = newState();
      alphabet.add(ch);
      addEdge(start, ch, accept);
      stack.push({ start, accept });
    }
  }

  if (stack.length !== 1) {
    throw new Error('Invalid regular expression syntax.');
  }

  return {
    start: stack[0].start,
    accept: stack[0].accept,
    transitions,
    alphabet,
  };
}

function epsilonClosure(
  nfa: ThompsonNfa,
  states: Iterable<number>
): Set<number> {
  const closure = new Set<number>(states);
  const queue = Array.from(states);

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const epsTargets = nfa.transitions.get(curr)?.get(EPSILON);
    if (!epsTargets) continue;
    for (const t of epsTargets) {
      if (!closure.has(t)) {
        closure.add(t);
        queue.push(t);
      }
    }
  }
  return closure;
}

export function regexToNfaNoEpsilon(regex: string): Automaton {
  const postfix = toPostfix(regex);
  const thompson = buildThompsonNfa(postfix);
  const alphabet = Array.from(thompson.alphabet).sort();

  // Compute reachable states from start (keep states that are start or have incoming symbol transitions)
  const reachable = new Set<number>([thompson.start]);
  const queue = [thompson.start];
  const noEpsEdges = new Map<number, Map<string, Set<number>>>();

  while (queue.length > 0) {
    const s = queue.shift()!;
    const sClosure = epsilonClosure(thompson, [s]);
    if (!noEpsEdges.has(s)) noEpsEdges.set(s, new Map());

    for (const sym of alphabet) {
      const directTargets = new Set<number>();
      for (const c of sClosure) {
        const symTargets = thompson.transitions.get(c)?.get(sym);
        if (symTargets) {
          for (const t of symTargets) {
            for (const tc of epsilonClosure(thompson, [t])) {
              directTargets.add(tc);
            }
          }
        }
      }
      if (directTargets.size > 0) {
        noEpsEdges.get(s)!.set(sym, directTargets);
        for (const t of directTargets) {
          if (!reachable.has(t)) {
            reachable.add(t);
            queue.push(t);
          }
        }
      }
    }
  }

  const orderedIds = Array.from(reachable).sort((a, b) => a - b);
  const idMap = new Map<number, string>();
  orderedIds.forEach((rawId, idx) => {
    idMap.set(rawId, `q${idx}`);
  });

  const states: AutomatonState[] = orderedIds.map((rawId, idx) => ({
    id: idMap.get(rawId)!,
    label: idMap.get(rawId)!,
    x: 80 + (idx % 4) * 150,
    y: 90 + Math.floor(idx / 4) * 120,
  }));

  const transitions: TransitionMap = {};
  for (const rawFrom of orderedIds) {
    const fromId = idMap.get(rawFrom)!;
    const symMap = noEpsEdges.get(rawFrom);
    if (!symMap) continue;
    for (const [sym, rawTargets] of symMap.entries()) {
      const targetIds = Array.from(rawTargets)
        .map((t) => idMap.get(t)!)
        .sort();
      if (targetIds.length > 0) {
        transitions[transitionKey(fromId, sym)] = targetIds;
      }
    }
  }

  const acceptStates: string[] = [];
  for (const rawId of orderedIds) {
    const closure = epsilonClosure(thompson, [rawId]);
    if (closure.has(thompson.accept)) {
      acceptStates.push(idMap.get(rawId)!);
    }
  }

  return {
    mode: 'NFA',
    states,
    alphabet,
    transitions,
    startState: idMap.get(thompson.start)!,
    acceptStates,
  };
}
