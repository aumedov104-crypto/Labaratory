import { CheckCircle2, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EQUIPMENT_CATALOG } from '../../data/equipment';
import { EquipmentSpec } from '../../types/lab';
import { EquipmentPreview3D } from '../three/EquipmentPreview3D';

interface EquipmentPageProps {
  onPlaceEquipmentInLab: (eq: EquipmentSpec) => void;
}

export function EquipmentPage({ onPlaceEquipmentInLab }: EquipmentPageProps) {
  const [category, setCategory] = useState<string>('Ҳама');
  const [selected, setSelected] = useState<EquipmentSpec>(EQUIPMENT_CATALOG[0]);

  const categories = [
    'Ҳама',
    'Зарфҳои шишагӣ',
    'Асбобҳои ченакӣ',
    'Гармкунӣ ва хунуккунӣ',
    'Таҷҳизоти ёрирасон ва дастгоҳҳо',
  ];

  const filtered = useMemo(() => {
    if (category === 'Ҳама') return EQUIPMENT_CATALOG;
    return EQUIPMENT_CATALOG.filter((e) => e.category === category);
  }, [category]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="border-b border-slate-800 pb-6">
        <h1 className="font-display text-2xl font-bold text-slate-100 sm:text-3xl">
          Каталоги таҷҳизоти лабораторӣ ({EQUIPMENT_CATALOG.length} асбоби 3D)
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Ҳар як таҷҳизотро дар намоиши 3D гардонед, хусусиятҳояшро хонед ва ба мизи лабораторӣ
          гузоред.
        </p>
      </div>

      <div className="mt-5 flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-[#101520] p-1.5">
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              category === c
                ? 'bg-cyan-600 text-white'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
          {filtered.map((eq, idx) => {
            const active = selected.id === eq.id;
            return (
              <button
                key={eq.id}
                onClick={() => setSelected(eq)}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  active
                    ? 'border-cyan-500/60 bg-[#141C2B]'
                    : 'border-slate-800 bg-[#101520] hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>{eq.category}</span>
                  <span className="font-mono">#{String(idx + 1).padStart(2, '0')}</span>
                </div>
                <div className="mt-1.5 text-sm font-semibold text-slate-100">{eq.name}</div>
                <div className="mt-0.5 text-xs text-slate-400">
                  {eq.englishName}
                  {eq.capacityMl > 0 ? ` · ${eq.capacityMl} мл` : ''}
                </div>
              </button>
            );
          })}
        </div>

        <div className="h-fit rounded-xl border border-slate-800 bg-[#101520] p-6 lg:sticky lg:top-20 lg:col-span-5">
          <div className="flex items-start justify-between gap-3 pb-4">
            <div>
              <div className="text-xs text-cyan-400">{selected.category}</div>
              <h2 className="mt-1 font-display text-xl font-bold text-slate-50">
                {selected.name}
              </h2>
              <div className="text-xs text-slate-400">{selected.englishName}</div>
            </div>
            <button
              onClick={() => onPlaceEquipmentInLab(selected)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Ба мизи 3D гузоштан
            </button>
          </div>

          <EquipmentPreview3D equipmentId={selected.id} />

          <div className="mt-4 space-y-3 text-sm">
            <p className="text-sm leading-relaxed text-slate-300">{selected.description}</p>

            <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-[#0B0E14] p-3 text-xs">
              <div>
                <div className="text-slate-400">Мавод</div>
                <div className="mt-0.5 font-medium text-slate-100">{selected.material}</div>
              </div>
              <div>
                <div className="text-slate-400">Ҳарорати максималӣ</div>
                <div className="mt-0.5 font-mono font-semibold text-amber-300 tabular-nums">
                  {selected.maxTempC}°C
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-400">Истифодаи асосӣ</div>
              <ul className="mt-1.5 space-y-1.5 text-xs text-slate-200">
                {selected.uses.map((u, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>{u}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
