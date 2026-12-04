import { Trash2 } from 'lucide-react';
import { AppSettings } from '../../types/lab';

interface SettingsPageProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onClearSavedData: () => void;
  savedCount: number;
}

export function SettingsPage({
  settings,
  onUpdateSettings,
  onClearSavedData,
  savedCount,
}: SettingsPageProps) {
  const toggle = (key: keyof AppSettings) => {
    onUpdateSettings({
      ...settings,
      [key]: !settings[key],
    });
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="border-b border-slate-800 pb-6">
        <h1 className="font-display text-2xl font-bold text-slate-100 sm:text-3xl">
          Танзимоти лаборатория
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Танзимоти графикаи 3D, садоҳо, воҳидҳои ченак ва нигоҳдории маълумот.
        </p>
      </div>

      <div className="mt-6 space-y-4">
        <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#101520] p-4">
          <div>
            <div className="text-sm font-semibold text-slate-100">Сифати баланди графикаи 3D</div>
            <div className="text-xs text-slate-400">
              Истифодаи пикселҳои баланд (HiDPI) барои шиша ва инъикосҳо
            </div>
          </div>
          <button
            onClick={() => toggle('highQuality3D')}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
              settings.highQuality3D
                ? 'bg-cyan-600 text-white'
                : 'border border-slate-700 bg-slate-800 text-slate-300'
            }`}
          >
            {settings.highQuality3D ? 'Фаъол' : 'Хомӯш'}
          </button>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#101520] p-4">
          <div>
            <div className="text-sm font-semibold text-slate-100">Сояҳои воқеӣ дар миз</div>
            <div className="text-xs text-slate-400">
              Сояафкании таҷҳизот дар рӯйи мизи лабораторӣ
            </div>
          </div>
          <button
            onClick={() => toggle('shadowsEnabled')}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
              settings.shadowsEnabled
                ? 'bg-cyan-600 text-white'
                : 'border border-slate-700 bg-slate-800 text-slate-300'
            }`}
          >
            {settings.shadowsEnabled ? 'Фаъол' : 'Хомӯш'}
          </button>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#101520] p-4">
          <div>
            <div className="text-sm font-semibold text-slate-100">Пайвастшавӣ ба тӯри миз (Snap)</div>
            <div className="text-xs text-slate-400">
              Ҳангоми ҳаракат додани таҷҳизот ба қадамҳои дақиқ рост мекунад
            </div>
          </div>
          <button
            onClick={() => toggle('snapToGrid')}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
              settings.snapToGrid
                ? 'bg-cyan-600 text-white'
                : 'border border-slate-700 bg-slate-800 text-slate-300'
            }`}
          >
            {settings.snapToGrid ? 'Фаъол' : 'Хомӯш'}
          </button>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#101520] p-4">
          <div>
            <div className="text-sm font-semibold text-slate-100">Нишон додани барчаспҳои 3D</div>
            <div className="text-xs text-slate-400">
              Номи таҷҳизот ва ҳарорат дар болои зарфҳо дар саҳнаи 3D
            </div>
          </div>
          <button
            onClick={() => toggle('showLabels3D')}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
              settings.showLabels3D
                ? 'bg-cyan-600 text-white'
                : 'border border-slate-700 bg-slate-800 text-slate-300'
            }`}
          >
            {settings.showLabels3D ? 'Фаъол' : 'Хомӯш'}
          </button>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#101520] p-4">
          <div>
            <div className="text-sm font-semibold text-slate-100">Садоҳои лабораторӣ</div>
            <div className="text-xs text-slate-400">
              Садои шиша, рехтани моеъ, спиртовка ва анҷоми реаксия
            </div>
          </div>
          <button
            onClick={() => toggle('soundEnabled')}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
              settings.soundEnabled
                ? 'bg-cyan-600 text-white'
                : 'border border-slate-700 bg-slate-800 text-slate-300'
            }`}
          >
            {settings.soundEnabled ? 'Фаъол' : 'Хомӯш'}
          </button>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#101520] p-4">
          <div>
            <div className="text-sm font-semibold text-slate-100">Воҳиди ҳарорат</div>
            <div className="text-xs text-slate-400">Интихоби Селсий (°C) ё Келвин (K)</div>
          </div>
          <div className="flex gap-1 rounded-lg border border-slate-700 bg-[#0B0E14] p-1">
            <button
              onClick={() => onUpdateSettings({ ...settings, temperatureUnit: 'C' })}
              className={`rounded-md px-3 py-1 text-xs font-mono font-semibold ${
                settings.temperatureUnit === 'C' ? 'bg-cyan-600 text-white' : 'text-slate-400'
              }`}
            >
              °C
            </button>
            <button
              onClick={() => onUpdateSettings({ ...settings, temperatureUnit: 'K' })}
              className={`rounded-md px-3 py-1 text-xs font-mono font-semibold ${
                settings.temperatureUnit === 'K' ? 'bg-cyan-600 text-white' : 'text-slate-400'
              }`}
            >
              K
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-500/5 p-4">
          <div>
            <div className="text-sm font-semibold text-rose-200">Тоза кардани таҷрибаҳои сабтшуда</div>
            <div className="text-xs text-slate-400">
              Ҳоло {savedCount} таҷриба дар хотираи браузер сабт шудааст
            </div>
          </div>
          <button
            onClick={onClearSavedData}
            disabled={savedCount === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Тоза кардан
          </button>
        </div>
      </div>
    </div>
  );
}
