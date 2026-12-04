import { Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { VirtualLabWorkspace } from './components/lab/VirtualLabWorkspace';
import { EquipmentPage } from './components/pages/EquipmentPage';
import { ExperimentsPage } from './components/pages/ExperimentsPage';
import { HomePage } from './components/pages/HomePage';
import { MyExperimentsPage } from './components/pages/MyExperimentsPage';
import { QuizPage } from './components/pages/QuizPage';
import { SettingsPage } from './components/pages/SettingsPage';
import { SubstancesPage } from './components/pages/SubstancesPage';
import { TheoryPage } from './components/pages/TheoryPage';
import { VideoLessonsPage } from './components/pages/VideoLessonsPage';
import { EQUIPMENT_MAP } from './data/equipment';
import {
  AppSettings,
  BenchItem,
  ChemicalSubstance,
  EquipmentSpec,
  ExperimentDefinition,
  NavSection,
  SavedExperiment,
  VideoLesson,
} from './types/lab';
import { labSounds } from './utils/soundEffects';

const STORAGE_SAVED_KEY = 'orglab3d_saved_experiments_v1';
const STORAGE_SETTINGS_KEY = 'orglab3d_settings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  highQuality3D: true,
  shadowsEnabled: true,
  snapToGrid: false,
  temperatureUnit: 'C',
  soundEnabled: true,
  showLabels3D: true,
};

const NAV_ITEMS: { id: NavSection; label: string }[] = [
  { id: 'home', label: 'Асосӣ' },
  { id: 'lab', label: 'Лабораторияи 3D' },
  { id: 'video-lessons', label: 'Видео-дарсҳои 3D' },
  { id: 'experiments', label: 'Таҷрибаҳо' },
  { id: 'substances', label: 'Моддаҳо' },
  { id: 'equipment', label: 'Таҷҳизот' },
  { id: 'my-experiments', label: 'Таҷрибаҳои ман' },
  { id: 'theory', label: 'Назария' },
  { id: 'quiz', label: 'Санҷиш' },
  { id: 'settings', label: 'Танзимот' },
];

export default function App() {
  const [section, setSection] = useState<NavSection>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_SETTINGS;
  });

  const [savedExperiments, setSavedExperiments] = useState<SavedExperiment[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SAVED_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore storage errors
    }
    return [];
  });

  // Initial default bench so Virtual Laboratory immediately greets user with an interactive vessel & burner!
  const [benchItems, setBenchItems] = useState<BenchItem[]>(() => [
    {
      instanceId: 'init_flask',
      equipmentId: 'erlenmeyer_flask',
      label: 'Колбаи Эрленмейер',
      position: [-0.4, 0, 0],
      rotationY: 0,
      scale: 1,
      contents: [],
      temperatureC: 22,
      isHeating: false,
      isMixed: false,
      stirringProgress: 0,
      activeReaction: null,
      reactionCompleted: false,
    },
    {
      instanceId: 'init_burner',
      equipmentId: 'alcohol_burner',
      label: 'Спиртовка',
      position: [1.1, 0, 0.2],
      rotationY: 0,
      scale: 1,
      contents: [],
      temperatureC: 22,
      isHeating: false,
      isMixed: false,
      stirringProgress: 0,
      connectedToId: 'init_flask',
      activeReaction: null,
      reactionCompleted: false,
    },
  ]);

  const [selectedId, setSelectedId] = useState<string | null>('init_flask');
  const [activeExperiment, setActiveExperiment] = useState<ExperimentDefinition | null>(null);

  useEffect(() => {
    labSounds.enabled = settings.soundEnabled;
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(savedExperiments));
    } catch {
      // ignore
    }
  }, [savedExperiments]);

  const handleNavigate = (next: NavSection) => {
    setSection(next);
    setMobileMenuOpen(false);
  };

  const handleLaunchExperiment = (exp: ExperimentDefinition) => {
    const newIds: string[] = [];
    const created: BenchItem[] = exp.presetBench.map((preset, idx) => {
      const id = `exp_item_${Date.now()}_${idx}`;
      newIds.push(id);
      const spec = EQUIPMENT_MAP.get(preset.equipmentId);
      return {
        instanceId: id,
        equipmentId: preset.equipmentId,
        label: spec?.name || preset.equipmentId,
        position: preset.position,
        rotationY: 0,
        scale: spec?.defaultScale || 1,
        contents: preset.initialContents ? [...preset.initialContents] : [],
        temperatureC: 22,
        isHeating: false,
        isMixed: false,
        stirringProgress: 0,
        activeReaction: null,
        reactionCompleted: false,
      };
    });

    // Wire connections after IDs are created
    exp.presetBench.forEach((preset, idx) => {
      if (preset.connectToIndex !== undefined && newIds[preset.connectToIndex]) {
        created[idx].connectedToId = newIds[preset.connectToIndex];
      }
    });

    setBenchItems(created);
    setSelectedId(created[0]?.instanceId || null);
    setActiveExperiment(exp);
    setSection('lab');
    setMobileMenuOpen(false);
    labSounds.playGlassClink();
  };

  const handlePracticeLessonInLab = (lesson: VideoLesson) => {
    const p = lesson.practiceExperimentPreset;
    const reqEquip = Array.from(new Set(p.presetBench.map((b) => b.equipmentId)));
    const reqSubs: { substanceId: string; amount: number; unit: 'мл' | 'г' }[] = [];
    for (const item of p.presetBench) {
      if (item.initialContents) {
        for (const c of item.initialContents) {
          reqSubs.push({ substanceId: c.substanceId, amount: c.amount, unit: c.unit });
        }
      }
    }
    const exp: ExperimentDefinition = {
      id: `video_practice_${lesson.id}`,
      number: lesson.number,
      title: p.title,
      category: p.category,
      difficulty: 'Миёна',
      durationMinutes: 8,
      objective: p.objective,
      requiredEquipment: reqEquip,
      requiredSubstances: reqSubs,
      steps: p.steps,
      equation: p.equation,
      expectedResult: p.expectedResult,
      scientificConclusion: p.scientificConclusion,
      animationNotes: lesson.proofSummary,
      triggerTempC: p.triggerTempC,
      requiresHeat: p.requiresHeat,
      requiresMix: p.requiresMix,
      presetBench: p.presetBench,
    };
    handleLaunchExperiment(exp);
  };

  const handlePlaceEquipmentFromCatalog = (eq: EquipmentSpec) => {
    const newId = `cat_item_${Date.now()}`;
    const offset = (benchItems.length % 4) * 1.1 - 1.2;
    const item: BenchItem = {
      instanceId: newId,
      equipmentId: eq.id,
      label: eq.name,
      position: [offset, 0, 0.3],
      rotationY: 0,
      scale: eq.defaultScale,
      contents: [],
      temperatureC: 22,
      isHeating: false,
      isMixed: false,
      stirringProgress: 0,
      activeReaction: null,
      reactionCompleted: false,
    };
    setBenchItems((prev) => [...prev, item]);
    setSelectedId(newId);
    setSection('lab');
    labSounds.playGlassClink();
  };

  const handleAddSubstanceFromCatalog = (sub: ChemicalSubstance) => {
    const unit: 'мл' | 'г' = sub.state === 'Сахт' ? 'г' : 'мл';
    const qty = sub.state === 'Сахт' ? 5 : 15;

    let target = benchItems.find(
      (b) => b.instanceId === selectedId && EQUIPMENT_MAP.get(b.equipmentId)?.isContainer,
    );
    if (!target) {
      target = benchItems.find((b) => EQUIPMENT_MAP.get(b.equipmentId)?.isContainer);
    }

    const isSolid = sub.state === 'Сахт';
    const additionEffect = {
      color: sub.colorHex,
      isSolid,
      timestamp: Date.now(),
    };

    if (!target) {
      const newId = `auto_tube_${Date.now()}`;
      const created: BenchItem = {
        instanceId: newId,
        equipmentId: 'test_tube',
        label: 'Пробирка',
        position: [0, 0, 0],
        rotationY: 0,
        scale: 1,
        contents: [{ substanceId: sub.id, amount: qty, unit }],
        temperatureC: 22,
        isHeating: false,
        isMixed: false,
        stirringProgress: 0,
        lastAdded: additionEffect,
        activeReaction: null,
        reactionCompleted: false,
      };
      setBenchItems((prev) => [...prev, created]);
      setSelectedId(newId);
    } else {
      const targetId = target.instanceId;
      setBenchItems((prev) =>
        prev.map((b) => {
          if (b.instanceId !== targetId) return b;
          const idx = b.contents.findIndex((c) => c.substanceId === sub.id);
          const nextContents = [...b.contents];
          if (idx >= 0) {
            nextContents[idx] = { ...nextContents[idx], amount: nextContents[idx].amount + qty };
          } else {
            nextContents.push({ substanceId: sub.id, amount: qty, unit });
          }
          return { ...b, contents: nextContents, lastAdded: additionEffect };
        }),
      );
      setSelectedId(targetId);
    }

    setSection('lab');
    if (isSolid) {
      labSounds.playSolidDrop();
    } else {
      labSounds.playPour();
    }
  };

  const handleSaveExperiment = (saved: SavedExperiment) => {
    setSavedExperiments((prev) => [saved, ...prev]);
  };

  const handleDeleteExperiment = (id: string) => {
    setSavedExperiments((prev) => prev.filter((e) => e.id !== id));
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#0B0E14] text-slate-100">
      {/* Top Navigation Header */}
      <header className="sticky top-0 z-40 h-14 border-b border-slate-800 bg-[#0D111A]">
        <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-4">
          {/* Brand */}
          <button
            onClick={() => handleNavigate('home')}
            className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0"
          >
            OrgLab <span className="text-cyan-400">3D</span>
          </button>

          {/* Desktop Navigation Links */}
          <nav className="hidden xl:flex items-center gap-4 text-xs font-medium text-slate-300">
            {NAV_ITEMS.filter((n) => n.id !== 'lab').map((item) => (
              <button
                key={item.id}
                onClick={() => handleNavigate(item.id)}
                className={`whitespace-nowrap shrink-0 border-b-2 py-1 transition-colors ${
                  section === item.id
                    ? 'border-cyan-400 text-slate-50'
                    : 'border-transparent hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Primary Action + Mobile Drawer Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={() => handleNavigate('lab')}
              className={`rounded-lg px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                section === 'lab'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-cyan-600 text-white hover:bg-cyan-500'
              }`}
            >
              Лабораторияи 3D
            </button>
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="rounded-lg border border-slate-800 p-1.5 text-slate-300 hover:bg-slate-800 xl:hidden"
              aria-label="Меню"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="border-b border-slate-800 bg-[#101520] px-3 py-3 shadow-2xl xl:hidden sm:px-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleNavigate(item.id)}
                  className={`rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                    section === item.id
                      ? 'bg-cyan-600 text-white'
                      : 'border border-slate-800 bg-[#0B0E14] text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Content View */}
      <div className="flex-1">
        {section === 'home' && (
          <HomePage onNavigate={handleNavigate} onLaunchExperiment={handleLaunchExperiment} />
        )}
        {section === 'lab' && (
          <VirtualLabWorkspace
            benchItems={benchItems}
            setBenchItems={setBenchItems}
            selectedId={selectedId}
            setSelectedId={setSelectedId}
            activeExperiment={activeExperiment}
            onClearActiveExperiment={() => setActiveExperiment(null)}
            settings={settings}
            onSaveExperiment={handleSaveExperiment}
          />
        )}
        {section === 'video-lessons' && (
          <VideoLessonsPage
            settings={settings}
            onPracticeLessonInLab={handlePracticeLessonInLab}
          />
        )}
        {section === 'experiments' && (
          <ExperimentsPage onLaunchExperiment={handleLaunchExperiment} />
        )}
        {section === 'substances' && (
          <SubstancesPage onAddSubstanceToLab={handleAddSubstanceFromCatalog} />
        )}
        {section === 'equipment' && (
          <EquipmentPage onPlaceEquipmentInLab={handlePlaceEquipmentFromCatalog} />
        )}
        {section === 'my-experiments' && (
          <MyExperimentsPage
            savedExperiments={savedExperiments}
            onDeleteExperiment={handleDeleteExperiment}
            onNavigate={handleNavigate}
            onLaunchExperiment={handleLaunchExperiment}
          />
        )}
        {section === 'theory' && <TheoryPage onLaunchExperiment={handleLaunchExperiment} />}
        {section === 'quiz' && <QuizPage />}
        {section === 'settings' && (
          <SettingsPage
            settings={settings}
            onUpdateSettings={setSettings}
            onClearSavedData={() => setSavedExperiments([])}
            savedCount={savedExperiments.length}
          />
        )}
      </div>
    </div>
  );
}
