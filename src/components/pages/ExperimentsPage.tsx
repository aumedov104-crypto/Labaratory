import { CheckCircle2, Clock, FlaskConical, Play } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EQUIPMENT_MAP } from '../../data/equipment';
import { EXPERIMENTS_CATALOG } from '../../data/experiments';
import { SUBSTANCE_MAP } from '../../data/substances';
import { ExperimentDefinition } from '../../types/lab';

interface ExperimentsPageProps {
  onLaunchExperiment: (exp: ExperimentDefinition) => void;
}

export function ExperimentsPage({ onLaunchExperiment }: ExperimentsPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('Ҳама');
  const [selectedExp, setSelectedExp] = useState<ExperimentDefinition>(EXPERIMENTS_CATALOG[0]);

  const categories = [
    'Ҳама',
    'Сӯхтан ва оксидшавӣ',
    'Реаксияҳои синтез',
    'Реаксияҳои сифатӣ',
    'Ҷудокунӣ ва тозакунӣ',
    'Карбогидридҳо ва ароматҳо',
  ];

  const filtered = useMemo(() => {
    if (selectedCategory === 'Ҳама') return EXPERIMENTS_CATALOG;
    return EXPERIMENTS_CATALOG.filter((e) => e.category === selectedCategory);
  }, [selectedCategory]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-100 sm:text-3xl">
            Таҷрибаҳои омодаи химияи органикӣ
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Таҷрибаро интихоб кунед, протоколи онро омӯзед ва дар лабораторияи 3D иҷро намоед.
          </p>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="mt-5 flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-[#101520] p-1.5">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              selectedCategory === cat
                ? 'bg-cyan-600 text-white'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Experiment List */}
        <div className="space-y-2.5 lg:col-span-5">
          {filtered.map((exp) => {
            const active = selectedExp.id === exp.id;
            return (
              <button
                key={exp.id}
                onClick={() => setSelectedExp(exp)}
                className={`w-full rounded-xl border p-4 text-left transition-colors ${
                  active
                    ? 'border-cyan-500/60 bg-[#141C2B]'
                    : 'border-slate-800 bg-[#101520] hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>
                    Таҷриба №{exp.number} · {exp.category}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Clock className="h-3 w-3" /> {exp.durationMinutes} дақ
                  </span>
                </div>
                <div className="mt-1.5 text-sm font-semibold text-slate-100">{exp.title}</div>
                <div className="mt-1.5 overflow-x-auto no-scrollbar font-mono text-[11px] text-cyan-300">
                  {exp.equation}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Experiment Full Protocol */}
        <div className="rounded-xl border border-slate-800 bg-[#101520] p-4 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4 sm:gap-4 sm:pb-5">
            <div>
              <div className="text-xs text-cyan-400">
                Таҷриба №{selectedExp.number} · {selectedExp.category} · {selectedExp.difficulty}
              </div>
              <h2 className="mt-1 font-display text-lg font-bold text-slate-50 sm:text-xl">
                {selectedExp.title}
              </h2>
            </div>
            <button
              onClick={() => onLaunchExperiment(selectedExp)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-cyan-500 sm:w-auto whitespace-nowrap"
            >
              <Play className="h-4 w-4" />
              Дар лабораторияи 3D иҷро кардан
            </button>
          </div>

          <div className="mt-5 space-y-5">
            <div>
              <div className="text-xs font-medium text-slate-400">Мақсади таҷриба</div>
              <p className="mt-1 text-sm leading-relaxed text-slate-200">{selectedExp.objective}</p>
            </div>

            <div className="rounded-lg border border-cyan-500/25 bg-[#0B0E14] p-3.5 sm:p-4">
              <div className="text-xs font-medium text-cyan-400">Муодилаи реаксияи химиявӣ</div>
              <div className="mt-1.5 overflow-x-auto no-scrollbar font-mono text-sm font-semibold text-slate-100 sm:text-base">
                {selectedExp.equation}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-800 bg-[#0B0E14] p-4">
                <div className="text-xs font-medium text-slate-400">Таҷҳизоти зарурӣ</div>
                <ul className="mt-2 space-y-1.5 text-sm text-slate-200">
                  {selectedExp.requiredEquipment.map((eqId) => (
                    <li key={eqId} className="flex items-center gap-2">
                      <FlaskConical className="h-3.5 w-3.5 text-cyan-400" />
                      <span>{EQUIPMENT_MAP.get(eqId)?.name || eqId}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#0B0E14] p-4">
                <div className="text-xs font-medium text-slate-400">Моддаҳои зарурӣ</div>
                <ul className="mt-2 space-y-1.5 text-sm text-slate-200">
                  {selectedExp.requiredSubstances.map((rs) => {
                    const s = SUBSTANCE_MAP.get(rs.substanceId);
                    return (
                      <li key={rs.substanceId} className="flex items-center justify-between">
                        <span>
                          {s?.name || rs.substanceId}{' '}
                          <span className="font-mono text-xs text-slate-400">({s?.formula})</span>
                        </span>
                        <span className="font-mono text-xs text-emerald-300 tabular-nums">
                          {rs.amount} {rs.unit}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-400">Тартиби иҷрои таҷриба</div>
              <ol className="mt-2 space-y-2">
                {selectedExp.steps.map((st) => (
                  <li
                    key={st.id}
                    className="rounded-lg border border-slate-800 bg-[#0B0E14] px-3.5 py-2.5 text-sm text-slate-200"
                  >
                    <span className="mr-2 font-mono font-semibold text-cyan-400">{st.id}.</span>
                    <span>{st.instruction}</span>
                    <div className="mt-0.5 text-xs text-slate-500">{st.hint}</div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-800 bg-[#0B0E14] p-4">
                <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  Натиҷаи таҷриба
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  {selectedExp.expectedResult}
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0B0E14] p-4">
                <div className="text-xs font-medium text-amber-400">Хулосаи илмӣ</div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  {selectedExp.scientificConclusion}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
