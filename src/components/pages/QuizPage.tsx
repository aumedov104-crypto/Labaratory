import { CheckCircle2, RotateCcw, Trophy, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { QUIZ_QUESTIONS } from '../../data/quiz';

export function QuizPage() {
  const topics = useMemo(
    () => ['Ҳама', ...Array.from(new Set(QUIZ_QUESTIONS.map((q) => q.topic)))],
    [],
  );
  const [topicFilter, setTopicFilter] = useState('Ҳама');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [showSummary, setShowSummary] = useState(false);

  const questions = useMemo(() => {
    if (topicFilter === 'Ҳама') return QUIZ_QUESTIONS;
    return QUIZ_QUESTIONS.filter((q) => q.topic === topicFilter);
  }, [topicFilter]);

  const currentQuestion = questions[currentIdx] || questions[0];
  const selectedOption = currentQuestion ? answers[currentQuestion.id] : undefined;
  const isAnswered = selectedOption !== undefined;

  const score = useMemo(() => {
    return questions.reduce((acc, q) => {
      return acc + (answers[q.id] === q.correctIndex ? 1 : 0);
    }, 0);
  }, [questions, answers]);

  const handleSelectTopic = (t: string) => {
    setTopicFilter(t);
    setCurrentIdx(0);
    setShowSummary(false);
  };

  const handleChooseOption = (optIdx: number) => {
    if (isAnswered || !currentQuestion) return;
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: optIdx }));
  };

  const handleReset = () => {
    setAnswers({});
    setCurrentIdx(0);
    setShowSummary(false);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-100 sm:text-3xl">
            Санҷиши дониш (Quiz)
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Ба саволҳо оид ба химияи органикӣ ҷавоб диҳед ва шарҳи илмии ҳар ҷавобро бинед.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="font-mono text-sm text-slate-300 tabular-nums">
            Натиҷа: <strong className="text-emerald-400">{score}</strong> / {questions.length}
          </div>
          <button
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Аз нав
          </button>
        </div>
      </div>

      {/* Topic Filter */}
      <div className="mt-5 flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-[#101520] p-1.5">
        {topics.map((t) => (
          <button
            key={t}
            onClick={() => handleSelectTopic(t)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              topicFilter === t
                ? 'bg-cyan-600 text-white'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {showSummary ? (
        <div className="mt-8 rounded-2xl border border-slate-800 bg-[#101520] p-8 text-center">
          <Trophy className="mx-auto h-12 w-12 text-amber-400" />
          <h2 className="mt-3 font-display text-2xl font-bold text-slate-100">
            Санҷиш ба анҷом расид!
          </h2>
          <p className="mt-2 font-mono text-lg text-cyan-400 tabular-nums">
            Холи шумо: {score} аз {questions.length} (
            {Math.round((score / Math.max(1, questions.length)) * 100)}%)
          </p>
          <p className="mt-2 text-sm text-slate-400">
            {score >= questions.length * 0.8
              ? 'Олиҷаноб! Шумо мавзӯъҳои химияи органикиро хеле хуб аз худ кардаед.'
              : 'Боз як бор таҷрибаҳои 3D ва қисми Назарияро мутолиа намоед.'}
          </p>
          <button
            onClick={handleReset}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-cyan-500"
          >
            <RotateCcw className="h-4 w-4" />
            Санҷишро аз нав оғоз кардан
          </button>
        </div>
      ) : currentQuestion ? (
        <div className="mt-6 rounded-2xl border border-slate-800 bg-[#101520] p-6 sm:p-8">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Мавзӯъ: {currentQuestion.topic}</span>
            <span className="font-mono tabular-nums">
              Саволи {currentIdx + 1} аз {questions.length}
            </span>
          </div>

          <h2 className="mt-3 text-lg font-semibold leading-snug text-slate-100 sm:text-xl">
            {currentQuestion.question}
          </h2>

          <div className="mt-5 space-y-2.5">
            {currentQuestion.options.map((opt, idx) => {
              const isSelected = selectedOption === idx;
              const isCorrect = currentQuestion.correctIndex === idx;
              let btnStyle =
                'border-slate-800 bg-[#0B0E14] text-slate-200 hover:border-cyan-500/50';
              if (isAnswered) {
                if (isCorrect) {
                  btnStyle = 'border-emerald-500 bg-emerald-500/15 text-emerald-200';
                } else if (isSelected && !isCorrect) {
                  btnStyle = 'border-rose-500 bg-rose-500/15 text-rose-200';
                } else {
                  btnStyle = 'border-slate-800/70 bg-[#0B0E14] text-slate-500';
                }
              }

              return (
                <button
                  key={idx}
                  onClick={() => handleChooseOption(idx)}
                  disabled={isAnswered}
                  className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition-colors ${btnStyle}`}
                >
                  <span>
                    <span className="mr-2.5 font-mono text-xs text-slate-400">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    {opt}
                  </span>
                  {isAnswered && isCorrect && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  )}
                  {isAnswered && isSelected && !isCorrect && (
                    <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Instant Feedback & Explanation */}
          {isAnswered && (
            <div
              className={`mt-5 rounded-xl border p-4 ${
                selectedOption === currentQuestion.correctIndex
                  ? 'border-emerald-500/30 bg-emerald-500/10'
                  : 'border-rose-500/30 bg-rose-500/10'
              }`}
            >
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-100">
                {selectedOption === currentQuestion.correctIndex
                  ? 'Ҷавоби дуруст!'
                  : 'Ҷавоби нодуруст'}
              </div>
              <p className="mt-1 text-sm text-slate-200">{currentQuestion.explanation}</p>
            </div>
          )}

          <div className="mt-6 flex items-center justify-between border-t border-slate-800 pt-4">
            <button
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              disabled={currentIdx === 0}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-40"
            >
              Қаблӣ
            </button>

            {currentIdx < questions.length - 1 ? (
              <button
                onClick={() => setCurrentIdx((i) => i + 1)}
                className="rounded-lg bg-cyan-600 px-5 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
              >
                Саволи навбатӣ
              </button>
            ) : (
              <button
                onClick={() => setShowSummary(true)}
                className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Анҷоми санҷиш
              </button>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
