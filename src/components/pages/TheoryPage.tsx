import { BookOpen, CheckCircle2, Play } from 'lucide-react';
import { useState } from 'react';
import { EXPERIMENTS_CATALOG } from '../../data/experiments';
import { THEORY_TOPICS } from '../../data/theory';
import { ExperimentDefinition } from '../../types/lab';

interface TheoryPageProps {
  onLaunchExperiment: (exp: ExperimentDefinition) => void;
}

export function TheoryPage({ onLaunchExperiment }: TheoryPageProps) {
  const [selectedId, setSelectedId] = useState(THEORY_TOPICS[0].id);
  const topic = THEORY_TOPICS.find((t) => t.id === selectedId) || THEORY_TOPICS[0];
  const relatedExp = topic.relatedExperimentId
    ? EXPERIMENTS_CATALOG.find((e) => e.id === topic.relatedExperimentId)
    : undefined;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="border-b border-slate-800 pb-6">
        <h1 className="font-display text-2xl font-bold text-slate-100 sm:text-3xl">
          Асосҳои назариявии химияи органикӣ
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Синфҳои асосии пайвастҳои органикӣ, гурӯҳҳои функсионалӣ ва муодилаҳои муҳими реаксияҳо.
        </p>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Topic Sidebar */}
        <div className="space-y-2 lg:col-span-4">
          {THEORY_TOPICS.map((t, idx) => (
            <button
              key={t.id}
              onClick={() => setSelectedId(t.id)}
              className={`w-full rounded-xl border p-4 text-left transition-colors ${
                t.id === selectedId
                  ? 'border-cyan-500/60 bg-[#141C2B]'
                  : 'border-slate-800 bg-[#101520] hover:border-slate-700'
              }`}
            >
              <div className="text-xs font-mono text-cyan-400">
                {String(idx + 1).padStart(2, '0')} · {t.classFormula}
              </div>
              <div className="mt-1 text-sm font-semibold text-slate-100">{t.title}</div>
            </button>
          ))}
        </div>

        {/* Topic Content */}
        <div className="rounded-xl border border-slate-800 bg-[#101520] p-6 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-5">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
                <BookOpen className="h-4 w-4" />
                <span>{topic.classFormula}</span>
              </div>
              <h2 className="mt-1.5 font-display text-2xl font-bold text-slate-50">
                {topic.title}
              </h2>
              <p className="mt-1 text-sm text-slate-400">{topic.subtitle}</p>
            </div>

            {relatedExp && (
              <button
                onClick={() => onLaunchExperiment(relatedExp)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-left text-xs font-semibold text-white hover:bg-cyan-500 sm:w-auto"
              >
                <Play className="h-3.5 w-3.5 shrink-0" />
                <span>Таҷриба дар 3D: {relatedExp.title}</span>
              </button>
            )}
          </div>

          <div className="mt-5 space-y-6">
            <p className="text-sm leading-relaxed text-slate-200">{topic.summary}</p>

            <div>
              <h3 className="text-sm font-semibold text-slate-100">Нуктаҳои асосӣ</h3>
              <ul className="mt-2.5 space-y-2">
                {topic.keyPoints.map((pt, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 rounded-lg border border-slate-800 bg-[#0B0E14] p-3 text-sm text-slate-300"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-100">Намояндагони муҳим</h3>
              <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                {topic.examples.map((ex) => (
                  <div
                    key={ex.name}
                    className="rounded-lg border border-slate-800 bg-[#0B0E14] p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-100">{ex.name}</span>
                      <span className="font-mono text-xs font-semibold text-cyan-400">
                        {ex.formula}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-400">{ex.note}</div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-100">Реаксияҳои калидӣ</h3>
              <div className="mt-2.5 space-y-2.5">
                {topic.keyReactions.map((rx) => (
                  <div
                    key={rx.title}
                    className="rounded-lg border border-cyan-500/20 bg-[#0B0E14] p-3.5"
                  >
                    <div className="text-xs text-slate-400">{rx.title}</div>
                    <div className="mt-1 font-mono text-sm font-semibold text-cyan-300">
                      {rx.equation}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
