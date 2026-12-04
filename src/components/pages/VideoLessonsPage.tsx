import {
  Camera,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  ListVideo,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { VIDEO_LESSONS } from '../../data/videoLessons';
import { AppSettings, VideoLesson, VideoLessonCategory } from '../../types/lab';
import { labSounds } from '../../utils/soundEffects';
import { VideoLessonScene3D } from '../three/VideoLessonScene3D';

interface VideoLessonsPageProps {
  settings: AppSettings;
  onPracticeLessonInLab: (lesson: VideoLesson) => void;
}

function formatTimeSec(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function VideoLessonsPage({
  settings,
  onPracticeLessonInLab,
}: VideoLessonsPageProps) {
  const [selectedLessonId, setSelectedLessonId] = useState<string>(VIDEO_LESSONS[0].id);
  const [categoryFilter, setCategoryFilter] = useState<'Ҳама' | VideoLessonCategory>('Ҳама');
  const [mobileCurriculumOpen, setMobileCurriculumOpen] = useState(false);

  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [playbackRate, setPlaybackRate] = useState<0.5 | 1 | 1.5 | 2>(1);
  const [localSoundOn, setLocalSoundOn] = useState(settings.soundEnabled);
  const [cameraResetNonce, setCameraResetNonce] = useState(0);

  const lesson = useMemo(
    () => VIDEO_LESSONS.find((l) => l.id === selectedLessonId) || VIDEO_LESSONS[0],
    [selectedLessonId],
  );

  const filteredLessons = useMemo(() => {
    if (categoryFilter === 'Ҳама') return VIDEO_LESSONS;
    return VIDEO_LESSONS.filter((l) => l.category === categoryFilter);
  }, [categoryFilter]);

  const activeChapterIndex = useMemo(() => {
    const idx = lesson.chapters.findIndex(
      (c) => currentTime >= c.startSec && currentTime < c.endSec,
    );
    if (idx === -1) {
      return currentTime >= lesson.durationSec ? lesson.chapters.length - 1 : 0;
    }
    return idx;
  }, [lesson, currentTime]);

  const activeChapter = lesson.chapters[activeChapterIndex];

  // Track last sounded chapter so audio triggers once when advancing into a new chapter
  const lastSoundKeyRef = useRef<string>('');
  useEffect(() => {
    if (!isPlaying || !localSoundOn || !settings.soundEnabled) return;
    const key = `${lesson.id}:${activeChapter.id}`;
    if (lastSoundKeyRef.current === key) return;
    lastSoundKeyRef.current = key;

    switch (activeChapter.soundCue) {
      case 'glass':
        labSounds.playGlassClink();
        break;
      case 'pour':
        labSounds.playPour();
        break;
      case 'solid':
        labSounds.playSolidDrop();
        break;
      case 'flame':
        labSounds.playFlameToggle(true);
        break;
      case 'whoosh':
        labSounds.playIgnitionWhoosh();
        break;
      case 'bubble':
        labSounds.playGasBubbling(0.8);
        break;
      case 'success':
        labSounds.playReactionSuccess();
        break;
      default:
        break;
    }
  }, [isPlaying, localSoundOn, settings.soundEnabled, lesson.id, activeChapter]);

  // Deterministic requestAnimationFrame playback loop
  const lastFrameTsRef = useRef<number | null>(null);
  useEffect(() => {
    if (!isPlaying) {
      lastFrameTsRef.current = null;
      return;
    }

    let rafId = 0;
    const tick = (now: number) => {
      if (lastFrameTsRef.current !== null) {
        const dt = Math.min(0.1, (now - lastFrameTsRef.current) / 1000);
        setCurrentTime((prev) => {
          const next = prev + dt * playbackRate;
          if (next >= lesson.durationSec) {
            setIsPlaying(false);
            return lesson.durationSec;
          }
          return next;
        });
      }
      lastFrameTsRef.current = now;
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      lastFrameTsRef.current = null;
    };
  }, [isPlaying, playbackRate, lesson.durationSec]);

  const handleSelectLesson = useCallback((id: string) => {
    setSelectedLessonId(id);
    setCurrentTime(0);
    setIsPlaying(true);
    setMobileCurriculumOpen(false);
    lastSoundKeyRef.current = '';
  }, []);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((wasPlaying) => {
      if (!wasPlaying && currentTime >= lesson.durationSec - 0.05) {
        setCurrentTime(0);
        lastSoundKeyRef.current = '';
      }
      return !wasPlaying;
    });
  }, [currentTime, lesson.durationSec]);

  const handleSeek = useCallback(
    (nextTime: number) => {
      const clamped = Math.max(0, Math.min(lesson.durationSec, nextTime));
      setCurrentTime(clamped);
    },
    [lesson.durationSec],
  );

  const handleStepChapter = useCallback(
    (delta: number) => {
      const nextIdx = Math.max(
        0,
        Math.min(lesson.chapters.length - 1, activeChapterIndex + delta),
      );
      setCurrentTime(lesson.chapters[nextIdx].startSec);
    },
    [lesson.chapters, activeChapterIndex],
  );

  const handleRestart = useCallback(() => {
    lastSoundKeyRef.current = '';
    setCurrentTime(0);
    setIsPlaying(true);
  }, []);

  // Video keyboard shortcuts (Spacebar play/pause, Left/Right -5s/+5s)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleSeek(currentTime - 5);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleSeek(currentTime + 5);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleSeek, currentTime]);

  const progressPct =
    lesson.durationSec > 0 ? Math.min(100, (currentTime / lesson.durationSec) * 100) : 0;

  const hydrocarbonCount = useMemo(
    () => VIDEO_LESSONS.filter((l) => l.category === 'Карбогидрогенҳо').length,
    [],
  );
  const functionalCount = useMemo(
    () => VIDEO_LESSONS.filter((l) => l.category === 'Гурӯҳҳои функсионалӣ').length,
    [],
  );

  const renderLessonSidebarList = () => (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-800 p-3">
        <div className="text-xs font-semibold text-slate-200">
          Барномаи дарсҳои видеоӣ ({VIDEO_LESSONS.length})
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1">
          {(['Ҳама', 'Карбогидрогенҳо', 'Гурӯҳҳои функсионалӣ'] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-md px-1.5 py-1.5 text-[11px] font-medium transition-colors truncate ${
                categoryFilter === cat
                  ? 'bg-cyan-600 text-white'
                  : 'border border-slate-800 bg-[#0B0E14] text-slate-300 hover:bg-slate-800'
              }`}
              title={cat}
            >
              {cat === 'Ҳама'
                ? `Ҳама (${VIDEO_LESSONS.length})`
                : cat === 'Карбогидрогенҳо'
                  ? `Карбог. (${hydrocarbonCount})`
                  : `Функс. (${functionalCount})`}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
        {filteredLessons.map((item) => {
          const active = item.id === lesson.id;
          return (
            <button
              key={item.id}
              onClick={() => handleSelectLesson(item.id)}
              className={`w-full rounded-lg border p-2.5 text-left transition-colors ${
                active
                  ? 'border-cyan-500/60 bg-cyan-950/30 text-slate-50'
                  : 'border-slate-800/90 bg-[#0B0E14] text-slate-300 hover:border-slate-700 hover:bg-slate-900/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                <span className="font-mono tabular-nums">
                  Дарси {item.number} · {item.generalFormula}
                </span>
                <span className="font-mono tabular-nums">{formatTimeSec(item.durationSec)}</span>
              </div>
              <div className="mt-1 text-xs font-semibold text-slate-100">{item.classTitle}</div>
              <div className="mt-1 font-mono text-[11px] text-cyan-300">
                {item.firstMemberName} ({item.firstMemberFormula}) → {item.firstHalogenFormula}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-4 px-3 py-4 sm:px-4 lg:flex-row lg:py-5">
      {/* Desktop Collated Curriculum Sidebar */}
      <aside className="hidden w-80 shrink-0 rounded-xl border border-slate-800 bg-[#101520] lg:flex lg:max-h-[calc(100dvh-5.5rem)] lg:flex-col lg:sticky lg:top-18">
        {renderLessonSidebarList()}
      </aside>

      {/* Mobile Curriculum Drawer */}
      {mobileCurriculumOpen && (
        <div className="fixed inset-0 z-50 flex bg-black/70 lg:hidden">
          <div className="h-full w-80 max-w-[88vw] border-r border-slate-800 bg-[#101520]">
            <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2.5">
              <span className="text-xs font-semibold text-slate-100">Интихоби дарси видеоӣ</span>
              <button
                onClick={() => setMobileCurriculumOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                aria-label="Пӯшидан"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="h-[calc(100%-2.75rem)]">{renderLessonSidebarList()}</div>
          </div>
          <div className="flex-1" onClick={() => setMobileCurriculumOpen(false)} />
        </div>
      )}

      {/* Main 3D Video Lesson Stage & Controls */}
      <main className="min-w-0 flex-1 space-y-4">
        {/* Lesson Title Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#101520] px-4 py-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <button
                onClick={() => setMobileCurriculumOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-100 lg:hidden"
              >
                <ListVideo className="h-3.5 w-3.5 text-cyan-400" />
                Рӯйхати дарсҳо ({VIDEO_LESSONS.length})
              </button>
              <span>Дарси {lesson.number}</span>
              <span>·</span>
              <span>{lesson.category}</span>
              <span>·</span>
              <span className="font-mono text-cyan-300">{lesson.generalFormula}</span>
            </div>
            <h1 className="mt-1 font-display text-lg font-bold text-slate-50 sm:text-xl">
              {lesson.classTitle}: {lesson.firstMemberName} ({lesson.firstMemberFormula}) ва{' '}
              {lesson.firstHalogenName} ({lesson.firstHalogenFormula})
            </h1>
          </div>

          <button
            onClick={() => onPracticeLessonInLab(lesson)}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap"
          >
            <FlaskConical className="h-4 w-4" />
            Худам дар Лабораторияи 3D иҷро мекунам
          </button>
        </div>

        {/* 3D Video Stage + Consolidated Transport Bar */}
        <section className="overflow-hidden rounded-xl border border-slate-800 bg-[#0D111A]">
          {/* Viewport */}
          <div className="relative h-[380px] w-full sm:h-[460px] lg:h-[510px]">
            <VideoLessonScene3D
              lesson={lesson}
              currentTime={currentTime}
              settings={settings}
              cameraResetNonce={cameraResetNonce}
            />

            {/* Top-Left Compact Equation & Proof Overlay (corner-pinned, opaque dark surface) */}
            <div className="pointer-events-none absolute left-3 top-3 max-w-[calc(100%-7rem)] rounded-lg border border-slate-700/80 bg-[#0B0E14]/92 px-3 py-2 shadow-lg">
              <div className="text-[11px] font-medium text-slate-400">
                Қисми {activeChapterIndex + 1} аз {lesson.chapters.length} · {activeChapter.title}
              </div>
              <div className="mt-0.5 font-mono text-xs font-semibold text-cyan-300 sm:text-sm">
                {activeChapter.equation}
              </div>
              {activeChapter.proofBadge && (
                <div className="mt-1 text-[11px] font-medium text-emerald-400">
                  {activeChapter.proofBadge}
                </div>
              )}
            </div>

            {/* Top-Right Camera Reset Button */}
            <button
              onClick={() => setCameraResetNonce((n) => n + 1)}
              className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B0E14]/92 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-white"
              title="Барқарор кардани кунҷи устод"
            >
              <Camera className="h-3.5 w-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Камераи устод</span>
            </button>
          </div>

          {/* Teacher Narration Subtitle Strip */}
          <div className="border-t border-slate-800 bg-[#0B0E14] px-4 py-3">
            <div className="text-xs font-medium leading-relaxed text-slate-100 sm:text-sm">
              {activeChapter.teacherSpeech}
            </div>
          </div>

          {/* Video Timeline Scrubber & Chapter Segments */}
          <div className="border-t border-slate-800 bg-[#101520] px-4 pt-3 pb-3.5">
            {/* Chapter marker pills/segments along timeline */}
            <div className="mb-2 flex w-full gap-1">
              {lesson.chapters.map((ch, idx) => {
                const widthPct = ((ch.endSec - ch.startSec) / lesson.durationSec) * 100;
                const isDone = currentTime >= ch.endSec;
                const isCurr = idx === activeChapterIndex;
                return (
                  <button
                    key={ch.id}
                    onClick={() => handleSeek(ch.startSec)}
                    style={{ width: `${widthPct}%` }}
                    title={`${ch.id}. ${ch.title}`}
                    className={`group relative h-2 rounded-sm transition-colors ${
                      isCurr
                        ? 'bg-cyan-400'
                        : isDone
                          ? 'bg-cyan-700 hover:bg-cyan-500'
                          : 'bg-slate-700 hover:bg-slate-600'
                    }`}
                  />
                );
              })}
            </div>

            {/* Range Scrubber */}
            <div className="relative flex items-center">
              <input
                type="range"
                min={0}
                max={lesson.durationSec}
                step={0.05}
                value={currentTime}
                onChange={(e) => handleSeek(parseFloat(e.target.value))}
                aria-label="Вақти видеодарс"
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-cyan-400"
                style={{
                  background: `linear-gradient(to right, #22d3ee 0%, #22d3ee ${progressPct}%, #1e293b ${progressPct}%, #1e293b 100%)`,
                }}
              />
            </div>

            {/* Transport Controls Row */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={handleTogglePlay}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-cyan-500"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {isPlaying ? 'Таваққуф' : currentTime >= lesson.durationSec - 0.05 ? 'Аз нав' : 'Пахш'}
                </button>

                <button
                  onClick={() => handleSeek(currentTime - 5)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0B0E14] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                  title="5 сония ба қафо"
                >
                  <SkipBack className="h-3.5 w-3.5" />
                  <span className="font-mono tabular-nums">-5с</span>
                </button>

                <button
                  onClick={() => handleSeek(currentTime + 5)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0B0E14] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                  title="5 сония ба пеш"
                >
                  <span className="font-mono tabular-nums">+5с</span>
                  <SkipForward className="h-3.5 w-3.5" />
                </button>

                <button
                  onClick={() => handleStepChapter(-1)}
                  disabled={activeChapterIndex === 0}
                  className="rounded-lg border border-slate-700 bg-[#0B0E14] p-1.5 text-slate-200 hover:bg-slate-800 disabled:opacity-40"
                  title="Қисми қаблӣ"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <button
                  onClick={() => handleStepChapter(1)}
                  disabled={activeChapterIndex >= lesson.chapters.length - 1}
                  className="rounded-lg border border-slate-700 bg-[#0B0E14] p-1.5 text-slate-200 hover:bg-slate-800 disabled:opacity-40"
                  title="Қисми навбатӣ"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>

                <button
                  onClick={handleRestart}
                  className="rounded-lg border border-slate-700 bg-[#0B0E14] p-1.5 text-slate-200 hover:bg-slate-800"
                  title="Аз аввал"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>

                <div className="ml-1 font-mono text-xs text-slate-300 tabular-nums">
                  {formatTimeSec(currentTime)} / {formatTimeSec(lesson.durationSec)}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center rounded-lg border border-slate-700 bg-[#0B0E14] p-0.5">
                  {([0.5, 1, 1.5, 2] as const).map((rate) => (
                    <button
                      key={rate}
                      onClick={() => setPlaybackRate(rate)}
                      className={`rounded-md px-2 py-1 font-mono text-[11px] font-medium tabular-nums transition-colors ${
                        playbackRate === rate
                          ? 'bg-cyan-600 text-white'
                          : 'text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      {rate}×
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => setLocalSoundOn((v) => !v)}
                  className="rounded-lg border border-slate-700 bg-[#0B0E14] p-1.5 text-slate-300 hover:bg-slate-800"
                  title={localSoundOn ? 'Хомӯш кардани садо' : 'Фаъол кардани садо'}
                >
                  {localSoundOn && settings.soundEnabled ? (
                    <Volume2 className="h-4 w-4 text-cyan-400" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-slate-500" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Clickable Chapter Cards */}
        <section className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {lesson.chapters.map((ch, idx) => {
            const isCurr = idx === activeChapterIndex;
            return (
              <button
                key={ch.id}
                onClick={() => handleSeek(ch.startSec)}
                className={`rounded-lg border p-2.5 text-left transition-colors ${
                  isCurr
                    ? 'border-cyan-500/70 bg-cyan-950/30'
                    : 'border-slate-800 bg-[#101520] hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                  <span>Қисми {ch.id}</span>
                  <span>{formatTimeSec(ch.startSec)}</span>
                </div>
                <div className="mt-1 line-clamp-2 text-xs font-medium text-slate-100">
                  {ch.title}
                </div>
              </button>
            );
          })}
        </section>

        {/* Scientific Summary Cards (Synthesis + Proof + First Halogen Derivative) */}
        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-[#101520] p-4">
            <div className="text-xs font-semibold text-cyan-400">
              1. Ҳосил кардани намояндаи якум
            </div>
            <div className="mt-1.5 text-sm font-semibold text-slate-100">
              {lesson.firstMemberName} ({lesson.firstMemberFormula})
            </div>
            <div className="mt-2 rounded-md border border-slate-800 bg-[#0B0E14] px-2.5 py-2 font-mono text-xs text-cyan-300">
              {lesson.synthesisEquation}
            </div>
            <div className="mt-2 text-xs text-slate-400">
              Гурӯҳи функсионалӣ: {lesson.functionalGroup}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#101520] p-4">
            <div className="text-xs font-semibold text-emerald-400">
              2. Исботи илмии ҳосилшавии модда
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{lesson.proofSummary}</p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#101520] p-4">
            <div className="text-xs font-semibold text-amber-400">
              3. Ҳосил кардани галогени якум
            </div>
            <div className="mt-1.5 text-sm font-semibold text-slate-100">
              {lesson.firstHalogenName} ({lesson.firstHalogenFormula})
            </div>
            <div className="mt-2 rounded-md border border-slate-800 bg-[#0B0E14] px-2.5 py-2 font-mono text-xs text-amber-300">
              {lesson.firstHalogenEquation}
            </div>
          </div>
        </section>

        {/* Full Written Step-by-Step Text Explanation Below Experiment */}
        <section className="rounded-xl border border-slate-800 bg-[#101520] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-100">
                Шарҳи пурраи рафти таҷриба (матни таълимӣ)
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Тартиби пурраи синтез, мушоҳидаҳои физикӣ, исботи илмӣ ва ҳосилшавии галогени якум барои «{lesson.classTitle}».
              </p>
            </div>
            <button
              onClick={() => onPracticeLessonInLab(lesson)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/50"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              Иҷро дар Лаборатория
            </button>
          </div>

          <div className="mt-3 space-y-2.5">
            {lesson.chapters.map((ch, idx) => {
              const isCurr = idx === activeChapterIndex;
              const cleanSpeech = ch.teacherSpeech.replace(/^Устод:\s*/i, '');
              return (
                <div
                  key={ch.id}
                  onClick={() => handleSeek(ch.startSec)}
                  className={`cursor-pointer rounded-lg border p-3 transition-colors ${
                    isCurr
                      ? 'border-cyan-500/60 bg-cyan-950/20'
                      : 'border-slate-800/90 bg-[#0B0E14] hover:border-slate-700'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-100">
                      Қадами {ch.id}. {ch.title}
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[11px] text-slate-400 tabular-nums">
                      <span>
                        {formatTimeSec(ch.startSec)}–{formatTimeSec(ch.endSec)}
                      </span>
                      <span>·</span>
                      <span>{Math.round(ch.primaryVessel.temperatureC)}°C</span>
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
                    {cleanSpeech}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <code className="rounded bg-[#101520] px-2 py-1 font-mono text-[11px] text-cyan-300">
                      {ch.equation}
                    </code>
                    {ch.proofBadge && (
                      <span className="text-[11px] font-medium text-emerald-400">
                        {ch.proofBadge}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
