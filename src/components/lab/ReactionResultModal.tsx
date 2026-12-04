import { BookmarkCheck, CheckCircle2, Download, FlaskConical, X } from 'lucide-react';
import { useState } from 'react';
import { EQUIPMENT_MAP } from '../../data/equipment';
import { SUBSTANCE_MAP } from '../../data/substances';
import { BenchItem, ReactionResult, SavedExperiment } from '../../types/lab';
import { downloadExperimentReport } from '../../utils/reportGenerator';

interface ReactionResultModalProps {
  reaction: ReactionResult;
  vessel: BenchItem;
  benchItems: BenchItem[];
  onClose: () => void;
  onSaveExperiment: (saved: SavedExperiment) => void;
}

export function ReactionResultModal({
  reaction,
  vessel,
  benchItems,
  onClose,
  onSaveExperiment,
}: ReactionResultModalProps) {
  const [savedDone, setSavedDone] = useState(false);

  const buildSavedRecord = (): SavedExperiment => {
    const reactants = vessel.contents.map((c) => {
      const sub = SUBSTANCE_MAP.get(c.substanceId);
      return {
        name: sub?.name || c.substanceId,
        formula: sub?.formula || '',
        amount: c.amount,
        unit: c.unit,
      };
    });
    const equipmentUsed = Array.from(
      new Set(
        benchItems.map((b) => EQUIPMENT_MAP.get(b.equipmentId)?.name || b.label),
      ),
    );
    return {
      id: `exp_${Date.now()}`,
      savedAt: new Date().toISOString(),
      title: reaction.title,
      experimentId: reaction.experimentId,
      reactants,
      products: reaction.products,
      equation: reaction.equation,
      temperatureC: Math.round(vessel.temperatureC),
      scientificExplanation: reaction.scientificExplanation,
      conclusion: reaction.conclusion,
      equipmentUsed,
    };
  };

  const handleSave = () => {
    const record = buildSavedRecord();
    onSaveExperiment(record);
    setSavedDone(true);
  };

  const handleDownload = () => {
    const record = buildSavedRecord();
    downloadExperimentReport(record);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-700 bg-[#111622] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <FlaskConical className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-100 sm:text-lg">Натиҷаи таҷриба</h2>
              <p className="text-xs text-slate-400">
                Таҳлили илмӣ · Ҳарорат: {Math.round(vessel.temperatureC)}°C
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100"
            aria-label="Пӯшидан"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-4 sm:p-6">
          <div>
            <div className="text-xs font-medium text-slate-400">Реаксияи иҷрошуда</div>
            <div className="mt-1 text-base font-semibold text-slate-100">{reaction.title}</div>
          </div>

          <div className="rounded-lg border border-cyan-500/25 bg-[#0B0E14] p-3.5 sm:p-4">
            <div className="text-xs font-medium text-cyan-400">Муодилаи химиявӣ</div>
            <div className="mt-1.5 overflow-x-auto no-scrollbar font-mono text-sm font-semibold text-slate-100 sm:text-lg">
              {reaction.equation}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-800 bg-[#0D111A] p-4">
              <div className="text-xs font-medium text-slate-400">Моддаҳои ибтидоӣ</div>
              <ul className="mt-2 space-y-1.5 text-sm text-slate-200">
                {reaction.reactantsSummary.map((r, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#0D111A] p-4">
              <div className="text-xs font-medium text-slate-400">Маҳсулоти ҳосилшуда</div>
              <ul className="mt-2 space-y-1.5 text-sm text-emerald-300">
                {reaction.products.map((p, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#0D111A] p-4">
            <div className="text-xs font-medium text-slate-400">Шарҳи илмии ҳодиса</div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
              {reaction.scientificExplanation}
            </p>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#0D111A] p-4">
            <div className="text-xs font-medium text-slate-400">Хулосаи таҷриба</div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
              {reaction.conclusion}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-800 px-6 py-4">
          <button
            onClick={handleDownload}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Download Report
          </button>
          <button
            onClick={handleSave}
            disabled={savedDone}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
              savedDone
                ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-cyan-600 text-white hover:bg-cyan-500'
            }`}
          >
            <BookmarkCheck className="h-4 w-4" />
            {savedDone ? 'Дар «Таҷрибаҳои ман» сабт шуд' : 'Save Experiment'}
          </button>
        </div>
      </div>
    </div>
  );
}
