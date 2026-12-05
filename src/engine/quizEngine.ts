import { runFullSimulation } from './automataEngine';
import { deriveLeftmost, parseGrammar } from './cfgEngine';
import { regexToNfaNoEpsilon } from './regexToNfaEngine';

export type QuizTopic = 'Regex' | 'CFG' | 'DFA / NFA';
export type QuizDifficulty = 'Easy' | 'Medium';

export interface QuizTestCase {
  input: string;
  expectedAccept: boolean;
}

export interface QuizProblem {
  id: string;
  title: string;
  topic: QuizTopic;
  lecture: string;
  difficulty: QuizDifficulty;
  prompt: string;
  sampleSolution: string;
  testCases: QuizTestCase[];
}

export interface GradedTestCase extends QuizTestCase {
  actualAccept: boolean;
  passed: boolean;
}

export interface GradingResult {
  passedCount: number;
  totalCount: number;
  scorePercent: number;
  cases: GradedTestCase[];
  error?: string;
}

export const QUIZ_PROBLEMS: QuizProblem[] = [
  {
    id: 'q1',
    title: 'Ends with "ab"',
    topic: 'Regex',
    lecture: 'Lectures 3–4 (Regex)',
    difficulty: 'Easy',
    prompt:
      'Write a Regular Expression over Σ = {a, b} that accepts all strings ending with "ab".',
    sampleSolution: '(a|b)*ab',
    testCases: [
      { input: 'ab', expectedAccept: true },
      { input: 'aab', expectedAccept: true },
      { input: 'bab', expectedAccept: true },
      { input: 'ba', expectedAccept: false },
      { input: 'a', expectedAccept: false },
      { input: '', expectedAccept: false },
    ],
  },
  {
    id: 'q2',
    title: 'Starts with "a"',
    topic: 'Regex',
    lecture: 'Lectures 3–4 (Regex)',
    difficulty: 'Easy',
    prompt:
      'Write a Regular Expression over Σ = {a, b} that accepts all strings starting with "a".',
    sampleSolution: 'a(a|b)*',
    testCases: [
      { input: 'a', expectedAccept: true },
      { input: 'ab', expectedAccept: true },
      { input: 'aaab', expectedAccept: true },
      { input: 'b', expectedAccept: false },
      { input: 'ba', expectedAccept: false },
      { input: '', expectedAccept: false },
    ],
  },
  {
    id: 'q3',
    title: 'Binary ends with "01"',
    topic: 'DFA / NFA',
    lecture: 'Lectures 1–2 (FA)',
    difficulty: 'Easy',
    prompt:
      'Write a Regular Expression (convertible to NFA/DFA) over Σ = {0, 1} that accepts all binary strings ending with "01".',
    sampleSolution: '(0|1)*01',
    testCases: [
      { input: '01', expectedAccept: true },
      { input: '101', expectedAccept: true },
      { input: '0001', expectedAccept: true },
      { input: '10', expectedAccept: false },
      { input: '111', expectedAccept: false },
      { input: '0', expectedAccept: false },
    ],
  },
  {
    id: 'q4',
    title: 'Language aⁿbⁿ',
    topic: 'CFG',
    lecture: 'Lectures 5–6 (CFG)',
    difficulty: 'Medium',
    prompt:
      'Write a Context-Free Grammar (CFG) that generates L = { aⁿbⁿ | n ≥ 0 }.',
    sampleSolution: 'S -> aSb | ε',
    testCases: [
      { input: '', expectedAccept: true },
      { input: 'ab', expectedAccept: true },
      { input: 'aabb', expectedAccept: true },
      { input: 'aab', expectedAccept: false },
      { input: 'abb', expectedAccept: false },
      { input: 'ba', expectedAccept: false },
    ],
  },
];

function buildDynamicRegexProblem(
  index: number,
  topic: 'Regex' | 'DFA / NFA',
  difficulty: QuizDifficulty
): QuizProblem {
  const useBinary = index % 2 === 1;
  const [c1, c2] = useBinary ? ['0', '1'] : ['a', 'b'];
  const sigma = `{${c1}, ${c2}}`;
  const patterns =
    difficulty === 'Easy'
      ? [
          {
            title: `Ends with "${c1}${c2}"`,
            desc: `accepts all strings over Σ = ${sigma} ending with "${c1}${c2}"`,
            sol: `(${c1}|${c2})*${c1}${c2}`,
          },
          {
            title: `Starts with "${c2}"`,
            desc: `accepts all strings over Σ = ${sigma} starting with "${c2}"`,
            sol: `${c2}(${c1}|${c2})*`,
          },
        ]
      : [
          {
            title: `Contains "${c1}${c2}${c1}"`,
            desc: `accepts all strings over Σ = ${sigma} containing "${c1}${c2}${c1}" as a substring`,
            sol: `(${c1}|${c2})*${c1}${c2}${c1}(${c1}|${c2})*`,
          },
          {
            title: `Starts with "${c1}" and ends with "${c2}"`,
            desc: `accepts all strings over Σ = ${sigma} starting with "${c1}" and ending with "${c2}"`,
            sol: `${c1}(${c1}|${c2})*${c2}`,
          },
        ];

  const chosen = patterns[index % patterns.length];
  const nfa = regexToNfaNoEpsilon(chosen.sol);
  const candidates = [
    '',
    c1,
    c2,
    `${c1}${c2}`,
    `${c2}${c1}`,
    `${c1}${c2}${c1}`,
    `${c2}${c1}${c2}`,
    `${c1}${c1}${c2}`,
    `${c2}${c2}${c1}`,
  ];

  const positives: QuizTestCase[] = [];
  const negatives: QuizTestCase[] = [];
  for (const s of candidates) {
    const accepted = runFullSimulation(nfa, s).status === 'accepted';
    if (accepted && positives.length < 3) {
      positives.push({ input: s, expectedAccept: true });
    } else if (!accepted && negatives.length < 3) {
      negatives.push({ input: s, expectedAccept: false });
    }
  }

  return {
    id: `gen-${Date.now()}-${index}`,
    title: chosen.title,
    topic,
    lecture: topic === 'DFA / NFA' ? 'Lectures 1–2 (FA)' : 'Lectures 3–4 (Regex)',
    difficulty,
    prompt: `Write a Regular Expression over Σ = ${sigma} that ${chosen.desc}.`,
    sampleSolution: chosen.sol,
    testCases: [...positives, ...negatives],
  };
}

function buildDynamicCfgProblem(
  index: number,
  difficulty: QuizDifficulty
): QuizProblem {
  const cfgBank: Omit<QuizProblem, 'id'>[] = [
    {
      title: 'Language aⁿbⁿ',
      topic: 'CFG',
      lecture: 'Lectures 5–6 (CFG)',
      difficulty: 'Easy',
      prompt: 'Write a CFG that generates L = { aⁿbⁿ | n ≥ 0 }.',
      sampleSolution: 'S -> aSb | ε',
      testCases: [
        { input: '', expectedAccept: true },
        { input: 'ab', expectedAccept: true },
        { input: 'aabb', expectedAccept: true },
        { input: 'aab', expectedAccept: false },
        { input: 'ba', expectedAccept: false },
      ],
    },
    {
      title: 'Even-length Palindromes',
      topic: 'CFG',
      lecture: 'Lectures 5–6 (CFG)',
      difficulty: 'Medium',
      prompt: 'Write a CFG over Σ = {a, b} for even-length palindromes (w = wᴿ).',
      sampleSolution: 'S -> aSa | bSb | ε',
      testCases: [
        { input: '', expectedAccept: true },
        { input: 'aa', expectedAccept: true },
        { input: 'abba', expectedAccept: true },
        { input: 'ab', expectedAccept: false },
        { input: 'aba', expectedAccept: false },
      ],
    },
    {
      title: 'Balanced Parentheses',
      topic: 'CFG',
      lecture: 'Lectures 5–6 (CFG)',
      difficulty: 'Medium',
      prompt: 'Write a CFG for balanced parentheses over Σ = {(, )}.',
      sampleSolution: 'S -> (S) | SS | ε',
      testCases: [
        { input: '', expectedAccept: true },
        { input: '()', expectedAccept: true },
        { input: '(())', expectedAccept: true },
        { input: '(()', expectedAccept: false },
        { input: ')(', expectedAccept: false },
      ],
    },
  ];

  const chosen =
    difficulty === 'Easy'
      ? cfgBank[0]
      : cfgBank[1 + (index % (cfgBank.length - 1))];

  return {
    ...chosen,
    id: `gen-cfg-${Date.now()}-${index}`,
  };
}

export function generateLecturerQuiz(
  topicFilter: 'All' | QuizTopic,
  difficultyFilter: 'All' | QuizDifficulty,
  count: number
): QuizProblem[] {
  const topics: QuizTopic[] =
    topicFilter === 'All' ? ['Regex', 'DFA / NFA', 'CFG'] : [topicFilter];
  const problems: QuizProblem[] = [];

  for (let i = 0; i < count; i++) {
    const topic = topics[i % topics.length];
    const diff: QuizDifficulty =
      difficultyFilter === 'All'
        ? i % 2 === 0
          ? 'Easy'
          : 'Medium'
        : difficultyFilter;

    if (topic === 'CFG') {
      problems.push(buildDynamicCfgProblem(i, diff));
    } else {
      problems.push(buildDynamicRegexProblem(i, topic, diff));
    }
  }
  return problems;
}

export function gradeSubmission(
  problem: QuizProblem,
  submission: string
): GradingResult {
  if (problem.topic === 'CFG') {
    try {
      const grammar = parseGrammar(submission);
      const cases: GradedTestCase[] = problem.testCases.map((tc) => {
        const derived = deriveLeftmost(grammar, tc.input, 300);
        const actualAccept = derived !== null;
        return {
          ...tc,
          actualAccept,
          passed: actualAccept === tc.expectedAccept,
        };
      });
      const passedCount = cases.filter((c) => c.passed).length;
      const totalCount = cases.length;
      const scorePercent =
        totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 0;
      return { passedCount, totalCount, scorePercent, cases };
    } catch (err) {
      return {
        passedCount: 0,
        totalCount: problem.testCases.length,
        scorePercent: 0,
        cases: [],
        error: err instanceof Error ? err.message : 'Invalid CFG grammar.',
      };
    }
  }

  try {
    const nfa = regexToNfaNoEpsilon(submission);
    const cases: GradedTestCase[] = problem.testCases.map((tc) => {
      const sim = runFullSimulation(nfa, tc.input);
      const actualAccept = sim.status === 'accepted';
      return {
        ...tc,
        actualAccept,
        passed: actualAccept === tc.expectedAccept,
      };
    });
    const passedCount = cases.filter((c) => c.passed).length;
    const totalCount = cases.length;
    const scorePercent =
      totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 0;

    return { passedCount, totalCount, scorePercent, cases };
  } catch (err) {
    return {
      passedCount: 0,
      totalCount: problem.testCases.length,
      scorePercent: 0,
      cases: [],
      error: err instanceof Error ? err.message : 'Invalid regular expression.',
    };
  }
}
