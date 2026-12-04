import { AlertTriangle, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { SUBSTANCE_GROUPS, SUBSTANCES_CATALOG } from '../../data/substances';
import { ChemicalSubstance } from '../../types/lab';

interface SubstancesPageProps {
  onAddSubstanceToLab: (sub: ChemicalSubstance) => void;
}

export function SubstancesPage({ onAddSubstanceToLab }: SubstancesPageProps) {
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<string>('Ҳама');
  const [selected, setSelected] = useState<ChemicalSubstance>(SUBSTANCES_CATALOG[1]); // Ethanol default

  const filtered = useMemo(() => {
    return SUBSTANCES_CATALOG.filter((s) => {
      const matchGroup = groupFilter === 'Ҳама' || s.group === groupFilter;
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.formula.toLowerCase().includes(q) ||
        s.classLabel.toLowerCase().includes(q);
      return matchGroup && matchSearch;
    });
  }, [groupFilter, search]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-100 sm:text-3xl">
            Каталоги моддаҳои химиявӣ
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Спиртҳо, кислотаҳои органикӣ, карбогидридҳо, алдегидҳо, кетонҳо ва реактивҳои ташхисӣ.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ҷустуҷӯ (ном ё формула)..."
            className="w-full rounded-lg border border-slate-800 bg-[#101520] py-2 pl-9 pr-3 text-sm text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Group Tabs */}
      <div className="mt-5 flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-[#101520] p-1.5">
        <button
          onClick={() => setGroupFilter('Ҳама')}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
            groupFilter === 'Ҳама'
              ? 'bg-cyan-600 text-white'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          Ҳама ({SUBSTANCES_CATALOG.length})
        </button>
        {SUBSTANCE_GROUPS.map((g) => (
          <button
            key={g}
            onClick={() => setGroupFilter(g)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              groupFilter === g
                ? 'bg-cyan-600 text-white'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Substances Grid */}
        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
          {filtered.map((sub) => {
            const isSelected = selected.id === sub.id;
            return (
              <button
                key={sub.id}
                onClick={() => setSelected(sub)}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  isSelected
                    ? 'border-cyan-500/60 bg-[#141C2B]'
                    : 'border-slate-800 bg-[#101520] hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/30"
                      style={{ backgroundColor: sub.colorHex }}
                    />
                    <span className="text-sm font-semibold text-slate-100">{sub.name}</span>
                  </div>
                  <span className="font-mono text-xs font-semibold text-cyan-400">
                    {sub.formula}
                  </span>
                </div>
                <div className="mt-2 text-xs text-slate-400">
                  {sub.group} · <span className="font-mono tabular-nums">{sub.molarMass} г/мол</span> ·{' '}
                  {sub.state}
                </div>
              </button>
            );
          })}
        </div>

        {/* Substance Details Card */}
        <div className="h-fit rounded-xl border border-slate-800 bg-[#101520] p-6 lg:sticky lg:top-20 lg:col-span-5">
          <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <div className="text-xs text-cyan-400">
                {selected.group} · {selected.classLabel}
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold text-slate-50">
                {selected.name}
              </h2>
              <div className="mt-1 font-mono text-base font-semibold text-emerald-400">
                {selected.formula}
              </div>
            </div>
            <button
              onClick={() => onAddSubstanceToLab(selected)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Ба лаборатория илова
            </button>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-[#0B0E14] p-3.5 text-xs">
            <div>
              <div className="text-slate-400">Массаи молярӣ</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-slate-100 tabular-nums">
                {selected.molarMass} г/мол
              </div>
            </div>
            <div>
              <div className="text-slate-400">Ҳолати агрегатӣ</div>
              <div className="mt-0.5 text-sm font-semibold text-slate-100">{selected.state}</div>
            </div>
            <div>
              <div className="text-slate-400">Ҳарорати ҷӯшиш</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-slate-100 tabular-nums">
                {selected.boilingPointC !== null ? `${selected.boilingPointC}°C` : '—'}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Зичӣ</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-slate-100 tabular-nums">
                {selected.densityGPerMl} г/мл
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <div className="text-xs font-medium text-slate-400">Хусусиятҳои физикӣ</div>
              <p className="mt-1 text-sm leading-relaxed text-slate-200">
                {selected.physicalProperties}
              </p>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-400">Хусусиятҳои химиявӣ</div>
              <p className="mt-1 text-sm leading-relaxed text-slate-200">
                {selected.chemicalProperties}
              </p>
            </div>
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                <AlertTriangle className="h-4 w-4" />
                Сатҳи хавф: {selected.hazardLevel}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-amber-100/90">
                {selected.safetyPrecautions}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
