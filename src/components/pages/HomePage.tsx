import {
  ArrowRight,
  Atom,
  BookOpen,
  FlaskConical,
  GraduationCap,
  Microscope,
  Play,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { EQUIPMENT_CATALOG } from '../../data/equipment';
import { EXPERIMENTS_CATALOG } from '../../data/experiments';
import { SUBSTANCES_CATALOG } from '../../data/substances';
import { VIDEO_LESSONS } from '../../data/videoLessons';
import { ExperimentDefinition, NavSection } from '../../types/lab';

interface HomePageProps {
  onNavigate: (section: NavSection) => void;
  onLaunchExperiment: (exp: ExperimentDefinition) => void;
}

export function HomePage({ onNavigate, onLaunchExperiment }: HomePageProps) {
  const featuredExperiments = EXPERIMENTS_CATALOG.slice(0, 4);

  return (
    <div className="mx-auto max-w-7xl px-3.5 py-6 sm:px-6 sm:py-10 lg:px-8">
      {/* Hero Section */}
      <section className="grid items-center gap-6 rounded-2xl border border-slate-800 bg-[#101520] p-5 sm:gap-10 sm:p-8 lg:grid-cols-12 lg:p-12">
        <div className="space-y-4 sm:space-y-6 lg:col-span-7">
          <div className="text-xs font-medium tracking-wide text-cyan-400">
            Муҳити таълимии 3D · Химияи органикӣ
          </div>
          <h1
            className="font-display text-2xl font-bold leading-tight text-slate-50 sm:text-4xl lg:text-5xl"
            style={{ textWrap: 'balance' }}
          >
            Лабораторияи виртуалии химияи органикӣ дар фазои 3D
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Таҷҳизоти лабораториро интихоб ва дар мизи 3D ҷойгир кунед, моддаҳои органикиро
            омехта намоед, ҳароратро идора кунед ва реаксияҳои химиявиро бо аниматсияи зинда ва
            муодилаҳои дақиқ мушоҳида намоед.
          </p>
          <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            <button
              onClick={() => onNavigate('lab')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-cyan-500 sm:w-auto sm:px-5"
            >
              <Play className="h-4 w-4 shrink-0" />
              Ворид шудан ба лабораторияи 3D
            </button>
            <button
              onClick={() => onNavigate('video-lessons')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-950/40 px-4 py-3 text-sm font-semibold text-cyan-200 transition-colors hover:bg-cyan-900/50 sm:w-auto sm:px-5"
            >
              <Video className="h-4 w-4 shrink-0 text-cyan-400" />
              Видео-дарсҳои 3D ({VIDEO_LESSONS.length})
            </button>
            <button
              onClick={() => onNavigate('experiments')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-3 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-700 sm:w-auto sm:px-5"
            >
              Таҷрибаҳои омода
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
          </div>
        </div>

        {/* Clean quantitative summary grid */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-5">
          <button
            onClick={() => onNavigate('equipment')}
            className="rounded-xl border border-slate-800 bg-[#0B0E14] p-5 text-left transition-colors hover:border-cyan-500/40"
          >
            <Microscope className="h-5 w-5 text-cyan-400" />
            <div className="mt-3 font-mono text-3xl font-bold text-slate-50 tabular-nums">
              {EQUIPMENT_CATALOG.length}
            </div>
            <div className="mt-1 text-sm font-medium text-slate-300">Таҷҳизоти 3D</div>
            <div className="mt-0.5 text-xs text-slate-500">Пробирка то дастгоҳи дистилятсия</div>
          </button>

          <button
            onClick={() => onNavigate('substances')}
            className="rounded-xl border border-slate-800 bg-[#0B0E14] p-5 text-left transition-colors hover:border-emerald-500/40"
          >
            <Atom className="h-5 w-5 text-emerald-400" />
            <div className="mt-3 font-mono text-3xl font-bold text-slate-50 tabular-nums">
              {SUBSTANCES_CATALOG.length}
            </div>
            <div className="mt-1 text-sm font-medium text-slate-300">Моддаҳои химиявӣ</div>
            <div className="mt-0.5 text-xs text-slate-500">Спиртҳо, кислотаҳо, карбогидридҳо</div>
          </button>

          <button
            onClick={() => onNavigate('experiments')}
            className="rounded-xl border border-slate-800 bg-[#0B0E14] p-5 text-left transition-colors hover:border-amber-500/40"
          >
            <FlaskConical className="h-5 w-5 text-amber-400" />
            <div className="mt-3 font-mono text-3xl font-bold text-slate-50 tabular-nums">
              {EXPERIMENTS_CATALOG.length}
            </div>
            <div className="mt-1 text-sm font-medium text-slate-300">Таҷрибаи омода</div>
            <div className="mt-0.5 text-xs text-slate-500">Аз сӯхтан то сапонификатсия</div>
          </button>

          <button
            onClick={() => onNavigate('quiz')}
            className="rounded-xl border border-slate-800 bg-[#0B0E14] p-5 text-left transition-colors hover:border-sky-500/40"
          >
            <GraduationCap className="h-5 w-5 text-sky-400" />
            <div className="mt-3 font-mono text-3xl font-bold text-slate-50 tabular-nums">12</div>
            <div className="mt-1 text-sm font-medium text-slate-300">Санҷиши дониш</div>
            <div className="mt-0.5 text-xs text-slate-500">Шарҳи илмӣ пас аз ҳар ҷавоб</div>
          </button>
        </div>
      </section>

      {/* Featured Experiments */}
      <section className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-100">
              Таҷрибаҳои асосии химияи органикӣ
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Ҳар кадоме аз ин таҷрибаҳоро мустақиман дар муҳити 3D оғоз кунед.
            </p>
          </div>
          <button
            onClick={() => onNavigate('experiments')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
          >
            Ҳамаи {EXPERIMENTS_CATALOG.length} таҷриба
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featuredExperiments.map((exp) => (
            <div
              key={exp.id}
              className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#101520] p-5 transition-colors hover:border-slate-700"
            >
              <div>
                <div className="text-xs text-slate-400">
                  Таҷриба №{exp.number} · {exp.difficulty}
                </div>
                <h3 className="mt-2 text-base font-semibold text-slate-100">{exp.title}</h3>
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-400">
                  {exp.objective}
                </p>
                <div className="mt-3 rounded-md border border-slate-800 bg-[#0B0E14] px-2.5 py-2 font-mono text-[11px] text-cyan-300">
                  {exp.equation}
                </div>
              </div>
              <button
                onClick={() => onLaunchExperiment(exp)}
                className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-cyan-600"
              >
                <Play className="h-3.5 w-3.5" />
                Оғоз дар 3D
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Capabilities / Safety Section */}
      <section className="mt-12 grid gap-6 md:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-[#101520] p-6">
          <FlaskConical className="h-5 w-5 text-cyan-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-100">
            Симулятсияи воқеии реаксияҳо
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
            Тағйири ранги маҳлул, ҳосилшавии таҳшини Cu₂O ё собун, ҷудошавии ҳубобчаҳои газ, буғ
            ва алангаи назоратшаванда дар вақти воқеӣ.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#101520] p-6">
          <BookOpen className="h-5 w-5 text-emerald-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-100">
            Назария, муодилаҳо ва ҳисобот
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
            Пас аз анҷоми таҷриба муодилаи мувозинатшуда, шарҳи илмӣ ва имконияти сабт ва
            зеркашии ҳисоботи лабораторӣ дастрас аст.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#101520] p-6">
          <ShieldCheck className="h-5 w-5 text-amber-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-100">
            Озмоишҳои бехатари виртуалӣ
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
            Моддаҳои заҳрнок ва оташгиранда (бензол, бром, фенол, метанол) дар муҳити бехатари
            назоратшаванда бо қоидаҳои эҳтиётӣ омӯзонида мешаванд.
          </p>
        </div>
      </section>
    </div>
  );
}
