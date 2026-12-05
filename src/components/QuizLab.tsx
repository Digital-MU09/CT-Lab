import { useState } from 'react';
import {
  QUIZ_PROBLEMS,
  generateLecturerQuiz,
  gradeSubmission,
  type GradingResult,
  type QuizDifficulty,
  type QuizProblem,
  type QuizTopic,
} from '../engine/quizEngine';
import { saveFileAs } from '../utils/fileSystem';
import { TRANSLATIONS, type Language } from '../i18n/translations';

interface QuizLabProps {
  lang?: Language;
  onStatusChange?: (msg: string) => void;
}

export function QuizLab({ lang = 'en', onStatusChange }: QuizLabProps) {
  const t = TRANSLATIONS[lang].quiz;
  const [problems, setProblems] = useState<QuizProblem[]>(QUIZ_PROBLEMS);
  const [selectedId, setSelectedId] = useState(QUIZ_PROBLEMS[0].id);
  const [submission, setSubmission] = useState('(a|b)*ab');
  const [result, setResult] = useState<GradingResult | null>(null);
  const [showSolution, setShowSolution] = useState(false);

  // Lecturer Generator controls
  const [genTopic, setGenTopic] = useState<'All' | QuizTopic>('All');
  const [genDifficulty, setGenDifficulty] = useState<'All' | QuizDifficulty>('All');
  const [genCount, setGenCount] = useState(3);

  const problem =
    problems.find((p) => p.id === selectedId) ?? problems[0];

  const handleSelectProblem = (id: string) => {
    setSelectedId(id);
    setSubmission('');
    setResult(null);
    setShowSolution(false);
    const p = problems.find((item) => item.id === id);
    if (p) onStatusChange?.(`Selected problem: ${p.title}`);
  };

  const handleGenerateQuiz = () => {
    const generated = generateLecturerQuiz(genTopic, genDifficulty, genCount);
    setProblems(generated);
    setSelectedId(generated[0].id);
    setSubmission('');
    setResult(null);
    setShowSolution(false);
    onStatusChange?.(
      `Generated ${generated.length} quiz questions (${genTopic}, ${genDifficulty})`
    );
  };

  const handleResetBank = () => {
    setProblems(QUIZ_PROBLEMS);
    setSelectedId(QUIZ_PROBLEMS[0].id);
    setSubmission('');
    setResult(null);
    setShowSolution(false);
    onStatusChange?.('Restored default problem bank');
  };

  const handleExportQuiz = async () => {
    const payload = JSON.stringify(
      {
        title: 'CT Lab Lecturer Quiz',
        topic: genTopic,
        difficulty: genDifficulty,
        problems,
      },
      null,
      2
    );
    const saved = await saveFileAs(payload, 'ct-lab-quiz.json');
    if (saved) {
      onStatusChange?.(`Exported quiz to "${saved.name}"`);
    }
  };

  const handleGrade = () => {
    const graded = gradeSubmission(problem, submission);
    setResult(graded);
    if (graded.error) {
      onStatusChange?.(`Grading error: ${graded.error}`);
    } else {
      onStatusChange?.(
        `Graded "${problem.title}": ${graded.passedCount}/${graded.totalCount} (${graded.scorePercent}%)`
      );
    }
  };

  const handleLoadSample = () => {
    setSubmission(problem.sampleSolution);
    setResult(null);
  };

  return (
    <div className="flex flex-1 min-h-0">
      {/* Left Panel: Lecturer Quiz Generator + Problem Bank */}
      <aside className="w-[340px] flex flex-col border-r border-[#c8c8c8] bg-[#f7f7f7] min-h-0">
        {/* Lecturer Quiz Generator */}
        <div className="p-2 bg-[#efefef] border-b border-[#d0d0d0] flex flex-col gap-1.5">
          <div className="font-semibold text-[11px] uppercase tracking-wide text-[#444444]">
            {t.generator}
          </div>
          <div className="grid grid-cols-3 gap-1 text-[11px]">
            <select
              value={genTopic}
              onChange={(e) => setGenTopic(e.target.value as 'All' | QuizTopic)}
              className="win-input"
              title="Topic"
            >
              <option value="All">{t.allTopics}</option>
              <option value="DFA / NFA">DFA / NFA</option>
              <option value="Regex">Regex</option>
              <option value="CFG">CFG</option>
            </select>
            <select
              value={genDifficulty}
              onChange={(e) =>
                setGenDifficulty(e.target.value as 'All' | QuizDifficulty)
              }
              className="win-input"
              title="Difficulty"
            >
              <option value="All">{t.allLevels}</option>
              <option value="Easy">{t.easy}</option>
              <option value="Medium">{t.medium}</option>
            </select>
            <select
              value={genCount}
              onChange={(e) => setGenCount(Number(e.target.value))}
              className="win-input"
              title="Question Count"
            >
              <option value={3}>3</option>
              <option value={5}>5</option>
            </select>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={handleGenerateQuiz} className="win-btn flex-1 justify-center">
              {t.generate}
            </button>
            <button onClick={handleExportQuiz} className="win-btn" title="Save Quiz to File">
              {t.export}
            </button>
            <button onClick={handleResetBank} className="win-btn" title="Default Bank">
              {t.defaultBtn}
            </button>
          </div>
        </div>

        {/* Problem Bank */}
        <div className="px-2 py-1 bg-[#efefef] border-b border-[#d0d0d0] font-semibold text-[11px] uppercase tracking-wide text-[#444444]">
          {t.bank} ({problems.length})
        </div>
        <div className="flex-1 overflow-auto p-1.5 flex flex-col gap-1">
          {problems.map((p, idx) => {
            const isSelected = p.id === problem.id;
            return (
              <button
                key={p.id}
                onClick={() => handleSelectProblem(p.id)}
                className={`text-left px-2 py-1.5 border ${
                  isSelected
                    ? 'bg-[#cce8ff] border-[#0078d7] text-[#1e1e1e]'
                    : 'bg-[#ffffff] border-[#d0d0d0] hover:bg-[#e5f1fb]'
                }`}
              >
                <div className="font-semibold text-[12px]">
                  Q{idx + 1}. {p.title}
                </div>
                <div className="text-[11px] text-[#555555]">
                  {p.topic} · {p.lecture} · {p.difficulty}
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Panel: Submission, Solution & Auto-Grader */}
      <section className="flex-1 flex flex-col min-w-0 bg-[#ffffff] p-3 gap-3 overflow-auto">
        <div className="border border-[#c8c8c8] bg-[#f7f7f7] p-2.5">
          <div className="flex items-center justify-between mb-1">
            <span className="font-semibold text-[13px] text-[#1e1e1e]">
              {problem.title}
            </span>
            <span className="text-[11px] text-[#555555] font-mono">
              {problem.topic} | {problem.lecture} | {problem.difficulty}
            </span>
          </div>
          <div className="text-[12px] text-[#333333]">{problem.prompt}</div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label className="font-semibold text-[12px] text-[#333333]">
              {problem.topic === 'CFG' ? t.yourCfg : t.yourRegex}
            </label>
            <div className="flex items-center gap-1.5">
              <button onClick={handleGrade} className="win-btn">
                {t.grade}
              </button>
              <button
                onClick={() => setShowSolution((s) => !s)}
                className="win-btn"
              >
                {showSolution ? t.hideSol : t.showSol}
              </button>
              <button onClick={handleLoadSample} className="win-btn">
                {t.useSol}
              </button>
            </div>
          </div>

          {problem.topic === 'CFG' ? (
            <textarea
              dir="ltr"
              value={submission}
              onChange={(e) => setSubmission(e.target.value)}
              rows={3}
              className="w-full p-1.5 font-mono text-[12px] bg-[#ffffff] border border-[#abadb3] outline-none focus:border-[#0078d7] resize-none"
              placeholder="e.g. S -> aSb | ε"
            />
          ) : (
            <input
              type="text"
              dir="ltr"
              value={submission}
              onChange={(e) => setSubmission(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleGrade();
              }}
              className="win-input w-full font-mono"
              placeholder="Enter your regular expression..."
            />
          )}
        </div>

        {showSolution && (
          <div className="border border-[#0078d7] bg-[#e5f1fb] px-2.5 py-1.5 text-[12px]">
            <span className="font-semibold text-[#1e1e1e] me-2">
              {t.modelSol}
            </span>
            <code dir="ltr" className="font-mono text-[#004578]">
              {problem.sampleSolution}
            </code>
          </div>
        )}

        {result?.error && (
          <div className="border border-[#a94442] bg-[#f2dede] text-[#a94442] px-2.5 py-1.5 text-[12px]">
            {result.error}
          </div>
        )}

        {result && !result.error && (
          <div className="flex flex-col gap-2">
            <div className="border border-[#c8c8c8] bg-[#efefef] px-2.5 py-1.5 flex items-center justify-between">
              <span className="font-semibold text-[12px]">
                {t.result} {result.passedCount} / {result.totalCount}{' '}
                {t.passed}
              </span>
              <span
                className={`font-bold font-mono text-[12px] ${
                  result.scorePercent === 100
                    ? 'text-[#2e6b2e]'
                    : 'text-[#a94442]'
                }`}
              >
                {t.score} {result.scorePercent}%
              </span>
            </div>

            <div className="border border-[#c8c8c8] bg-[#ffffff]">
              <table dir="ltr" className="w-full border-collapse text-left font-mono text-[12px]">
                <thead>
                  <tr className="bg-[#efefef] border-b border-[#c8c8c8]">
                    <th className="px-2 py-1 border-r border-[#d8d8d8]">
                      {t.inputCol}
                    </th>
                    <th className="px-2 py-1 border-r border-[#d8d8d8]">
                      {t.expectedCol}
                    </th>
                    <th className="px-2 py-1 border-r border-[#d8d8d8]">
                      {t.actualCol}
                    </th>
                    <th className="px-2 py-1">{t.statusCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.cases.map((c, idx) => (
                    <tr
                      key={idx}
                      className={`border-b border-[#e5e5e5] ${
                        c.passed ? '' : 'bg-[#f2dede]'
                      }`}
                    >
                      <td className="px-2 py-1 border-r border-[#e5e5e5]">
                        {c.input === '' ? 'ε (empty)' : `"${c.input}"`}
                      </td>
                      <td className="px-2 py-1 border-r border-[#e5e5e5]">
                        {c.expectedAccept ? 'ACCEPT' : 'REJECT'}
                      </td>
                      <td className="px-2 py-1 border-r border-[#e5e5e5]">
                        {c.actualAccept ? 'ACCEPT' : 'REJECT'}
                      </td>
                      <td
                        className={`px-2 py-1 font-bold ${
                          c.passed ? 'text-[#2e6b2e]' : 'text-[#a94442]'
                        }`}
                      >
                        {c.passed ? 'PASS' : 'FAIL'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
