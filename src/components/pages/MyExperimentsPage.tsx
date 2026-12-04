import { Bookmark, Download, FlaskConical, Play, Trash2 } from 'lucide-react';
import { EXPERIMENTS_CATALOG } from '../../data/experiments';
import { ExperimentDefinition, NavSection, SavedExperiment } from '../../types/lab';
import { downloadExperimentReport } from '../../utils/reportGenerator';

interface MyExperimentsPageProps {
  savedExperiments: SavedExperiment[];
  onDeleteExperiment: (id: string) => void;
  onNavigate: (section: NavSection) => void;
  onLaunchExperiment: (exp: ExperimentDefinition) => void;
}

export function MyExperimentsPage({
  savedExperiments,
  onDeleteExperiment,
  onNavigate,
  onLaunchExperiment,
}: MyExperimentsPageProps) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-100 sm:text-3xl">
            Таҷрибаҳои ман
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Таҷрибаҳои сабтшуда ва натиҷаҳои лаборатории шумо барои такрор ва зеркашии ҳисобот.
          </p>
        </div>
        <button
          onClick={() => onNavigate('lab')}
          className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
        >
          <FlaskConical className="h-4 w-4" />
          Таҷрибаи нав дар 3D
        </button>
      </div>

      {savedExperiments.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-slate-800 bg-[#101520] p-10 text-center">
          <Bookmark className="mx-auto h-10 w-10 text-slate-500" />
          <h2 className="mt-3 text-lg font-semibold text-slate-200">
            Ҳанӯз ягон таҷриба сабт нашудааст
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-400">
            Дар «Лабораторияи виртуалӣ» реаксия гузаронед ва пас аз анҷом тугмаи «Save
            Experiment»-ро пахш кунед.
          </p>
          <button
            onClick={() => onNavigate('experiments')}
            className="mt-5 inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            Интихоби таҷрибаи омода
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {savedExperiments.map((item) => {
            const matchedPreset = item.experimentId
              ? EXPERIMENTS_CATALOG.find((e) => e.id === item.experimentId)
              : undefined;
            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-800 bg-[#101520] p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-400">
                      {new Date(item.savedAt).toLocaleString('tg-TJ')} · Ҳарорат:{' '}
                      <span className="font-mono text-amber-300 tabular-nums">
                        {item.temperatureC}°C
                      </span>
                    </div>
                    <h3 className="mt-1 text-lg font-semibold text-slate-100">{item.title}</h3>
                    <div className="mt-2 inline-block rounded-md border border-slate-800 bg-[#0B0E14] px-3 py-1.5 font-mono text-xs text-cyan-300">
                      {item.equation}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {matchedPreset && (
                      <button
                        onClick={() => onLaunchExperiment(matchedPreset)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                      >
                        <Play className="h-3.5 w-3.5 text-cyan-400" />
                        Такрор дар 3D
                      </button>
                    )}
                    <button
                      onClick={() => downloadExperimentReport(item)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600/20 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-600 hover:text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download Report
                    </button>
                    <button
                      onClick={() => onDeleteExperiment(item.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-600 hover:text-white"
                      title="Нест кардан"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 border-t border-slate-800 pt-4 text-xs sm:grid-cols-2">
                  <div>
                    <div className="font-medium text-slate-400">Моддаҳои ибтидоӣ</div>
                    <div className="mt-1 text-slate-200">
                      {item.reactants
                        .map((r) => `${r.name} (${r.formula}: ${r.amount} ${r.unit})`)
                        .join(' · ')}
                    </div>
                  </div>
                  <div>
                    <div className="font-medium text-slate-400">Маҳсулот ва хулоса</div>
                    <div className="mt-1 text-slate-300">{item.conclusion}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
