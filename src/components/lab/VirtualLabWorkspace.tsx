import {
  AlertTriangle,
  ArrowDownToLine,
  Beaker,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Droplets,
  Eye,
  Flame,
  Info,
  Link2,
  Move,
  Plus,
  RotateCcw,
  RotateCw,
  Search,
  Sparkles,
  Thermometer,
  Trash2,
  Unlink,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { EQUIPMENT_CATALOG, EQUIPMENT_MAP } from '../../data/equipment';
import { SUBSTANCE_GROUPS, SUBSTANCE_MAP, SUBSTANCES_CATALOG } from '../../data/substances';
import { evaluateReaction } from '../../engine/reactionEngine';
import {
  AppSettings,
  BenchItem,
  ChemicalSubstance,
  EquipmentId,
  ExperimentDefinition,
  ReactionResult,
  SavedExperiment,
} from '../../types/lab';
import {
  resolveCanonicalConnection,
  resolveDockingTransform,
  resolveLinkedVessel,
} from '../../utils/labDocking';
import { labSounds } from '../../utils/soundEffects';
import { CameraPreset, LabScene } from '../three/LabScene';
import { ReactionResultModal } from './ReactionResultModal';

interface VirtualLabWorkspaceProps {
  benchItems: BenchItem[];
  setBenchItems: React.Dispatch<React.SetStateAction<BenchItem[]>>;
  selectedId: string | null;
  setSelectedId: React.Dispatch<React.SetStateAction<string | null>>;
  activeExperiment: ExperimentDefinition | null;
  onClearActiveExperiment: () => void;
  settings: AppSettings;
  onSaveExperiment: (saved: SavedExperiment) => void;
}

export function VirtualLabWorkspace({
  benchItems,
  setBenchItems,
  selectedId,
  setSelectedId,
  activeExperiment,
  onClearActiveExperiment,
  settings,
  onSaveExperiment,
}: VirtualLabWorkspaceProps) {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false,
  );
  const [leftOpen, setLeftOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [rightOpen, setRightOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [bottomOpen, setBottomOpen] = useState(true);
  const [guideMinimized, setGuideMinimized] = useState(false);
  const [statusMinimized, setStatusMinimized] = useState(false);

  useEffect(() => {
    const onResize = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile((prev) => {
        if (prev !== mobile) {
          setLeftOpen(!mobile);
          setRightOpen(!mobile);
        }
        return mobile;
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const openLeftPanel = () => {
    setLeftOpen(true);
    if (isMobile) setRightOpen(false);
  };

  const openRightPanel = () => {
    setRightOpen(true);
    if (isMobile) setLeftOpen(false);
  };

  const [equipSearch, setEquipSearch] = useState('');
  const [equipCategory, setEquipCategory] = useState<string>('Ҳама');

  const [subSearch, setSubSearch] = useState('');
  const [subGroup, setSubGroup] = useState<string>('Ҳама');
  const [inspectedSubstance, setInspectedSubstance] = useState<ChemicalSubstance | null>(null);
  const [addAmount, setAddAmount] = useState<number>(15);

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('default');
  const [connectModeFromId, setConnectModeFromId] = useState<string | null>(null);
  const [resultModalData, setResultModalData] = useState<{
    reaction: ReactionResult;
    vessel: BenchItem;
  } | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [microscopeOpen, setMicroscopeOpen] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  // Thermal simulation loop: connected/nearby heaters warm target vessels, water bath caps at 100°C, exothermic CaC2+H2O warms gently
  useEffect(() => {
    const timer = setInterval(() => {
      setBenchItems((prev) => {
        let changed = false;
        const posMap = new Map<string, [number, number, number]>();
        for (const it of prev) {
          posMap.set(it.instanceId, resolveDockingTransform(it, prev).position);
        }

        const heatingTargets = new Map<string, number>(); // targetId -> maxCap
        for (const item of prev) {
          const isHeaterActive =
            item.isHeating || (item.equipmentId === 'matchstick' && Boolean(item.isIgnited));
          if (!isHeaterActive) continue;
          const cap = item.equipmentId === 'water_bath' ? 100 : 250;

          if (item.connectedToId) {
            heatingTargets.set(
              item.connectedToId,
              Math.max(heatingTargets.get(item.connectedToId) || 0, cap),
            );
          }

          const hPos = posMap.get(item.instanceId) || item.position;
          for (const other of prev) {
            if (other.instanceId === item.instanceId) continue;
            const isExplicitReverse = other.connectedToId === item.instanceId;
            const oPos = posMap.get(other.instanceId) || other.position;
            const dist = Math.hypot(hPos[0] - oPos[0], hPos[2] - oPos[2]);
            if (isExplicitReverse || dist < 1.65) {
              if (EQUIPMENT_MAP.get(other.equipmentId)?.isContainer) {
                heatingTargets.set(
                  other.instanceId,
                  Math.max(heatingTargets.get(other.instanceId) || 0, cap),
                );
              }
            }
          }
        }

        const next = prev.map((item) => {
          const spec = EQUIPMENT_MAP.get(item.equipmentId);
          const externalCap = heatingTargets.get(item.instanceId) || 0;
          const receivesSelfHeat = item.isHeating;

          let exothermicDelta = 0;
          if (item.contents.length >= 2) {
            const evalRes = evaluateReaction({
              equipmentId: item.equipmentId,
              contents: item.contents,
              temperatureC: item.temperatureC,
              isHeating: item.isHeating,
              isIgnited: Boolean(item.isIgnited),
              isMixed: item.isMixed,
            });
            exothermicDelta = evalRes.reaction?.exothermicDeltaC || 0;
          }

          let targetTemp = item.temperatureC;

          if (receivesSelfHeat || externalCap > 0) {
            const cap = receivesSelfHeat
              ? Math.min(spec?.maxTempC || 250, item.equipmentId === 'water_bath' ? 100 : 260)
              : Math.min(spec?.maxTempC || 250, externalCap);
            const step = item.equipmentId === 'distillation_apparatus' ? 4.5 : 4;
            if (item.temperatureC < cap) {
              targetTemp = Math.min(cap, item.temperatureC + step);
            } else if (item.temperatureC > cap + 1) {
              targetTemp = Math.max(cap, item.temperatureC - 1.5);
            }
          } else if (exothermicDelta > 0 && item.temperatureC < 22 + exothermicDelta) {
            targetTemp = Math.min(22 + exothermicDelta, item.temperatureC + 2.8);
          } else if (item.temperatureC > 22) {
            targetTemp = Math.max(22, item.temperatureC - 1.5);
          }

          if (Math.abs(targetTemp - item.temperatureC) > 0.1) {
            changed = true;
            return { ...item, temperatureC: targetTemp };
          }
          return item;
        });

        return changed ? next : prev;
      });
    }, 650);

    return () => clearInterval(timer);
  }, [setBenchItems]);

  const selectedItem = useMemo(
    () => benchItems.find((b) => b.instanceId === selectedId) || null,
    [benchItems, selectedId],
  );

  const selectedLinkedVessel = useMemo(() => {
    if (!selectedItem) return null;
    return resolveLinkedVessel(selectedItem, benchItems);
  }, [selectedItem, benchItems]);

  const selectedLinkedEvaluation = useMemo(() => {
    if (!selectedLinkedVessel) return null;
    return evaluateReaction({
      equipmentId: selectedLinkedVessel.equipmentId,
      contents: selectedLinkedVessel.contents,
      temperatureC: selectedLinkedVessel.temperatureC,
      isHeating: selectedLinkedVessel.isHeating,
      isIgnited: Boolean(selectedLinkedVessel.isIgnited),
      isMixed: selectedLinkedVessel.isMixed,
    });
  }, [selectedLinkedVessel]);

  const selectedEvaluation = useMemo(() => {
    if (!selectedItem) return null;
    return evaluateReaction({
      equipmentId: selectedItem.equipmentId,
      contents: selectedItem.contents,
      temperatureC: selectedItem.temperatureC,
      isHeating: selectedItem.isHeating,
      isIgnited: Boolean(selectedItem.isIgnited),
      isMixed: selectedItem.isMixed,
      linkedSourceEvaluation: selectedLinkedEvaluation,
    });
  }, [selectedItem, selectedLinkedEvaluation]);

  const selectedHasConnections = useMemo(() => {
    if (!selectedItem) return false;
    return (
      Boolean(selectedItem.connectedToId) ||
      benchItems.some((b) => b.connectedToId === selectedItem.instanceId)
    );
  }, [selectedItem, benchItems]);

  // Trigger audio chime when a new reaction happens on selected vessel
  const [lastReactionKey, setLastReactionKey] = useState<string | null>(null);
  useEffect(() => {
    if (selectedEvaluation?.reaction) {
      const key = `${selectedItem?.instanceId}_${selectedEvaluation.reaction.id}`;
      if (key !== lastReactionKey) {
        setLastReactionKey(key);
        labSounds.playReactionSuccess();
      }
    }
  }, [selectedEvaluation, selectedItem, lastReactionKey]);

  // Continuous ambient reaction sounds (effervescent gas bubbling & burner/combustion crackle)
  const benchItemsRef = useRef(benchItems);
  benchItemsRef.current = benchItems;

  useEffect(() => {
    let tickCount = 0;
    const soundTimer = setInterval(() => {
      if (!settings.soundEnabled) return;
      const items = benchItemsRef.current;
      if (items.length === 0) return;

      tickCount += 1;
      let maxBubbleIntensity = 0;
      let hasActiveGas = false;
      let hasActiveFlame = false;

      for (const item of items) {
        const linked = resolveLinkedVessel(item, items);
        const linkedEval = linked
          ? evaluateReaction({
              equipmentId: linked.equipmentId,
              contents: linked.contents,
              temperatureC: linked.temperatureC,
              isHeating: linked.isHeating,
              isIgnited: Boolean(linked.isIgnited),
              isMixed: linked.isMixed,
            })
          : null;
        const evalRes = evaluateReaction({
          equipmentId: item.equipmentId,
          contents: item.contents,
          temperatureC: item.temperatureC,
          isHeating: item.isHeating,
          isIgnited: Boolean(item.isIgnited),
          isMixed: item.isMixed,
          linkedSourceEvaluation: linkedEval,
        });

        if (evalRes.visual.hasBubbles) {
          maxBubbleIntensity = Math.max(maxBubbleIntensity, evalRes.visual.bubbleIntensity || 0.65);
        }
        if (evalRes.visual.emittedGas) {
          hasActiveGas = true;
          maxBubbleIntensity = Math.max(maxBubbleIntensity, 0.72);
        }
        if (
          evalRes.visual.hasFlame ||
          (item.isHeating &&
            (item.equipmentId === 'alcohol_burner' ||
              item.equipmentId === 'distillation_apparatus' ||
              item.equipmentId === 'matchstick'))
        ) {
          hasActiveFlame = true;
        }
      }

      if (maxBubbleIntensity > 0 || hasActiveGas) {
        labSounds.playGasBubbling(maxBubbleIntensity || 0.65);
      }
      if (hasActiveFlame && tickCount % 2 === 0) {
        labSounds.playFlameCrackle();
      }
    }, 1450);

    return () => clearInterval(soundTimer);
  }, [settings.soundEnabled]);

  const formatTemp = (tempC: number) => {
    if (settings.temperatureUnit === 'K') {
      return `${Math.round(tempC + 273.15)} K`;
    }
    return `${Math.round(tempC)}°C`;
  };

  const handleAddEquipment = (equipmentId: EquipmentId) => {
    const spec = EQUIPMENT_MAP.get(equipmentId);
    if (!spec) return;
    const idx = benchItems.length;
    const offsetX = ((idx % 5) - 2) * 1.15;
    const offsetZ = Math.floor(idx / 5) * 0.85 - 0.2;
    const newItem: BenchItem = {
      instanceId: `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      equipmentId,
      label: spec.name,
      position: [offsetX, 0, Math.min(1.6, offsetZ)],
      rotationY: 0,
      scale: spec.defaultScale,
      contents: [],
      temperatureC: 22,
      isHeating: false,
      isMixed: false,
      stirringProgress: 0,
      activeReaction: null,
      reactionCompleted: false,
    };
    setBenchItems((prev) => [...prev, newItem]);
    setSelectedId(newItem.instanceId);
    if (isMobile) setLeftOpen(false);
    labSounds.playGlassClink();
    showToast(`${spec.name} ба мизи лабораторӣ гузошта шуд`);
  };

  const handleSelectItem = (id: string | null) => {
    if (connectModeFromId && id && id !== connectModeFromId) {
      const firstItem = benchItems.find((b) => b.instanceId === connectModeFromId);
      const secondItem = benchItems.find((b) => b.instanceId === id);
      if (firstItem && secondItem) {
        const { childId, parentId } = resolveCanonicalConnection(firstItem, secondItem);
        setBenchItems((prev) =>
          prev.map((item) =>
            item.instanceId === childId ? { ...item, connectedToId: parentId } : item,
          ),
        );
        const childName = benchItems.find((b) => b.instanceId === childId)?.label || 'Таҷҳизот';
        const parentName = benchItems.find((b) => b.instanceId === parentId)?.label || 'Зарф';
        labSounds.playGlassClink();
        showToast(`«${childName}» ба «${parentName}» пайваст карда шуд`);
        setConnectModeFromId(null);
        setSelectedId(childId);
        return;
      }
      setConnectModeFromId(null);
      setSelectedId(id);
      return;
    }
    setSelectedId(id);
  };

  const handleDisconnectSelected = () => {
    if (!selectedItem) return;
    setBenchItems((prev) =>
      prev.map((b) => {
        if (b.instanceId === selectedItem.instanceId && b.connectedToId) {
          const pPos = resolveDockingTransform(b, prev).position;
          return { ...b, connectedToId: undefined, position: [pPos[0] + 0.55, 0, pPos[2] + 0.25] };
        }
        if (b.connectedToId === selectedItem.instanceId) {
          const cPos = resolveDockingTransform(b, prev).position;
          return { ...b, connectedToId: undefined, position: [cPos[0] + 0.55, 0, cPos[2] + 0.25] };
        }
        return b;
      }),
    );
    showToast('Таҷҳизот аз пайваст ҷудо карда шуд');
  };

  const handleMoveItem = (instanceId: string, pos: [number, number, number]) => {
    setBenchItems((prev) =>
      prev.map((item) => (item.instanceId === instanceId ? { ...item, position: pos } : item)),
    );
  };

  const updateSelected = (updater: (item: BenchItem) => BenchItem) => {
    if (!selectedId) return;
    setBenchItems((prev) =>
      prev.map((item) => (item.instanceId === selectedId ? updater(item) : item)),
    );
  };

  const handleAddSubstanceToSelected = (substance: ChemicalSubstance) => {
    let target = selectedItem;
    if (!target || !EQUIPMENT_MAP.get(target.equipmentId)?.isContainer) {
      target = benchItems.find((b) => EQUIPMENT_MAP.get(b.equipmentId)?.isContainer) || null;
      if (target) {
        setSelectedId(target.instanceId);
      }
    }
    if (!target) {
      showToast('Аввал пробирка, колба ё стаканро ба миз гузоред!');
      return;
    }

    const unit: 'мл' | 'г' = substance.state === 'Сахт' ? 'г' : 'мл';
    const qty = substance.state === 'Сахт' ? Math.max(1, Math.round(addAmount / 3)) : addAmount;
    const targetId = target.instanceId;
    const isSolid = substance.state === 'Сахт';

    setBenchItems((prev) =>
      prev.map((item) => {
        if (item.instanceId !== targetId) return item;
        const existingIdx = item.contents.findIndex((c) => c.substanceId === substance.id);
        const nextContents = [...item.contents];
        if (existingIdx >= 0) {
          nextContents[existingIdx] = {
            ...nextContents[existingIdx],
            amount: nextContents[existingIdx].amount + qty,
          };
        } else {
          nextContents.push({ substanceId: substance.id, amount: qty, unit });
        }
        return {
          ...item,
          contents: nextContents,
          lastAdded: {
            color: substance.colorHex,
            isSolid,
            timestamp: Date.now(),
          },
        };
      }),
    );

    if (isMobile) setRightOpen(false);
    if (isSolid) {
      labSounds.playSolidDrop();
    } else {
      labSounds.playPour();
    }
    showToast(`${qty} ${unit} ${substance.name} ба «${target.label}» илова шуд`);
  };

  const handleRemoveSubstance = (substanceId: string) => {
    updateSelected((item) => ({
      ...item,
      contents: item.contents.filter((c) => c.substanceId !== substanceId),
      isMixed: false,
    }));
  };

  const handleMix = () => {
    if (!selectedItem || selectedItem.contents.length === 0) {
      showToast('Дар зарфи интихобшуда модда нест');
      return;
    }
    updateSelected((item) => ({ ...item, isMixed: true }));
    labSounds.playPour();
    showToast('Моддаҳо омехта карда шуданд');
  };

  const handleToggleHeat = () => {
    if (!selectedItem) return;
    const nextState = !selectedItem.isHeating;
    updateSelected((item) => ({ ...item, isHeating: nextState }));
    labSounds.playFlameToggle(nextState);
  };

  const handleIgniteWithMatchstick = () => {
    if (!selectedItem) return;

    const gasNameMap: Record<string, string> = {
      acetylene: 'ацетилен (C₂H₂)',
      ethylene: 'этилен (C₂H₄)',
      methane: 'метан (CH₄)',
      ethane: 'этан (C₂H₆)',
      hydrogen: 'гидроген (H₂)',
    };

    // 1. Selected item is gas_delivery_tube
    if (selectedItem.equipmentId === 'gas_delivery_tube') {
      const emitted = selectedEvaluation?.visual.emittedGas;
      if (!emitted) {
        showToast('Аввал дар колбаи пайваст газ ҳосил кунед (масалан CaC₂ + Об)!');
        return;
      }
      if (!selectedEvaluation?.visual.gasFlammable) {
        updateSelected((it) => ({ ...it, isIgnited: false }));
        showToast('Гази хориҷшаванда (CO₂/HBr) намесӯзад — гугирдчӯб хомӯш мешавад!');
        return;
      }
      const nextIgnited = !selectedItem.isIgnited;
      updateSelected((it) => ({ ...it, isIgnited: nextIgnited }));
      if (nextIgnited) {
        labSounds.playIgnitionWhoosh();
      } else {
        labSounds.playFlameToggle(false);
      }
      const gasLabel = gasNameMap[emitted] || 'газ';
      showToast(
        nextIgnited
          ? `Гугирдчӯб ${gasLabel}-ро дар нӯги найча даргиронид!`
          : 'Алангаи нӯги найча хомӯш карда шуд',
      );
      return;
    }

    // 2. Selected item is matchstick: light itself + ignite connected/nearby gas tube, burner, or flammable vessel
    if (selectedItem.equipmentId === 'matchstick') {
      const nextLit = !(selectedItem.isIgnited || selectedItem.isHeating);
      const myPos = resolveDockingTransform(selectedItem, benchItems).position;

      // Check connected or nearest gas_delivery_tube first
      const targetTube =
        benchItems.find(
          (b) => b.equipmentId === 'gas_delivery_tube' && b.instanceId === selectedItem.connectedToId,
        ) ||
        benchItems.find((b) => {
          if (b.equipmentId !== 'gas_delivery_tube') return false;
          const bPos = resolveDockingTransform(b, benchItems).position;
          return Math.hypot(myPos[0] - bPos[0], myPos[2] - bPos[2]) < 1.85;
        });

      if (targetTube) {
        const src = resolveLinkedVessel(targetTube, benchItems);
        const srcEval = src
          ? evaluateReaction({
              equipmentId: src.equipmentId,
              contents: src.contents,
              temperatureC: src.temperatureC,
              isHeating: src.isHeating,
              isIgnited: Boolean(src.isIgnited),
              isMixed: src.isMixed,
            })
          : null;
        if (srcEval?.visual.gasFlammable) {
          const tubeId = targetTube.instanceId;
          const gasLabel = gasNameMap[srcEval.visual.emittedGas || ''] || 'газ';
          setBenchItems((prev) =>
            prev.map((it) => {
              if (it.instanceId === selectedItem.instanceId) {
                return { ...it, isHeating: nextLit, isIgnited: nextLit };
              }
              if (it.instanceId === tubeId) {
                return { ...it, isIgnited: nextLit };
              }
              return it;
            }),
          );
          if (nextLit) {
            labSounds.playIgnitionWhoosh();
          } else {
            labSounds.playFlameToggle(false);
          }
          showToast(
            nextLit
              ? `Гугирдчӯб гази ${gasLabel}-ро дар нӯги найчаи газгузар даргиронид!`
              : 'Гугирдчӯб ва аланга хомӯш карда шуданд',
          );
          return;
        }
      }

      // Check nearby alcohol_burner / distillation_apparatus / flammable vessel
      const targetBurnerOrVessel =
        benchItems.find((b) => b.instanceId === selectedItem.connectedToId) ||
        benchItems.find((b) => {
          if (b.instanceId === selectedItem.instanceId) return false;
          const bPos = resolveDockingTransform(b, benchItems).position;
          return (
            Math.hypot(myPos[0] - bPos[0], myPos[2] - bPos[2]) < 1.65 &&
            (b.equipmentId === 'alcohol_burner' ||
              b.equipmentId === 'distillation_apparatus' ||
              b.contents.length > 0)
          );
        });

      setBenchItems((prev) =>
        prev.map((it) => {
          if (it.instanceId === selectedItem.instanceId) {
            return { ...it, isHeating: nextLit, isIgnited: nextLit };
          }
          if (targetBurnerOrVessel && it.instanceId === targetBurnerOrVessel.instanceId) {
            if (it.equipmentId === 'alcohol_burner' || it.equipmentId === 'distillation_apparatus') {
              return { ...it, isHeating: nextLit, isIgnited: nextLit };
            }
            return { ...it, isIgnited: nextLit };
          }
          return it;
        }),
      );
      labSounds.playFlameToggle(nextLit);
      showToast(nextLit ? 'Гугирдчӯб даргиронида шуд!' : 'Гугирдчӯб хомӯш шуд');
      return;
    }

    // 3. Selected item is alcohol_burner or distillation_apparatus
    if (
      selectedItem.equipmentId === 'alcohol_burner' ||
      selectedItem.equipmentId === 'distillation_apparatus'
    ) {
      const nextHeat = !selectedItem.isHeating;
      updateSelected((it) => ({ ...it, isHeating: nextHeat, isIgnited: nextHeat }));
      labSounds.playFlameToggle(nextHeat);
      showToast(nextHeat ? 'Бо гугирдчӯб даргиронида шуд!' : 'Аланга хомӯш карда шуд');
      return;
    }

    // 4. Selected item is a vessel: if a gas_delivery_tube is plugged into it, ignite the gas_delivery_tube too!
    const attachedTube = benchItems.find(
      (b) => b.equipmentId === 'gas_delivery_tube' && b.connectedToId === selectedItem.instanceId,
    );
    if (attachedTube && selectedEvaluation?.visual.emittedGas) {
      if (!selectedEvaluation.visual.gasFlammable) {
        showToast('Гази ҷудошуда намесӯзад — гугирдчӯб хомӯш мешавад!');
        return;
      }
      const nextIgnited = !attachedTube.isIgnited;
      const gasLabel = gasNameMap[selectedEvaluation.visual.emittedGas] || 'газ';
      setBenchItems((prev) =>
        prev.map((it) =>
          it.instanceId === attachedTube.instanceId ? { ...it, isIgnited: nextIgnited } : it,
        ),
      );
      if (nextIgnited) {
        labSounds.playIgnitionWhoosh();
      } else {
        labSounds.playFlameToggle(false);
      }
      showToast(
        nextIgnited
          ? `Гази ${gasLabel} дар нӯги найчаи газгузар бо гугирдчӯб оташ гирифт!`
          : 'Аланга хомӯш карда шуд',
      );
      return;
    }

    // 5. Direct ignition test on any vessel containing solid, liquid, or gas
    if (selectedItem.contents.length === 0) {
      showToast('Зарф холӣ аст — аввал моддаи сахт, моеъ ё газ илова кунед!');
      return;
    }

    const nextIgnited = !selectedItem.isIgnited;
    const evalNext = evaluateReaction({
      equipmentId: selectedItem.equipmentId,
      contents: selectedItem.contents,
      temperatureC: selectedItem.temperatureC,
      isHeating: selectedItem.isHeating,
      isIgnited: nextIgnited,
      isMixed: selectedItem.isMixed,
      linkedSourceEvaluation: selectedLinkedEvaluation,
    });

    updateSelected((it) => ({ ...it, isIgnited: nextIgnited }));
    if (nextIgnited) {
      if (evalNext.visual.hasFlame) {
        labSounds.playIgnitionWhoosh();
      } else {
        labSounds.playFlameToggle(false);
      }
      showToast(evalNext.statusHint);
    } else {
      labSounds.playFlameToggle(false);
      showToast('Аланга хомӯш карда шуд');
    }
  };

  const handleTransferContents = () => {
    if (!selectedItem || selectedItem.contents.length === 0) {
      showToast('Дар асбоб модда барои интиқол нест');
      return;
    }
    const targetVessel =
      benchItems.find(
        (b) =>
          b.instanceId === selectedItem.connectedToId &&
          EQUIPMENT_MAP.get(b.equipmentId)?.isContainer,
      ) ||
      benchItems.find(
        (b) =>
          b.instanceId !== selectedItem.instanceId &&
          EQUIPMENT_MAP.get(b.equipmentId)?.isContainer &&
          b.equipmentId !== 'pipette' &&
          b.equipmentId !== 'burette' &&
          b.equipmentId !== 'separatory_funnel',
      );

    if (!targetVessel) {
      showToast('Аввал зарфи қабулкунандаро (колба/стакан) ба миз гузоред ё пайваст кунед!');
      return;
    }

    const toTransfer = selectedItem.contents;
    const firstSub = SUBSTANCE_MAP.get(toTransfer[0]?.substanceId || '');
    setBenchItems((prev) =>
      prev.map((it) => {
        if (it.instanceId === selectedItem.instanceId) {
          return { ...it, contents: [], isMixed: false };
        }
        if (it.instanceId === targetVessel.instanceId) {
          const nextContents = [...it.contents];
          for (const c of toTransfer) {
            const idx = nextContents.findIndex((x) => x.substanceId === c.substanceId);
            if (idx >= 0) {
              nextContents[idx] = {
                ...nextContents[idx],
                amount: nextContents[idx].amount + c.amount,
              };
            } else {
              nextContents.push({ ...c });
            }
          }
          return {
            ...it,
            contents: nextContents,
            lastAdded: {
              color: firstSub?.colorHex || '#e0f2fe',
              isSolid: firstSub?.state === 'Сахт',
              timestamp: Date.now(),
            },
          };
        }
        return it;
      }),
    );
    labSounds.playPour();
    showToast(`Модда ба «${targetVessel.label}» рехта шуд!`);
  };

  const handleOpenResult = () => {
    if (!selectedItem || !selectedEvaluation?.reaction) {
      showToast('Реаксия ҳанӯз ба амал наомадааст. Шароитҳоро (модда, омехта, ҳарорат) санҷед.');
      return;
    }
    const reportVessel =
      selectedItem.equipmentId === 'gas_delivery_tube' && selectedLinkedVessel
        ? selectedLinkedVessel
        : selectedItem;
    setResultModalData({ reaction: selectedEvaluation.reaction, vessel: reportVessel });
  };

  const handleResetBench = () => {
    setBenchItems([]);
    setSelectedId(null);
    setConnectModeFromId(null);
    onClearActiveExperiment();
    showToast('Мизи лабораторӣ тоза карда шуд');
  };

  const filteredEquipment = useMemo(() => {
    return EQUIPMENT_CATALOG.filter((eq) => {
      const matchCat = equipCategory === 'Ҳама' || eq.category === equipCategory;
      const matchSearch =
        equipSearch.trim() === '' ||
        eq.name.toLowerCase().includes(equipSearch.toLowerCase()) ||
        eq.englishName.toLowerCase().includes(equipSearch.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [equipCategory, equipSearch]);

  const filteredSubstances = useMemo(() => {
    return SUBSTANCES_CATALOG.filter((sub) => {
      const matchGroup = subGroup === 'Ҳама' || sub.group === subGroup;
      const matchSearch =
        subSearch.trim() === '' ||
        sub.name.toLowerCase().includes(subSearch.toLowerCase()) ||
        sub.formula.toLowerCase().includes(subSearch.toLowerCase());
      return matchGroup && matchSearch;
    });
  }, [subGroup, subSearch]);

  const equipCategories = [
    'Ҳама',
    'Зарфҳои шишагӣ',
    'Асбобҳои ченакӣ',
    'Гармкунӣ ва хунуккунӣ',
    'Таҷҳизоти ёрирасон ва дастгоҳҳо',
  ];

  return (
    <div className="relative flex h-[calc(100dvh-56px)] w-full flex-col overflow-hidden bg-[#0B0E14]">
      {/* Main 3-Column Workspace */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* Mobile Backdrop for open drawers */}
        {isMobile && (leftOpen || rightOpen) && (
          <div
            className="absolute inset-0 z-10 bg-black/55 lg:hidden"
            onClick={() => {
              setLeftOpen(false);
              setRightOpen(false);
            }}
          />
        )}

        {/* LEFT PANEL: Equipment Catalog (compact width) */}
        <aside
          className={`${
            leftOpen
              ? 'w-[78vw] max-w-[240px] sm:w-56 translate-x-0'
              : 'w-0 -translate-x-full overflow-hidden border-r-0'
          } absolute inset-y-0 left-0 z-20 flex flex-col border-r border-slate-800 bg-[#101520] transition-all duration-200 lg:static`}
        >
          <div className="flex items-center justify-between border-b border-slate-800 px-2.5 py-2">
            <div className="flex items-center gap-1.5">
              <Wrench className="h-3.5 w-3.5 text-cyan-400" />
              <span className="text-xs font-semibold text-slate-100">
                Таҷҳизот ({EQUIPMENT_CATALOG.length})
              </span>
            </div>
            <button
              onClick={() => setLeftOpen(false)}
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              title="Пинҳон кардан"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-1.5 border-b border-slate-800 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-2 h-3 w-3 text-slate-400" />
              <input
                type="text"
                value={equipSearch}
                onChange={(e) => setEquipSearch(e.target.value)}
                placeholder="Ҷустуҷӯ..."
                className="w-full rounded-md border border-slate-800 bg-[#0B0E14] py-1 pl-6 pr-2 text-[11px] text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <select
              value={equipCategory}
              onChange={(e) => setEquipCategory(e.target.value)}
              className="w-full rounded-md border border-slate-800 bg-[#0B0E14] px-2 py-1 text-[11px] text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              {equipCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto p-2">
            {filteredEquipment.map((eq) => (
              <button
                key={eq.id}
                onClick={() => handleAddEquipment(eq.id)}
                className="group flex w-full items-center justify-between rounded-md border border-slate-800/80 bg-[#141B29] px-2.5 py-2 sm:py-1.5 text-left transition-colors hover:border-cyan-500/50 hover:bg-[#192234]"
              >
                <div className="min-w-0 pr-1.5">
                  <div className="truncate text-[11px] font-semibold text-slate-100">{eq.name}</div>
                  <div className="truncate text-[10px] text-slate-400">
                    {eq.englishName}
                    {eq.capacityMl > 0 ? ` · ${eq.capacityMl} мл` : ''}
                  </div>
                </div>
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-cyan-500/15 text-cyan-400 transition-colors group-hover:bg-cyan-500 group-hover:text-white">
                  <Plus className="h-3 w-3" />
                </span>
              </button>
            ))}
          </div>
        </aside>

        {/* CENTER: 3D Laboratory Viewport */}
        <main className="relative flex-1 overflow-hidden bg-[#0B0E14]">
          {/* Responsive Non-Overlapping Top HUD */}
          <div className="pointer-events-none absolute inset-x-0 top-2 z-10 flex flex-col items-center gap-1.5 px-2 sm:top-3 sm:px-3">
            {/* Row 1 on mobile: Drawer buttons + Reset; On desktop sits inline or wraps cleanly */}
            <div className="flex w-full flex-wrap items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                {!leftOpen && (
                  <button
                    onClick={openLeftPanel}
                    className="pointer-events-auto inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#101520]/95 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 shadow-lg hover:border-cyan-500 sm:px-3 sm:text-xs"
                  >
                    <ChevronRight className="h-3.5 w-3.5 text-cyan-400" />
                    Таҷҳизот
                  </button>
                )}
              </div>

              {/* Camera Presets (desktop inline, mobile below via order or flex) */}
              <div className="pointer-events-auto order-3 mx-auto flex w-auto max-w-full items-center gap-0.5 overflow-x-auto no-scrollbar rounded-lg border border-slate-800 bg-[#101520]/95 p-1 shadow-lg md:order-2">
                <Camera className="ml-1 mr-0.5 hidden h-3.5 w-3.5 shrink-0 text-slate-400 sm:block" />
                {(
                  [
                    ['default', 'Умумӣ'],
                    ['closeup', 'Наздик'],
                    ['top', 'Боло'],
                    ['side', 'Паҳлӯ'],
                  ] as [CameraPreset, string][]
                ).map(([preset, label]) => (
                  <button
                    key={preset}
                    onClick={() => setCameraPreset(preset)}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap sm:px-2.5 sm:text-xs ${
                      cameraPreset === preset
                        ? 'bg-cyan-600 text-white'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="order-2 flex items-center gap-1.5 md:order-3">
                {benchItems.length > 0 && (
                  <button
                    onClick={handleResetBench}
                    className="pointer-events-auto inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#101520]/95 px-2 py-1.5 text-[11px] font-medium text-slate-300 hover:border-rose-500/50 hover:text-rose-300 sm:px-2.5 sm:text-xs"
                    title="Тоза кардани миз"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Тоза кардани миз</span>
                    <span className="sm:hidden">Тоза</span>
                  </button>
                )}
                {!rightOpen && (
                  <button
                    onClick={openRightPanel}
                    className="pointer-events-auto inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#101520]/95 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 shadow-lg hover:border-cyan-500 sm:px-3 sm:text-xs"
                  >
                    Моддаҳо
                    <ChevronLeft className="h-3.5 w-3.5 text-cyan-400" />
                  </button>
                )}
              </div>
            </div>

            {/* Active Guided Experiment Overlay Banner */}
            {activeExperiment && (
              <div className="pointer-events-auto w-full max-w-2xl rounded-xl border border-cyan-500/30 bg-[#101520]/95 p-2.5 shadow-xl sm:p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-medium text-cyan-400 sm:text-[11px]">
                      Таҷрибаи омода №{activeExperiment.number} · {activeExperiment.category}
                    </div>
                    <div className="truncate text-xs font-semibold text-slate-100 sm:text-sm">
                      {activeExperiment.title}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => setGuideMinimized((v) => !v)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                      title={guideMinimized ? 'Кушодан' : 'Пинҳон'}
                    >
                      {guideMinimized ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronUp className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      onClick={onClearActiveExperiment}
                      className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                      title="Пӯшидани дастур"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                {!guideMinimized && (
                  <div className="mt-2 grid max-h-24 gap-1.5 overflow-y-auto sm:max-h-none sm:grid-cols-2">
                    {activeExperiment.steps.map((st) => (
                      <div
                        key={st.id}
                        className="rounded-md border border-slate-800 bg-[#0B0E14]/90 px-2 py-1 text-[10px] text-slate-300 sm:px-2.5 sm:py-1.5 sm:text-[11px]"
                      >
                        <span className="font-mono font-semibold text-cyan-400">{st.id}.</span>{' '}
                        {st.instruction}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Selected Vessel Status Overlay (compact & collapsible on mobile) */}
          {selectedItem && (
            <div className="pointer-events-auto absolute bottom-2 left-2 z-10 w-[min(220px,calc(100%-16px))] max-h-[34dvh] overflow-y-auto rounded-lg border border-slate-800 bg-[#101520]/95 p-2 shadow-xl sm:w-60 sm:p-2.5">
              <div className="flex items-center justify-between gap-1.5">
                <button
                  onClick={() => setStatusMinimized((v) => !v)}
                  className="flex min-w-0 flex-1 items-center gap-1 text-left"
                >
                  <span className="truncate text-[11px] font-semibold text-slate-100 sm:text-xs">
                    {EQUIPMENT_MAP.get(selectedItem.equipmentId)?.name || selectedItem.label}
                  </span>
                  {statusMinimized ? (
                    <ChevronUp className="h-3 w-3 shrink-0 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-3 w-3 shrink-0 text-slate-400" />
                  )}
                </button>
                <span className="shrink-0 font-mono text-[11px] font-semibold text-amber-400 tabular-nums sm:text-xs">
                  {selectedItem.equipmentId === 'electronic_balance'
                    ? `${(
                        (selectedLinkedVessel
                          ? selectedLinkedVessel.contents.reduce((a, c) => a + c.amount, 0) * 0.95 +
                            (selectedLinkedVessel.contents.length > 0 ? 32.5 : 0)
                          : 0)
                      ).toFixed(2)} г`
                    : formatTemp(
                        selectedItem.equipmentId === 'thermometer' && selectedLinkedVessel
                          ? selectedLinkedVessel.temperatureC
                          : selectedItem.temperatureC,
                      )}
                </span>
              </div>

              {!statusMinimized && (
                <>
                  {selectedItem.connectedToId && (
                    <div className="mt-1 flex items-center gap-1 text-[10px] text-cyan-300">
                      <Link2 className="h-3 w-3 shrink-0" />
                      <span className="truncate">
                        Пайваст ба:{' '}
                        {benchItems.find((b) => b.instanceId === selectedItem.connectedToId)?.label ||
                          'таҷҳизот'}
                      </span>
                    </div>
                  )}

                  {selectedItem.contents.length > 0 ? (
                    <div className="mt-1.5 space-y-1">
                      {selectedItem.contents.map((c) => {
                        const s = SUBSTANCE_MAP.get(c.substanceId);
                        return (
                          <div
                            key={c.substanceId}
                            className="flex items-center justify-between text-[10px] text-slate-300 sm:text-[11px]"
                          >
                            <span className="truncate pr-1">
                              {s?.name || c.substanceId}{' '}
                              <span className="font-mono text-slate-400">({s?.formula})</span>
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <span className="font-mono tabular-nums text-cyan-300">
                                {c.amount} {c.unit}
                              </span>
                              <button
                                onClick={() => handleRemoveSubstance(c.substanceId)}
                                className="text-slate-500 hover:text-rose-400"
                                title="Хориҷ кардан"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : selectedItem.equipmentId === 'gas_delivery_tube' ||
                    selectedItem.equipmentId === 'thermometer' ||
                    selectedItem.equipmentId === 'electronic_balance' ||
                    selectedItem.equipmentId === 'condenser' ? null : (
                    <p className="mt-1 text-[10px] text-slate-400 sm:text-[11px]">Зарф холӣ аст.</p>
                  )}

                  {selectedEvaluation && (
                    <div className="mt-1.5 border-t border-slate-800 pt-1.5">
                      {(selectedEvaluation.visual.hasSaltCrystals ||
                        selectedEvaluation.visual.hasPrecipitate ||
                        selectedEvaluation.visual.hasSilverMirror ||
                        selectedEvaluation.visual.emittedGas) && (
                        <div className="mb-1.5 flex flex-wrap gap-1 text-[9px] font-medium">
                          {selectedEvaluation.visual.hasSaltCrystals && (
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200 border border-slate-700">
                              Кристаллҳои намак
                            </span>
                          )}
                          {selectedEvaluation.visual.hasPrecipitate && (
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-200 border border-amber-500/30">
                              Таҳшин
                            </span>
                          )}
                          {selectedEvaluation.visual.hasSilverMirror && (
                            <span className="rounded bg-slate-700/80 px-1.5 py-0.5 text-white border border-slate-500">
                              Оинаи нуқрагӣ
                            </span>
                          )}
                          {selectedEvaluation.visual.emittedGas && (
                            <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-cyan-200 border border-cyan-500/30">
                              Газ ↑
                            </span>
                          )}
                        </div>
                      )}
                      {selectedEvaluation.reaction ? (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1 text-[10px] font-medium text-emerald-400 sm:text-[11px]">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            <span className="line-clamp-2">{selectedEvaluation.reaction.title}</span>
                          </div>
                          <div className="overflow-x-auto no-scrollbar font-mono text-[10px] text-slate-200 sm:text-[11px]">
                            {selectedEvaluation.reaction.equation}
                          </div>
                          <button
                            onClick={handleOpenResult}
                            className="mt-1 w-full rounded-md bg-emerald-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-emerald-500 sm:text-xs"
                          >
                            Натиҷа ва Ҳисобот
                          </button>
                        </div>
                      ) : (
                        <div className="text-[10px] text-slate-400 sm:text-[11px]">
                          {selectedEvaluation.statusHint}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Connect mode helper banner */}
          {connectModeFromId && (
            <div className="absolute bottom-2 right-2 z-10 flex max-w-[calc(100%-16px)] items-center gap-2 rounded-lg border border-amber-500/50 bg-[#101520] px-2.5 py-1.5 text-[11px] text-amber-200 shadow-lg sm:bottom-3 sm:right-3 sm:px-3 sm:py-2 sm:text-xs">
              <Link2 className="h-3.5 w-3.5 shrink-0 text-amber-400 sm:h-4 sm:w-4" />
              <span className="truncate">Таҷҳизоти дуюмро пахш кунед</span>
              <button
                onClick={() => setConnectModeFromId(null)}
                className="shrink-0 rounded bg-slate-800 px-2 py-0.5 text-slate-200 hover:bg-slate-700"
              >
                Бекор
              </button>
            </div>
          )}

          {/* Toast feedback */}
          {toastMsg && (
            <div className="pointer-events-none absolute left-1/2 top-24 z-20 -translate-x-1/2 whitespace-nowrap rounded-lg border border-cyan-500/40 bg-[#101520]/95 px-3 py-1.5 text-[11px] font-medium text-cyan-100 shadow-xl sm:left-auto sm:right-3 sm:top-14 sm:translate-x-0 sm:px-3.5 sm:py-2 sm:text-xs">
              {toastMsg}
            </div>
          )}

          {/* Empty bench prompt */}
          {benchItems.length === 0 && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-4">
              <div className="max-w-xs sm:max-w-sm rounded-xl border border-slate-800 bg-[#101520]/90 p-4 sm:p-5 text-center shadow-2xl">
                <Beaker className="mx-auto h-7 w-7 sm:h-8 sm:w-8 text-cyan-400" />
                <h3 className="mt-2 text-xs sm:text-sm font-semibold text-slate-100">
                  Мизи лабораторӣ омода аст
                </h3>
                <p className="mt-1 text-[11px] sm:text-xs text-slate-400">
                  Аз тугмаи «Таҷҳизот» зарфро интихоб кунед ва аз «Моддаҳо» моддаҳои химиявиро
                  илова намоед.
                </p>
              </div>
            </div>
          )}

          <LabScene
            items={benchItems}
            selectedId={selectedId}
            connectModeFromId={connectModeFromId}
            cameraPreset={cameraPreset}
            settings={settings}
            onSelect={handleSelectItem}
            onMoveItem={handleMoveItem}
          />
        </main>

        {/* RIGHT PANEL: Chemical Substances Catalog (compact width) */}
        <aside
          className={`${
            rightOpen
              ? 'w-[80vw] max-w-[260px] sm:w-64 translate-x-0'
              : 'w-0 translate-x-full overflow-hidden border-l-0'
          } absolute inset-y-0 right-0 z-20 flex flex-col border-l border-slate-800 bg-[#101520] transition-all duration-200 lg:static`}
        >
          <div className="flex items-center justify-between border-b border-slate-800 px-2.5 py-2">
            <button
              onClick={() => setRightOpen(false)}
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              title="Пинҳон кардан"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <div className="flex items-center gap-1.5">
              <Droplets className="h-3.5 w-3.5 text-emerald-400" />
              <span className="text-xs font-semibold text-slate-100">Моддаҳо</span>
            </div>
          </div>

          <div className="space-y-1.5 border-b border-slate-800 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-2 h-3 w-3 text-slate-400" />
              <input
                type="text"
                value={subSearch}
                onChange={(e) => setSubSearch(e.target.value)}
                placeholder="Ҷустуҷӯи модда..."
                className="w-full rounded-md border border-slate-800 bg-[#0B0E14] py-1 pl-6 pr-2 text-[11px] text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <select
              value={subGroup}
              onChange={(e) => setSubGroup(e.target.value)}
              className="w-full rounded-md border border-slate-800 bg-[#0B0E14] px-2 py-1 text-[11px] text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              <option value="Ҳама">Ҳамаи гурӯҳҳо</option>
              {SUBSTANCE_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            {/* Amount selector */}
            <div className="flex items-center justify-between gap-1 rounded-md border border-slate-800 bg-[#0B0E14] px-2 py-1">
              <span className="text-[10px] text-slate-400">Миқдор:</span>
              <div className="flex items-center gap-0.5">
                {[5, 10, 15, 25, 50].map((v) => (
                  <button
                    key={v}
                    onClick={() => setAddAmount(v)}
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums transition-colors ${
                      addAmount === v
                        ? 'bg-cyan-600 text-white'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto p-2">
            {filteredSubstances.map((sub) => (
              <div
                key={sub.id}
                className="rounded-md border border-slate-800/80 bg-[#141B29] p-2 transition-colors hover:border-slate-700"
              >
                <div className="flex items-start justify-between gap-1.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full border border-white/30"
                        style={{ backgroundColor: sub.colorHex }}
                      />
                      <span className="truncate text-[11px] font-semibold text-slate-100">
                        {sub.name}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-400">
                      <span className="font-mono text-cyan-300">{sub.formula}</span>
                      {' · '}
                      <span>{sub.state}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => setInspectedSubstance(sub)}
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-cyan-300"
                    title="Маълумоти пурра"
                  >
                    <Info className="h-3 w-3" />
                  </button>
                </div>

                <div className="mt-1.5 flex items-center justify-end">
                  <button
                    onClick={() => handleAddSubstanceToSelected(sub)}
                    className="inline-flex w-full items-center justify-center gap-1 rounded bg-emerald-600/20 px-2 py-1 text-[10px] font-medium text-emerald-300 transition-colors hover:bg-emerald-600 hover:text-white whitespace-nowrap"
                  >
                    <Plus className="h-2.5 w-2.5" />
                    Илова ({sub.state === 'Сахт' ? `${Math.max(1, Math.round(addAmount / 3))} г` : `${addAmount} мл`})
                  </button>
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {/* BOTTOM CONTROL PANEL */}
      <div className="z-20 border-t border-slate-800 bg-[#101520]">
        <div className="flex items-center justify-between border-b border-slate-800/70 px-3 py-1 sm:px-4 sm:py-1.5">
          <div className="flex min-w-0 items-center gap-2 text-[11px] sm:gap-3 sm:text-xs">
            <span className="shrink-0 font-semibold text-slate-200">Идоракунӣ</span>
            {selectedItem ? (
              <span className="truncate text-slate-400">
                <strong className="text-cyan-300">
                  {EQUIPMENT_MAP.get(selectedItem.equipmentId)?.name}
                </strong>
              </span>
            ) : (
              <span className="truncate text-slate-500">Таҷҳизотро интихоб кунед</span>
            )}
          </div>
          <button
            onClick={() => setBottomOpen((v) => !v)}
            className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-slate-100 sm:text-xs"
          >
            {bottomOpen ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" /> Пинҳон
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" /> Кушодан
              </>
            )}
          </button>
        </div>

        {bottomOpen && (
          <div className="flex flex-col gap-2 px-2.5 py-2 sm:px-4 sm:py-2.5 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-3">
            {/* Reaction & Thermal Controls (single-row horizontal scroll on mobile) */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap sm:gap-2">
              <button
                onClick={handleMix}
                disabled={!selectedItem}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-100 transition-colors hover:bg-slate-700 disabled:opacity-40 whitespace-nowrap sm:px-3 sm:text-xs"
              >
                <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                Омехта кардан
              </button>

              <button
                onClick={handleToggleHeat}
                disabled={!selectedItem}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors disabled:opacity-40 whitespace-nowrap sm:px-3 sm:text-xs ${
                  selectedItem?.isHeating
                    ? 'bg-amber-600 text-white hover:bg-amber-500'
                    : 'border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                {selectedItem?.isHeating ? 'Гарм: ФАЪОЛ' : 'Гарм: ХОМӮШ'}
              </button>

              <div className="flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0B0E14] px-2.5 py-1 sm:gap-2 sm:px-3">
                <Thermometer className="h-3.5 w-3.5 text-rose-400" />
                <span className="text-[11px] text-slate-400">Ҳарорат:</span>
                <input
                  type="range"
                  min={15}
                  max={250}
                  value={Math.round(selectedItem?.temperatureC || 22)}
                  disabled={!selectedItem}
                  onChange={(e) =>
                    updateSelected((item) => ({
                      ...item,
                      temperatureC: Number(e.target.value),
                    }))
                  }
                  className="w-24 accent-amber-500"
                />
                <span className="w-12 font-mono text-xs font-semibold text-amber-300 tabular-nums">
                  {formatTemp(selectedItem?.temperatureC || 22)}
                </span>
              </div>

              <button
                onClick={handleIgniteWithMatchstick}
                disabled={!selectedItem}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors disabled:opacity-40 whitespace-nowrap sm:px-3 sm:text-xs ${
                  selectedItem?.isIgnited
                    ? 'bg-orange-600 text-white hover:bg-orange-500'
                    : 'border border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-600 hover:text-white'
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                Гугирдчӯб (Сӯзондан)
              </button>

              {selectedItem &&
                (selectedItem.equipmentId === 'pipette' ||
                  selectedItem.equipmentId === 'burette' ||
                  selectedItem.equipmentId === 'separatory_funnel' ||
                  selectedItem.equipmentId === 'funnel') && (
                  <button
                    onClick={handleTransferContents}
                    disabled={selectedItem.contents.length === 0}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1.5 text-[11px] font-medium text-cyan-200 transition-colors hover:bg-cyan-600 hover:text-white disabled:opacity-40 whitespace-nowrap sm:px-3 sm:text-xs"
                  >
                    <ArrowDownToLine className="h-3.5 w-3.5" />
                    Интиқол ба зарф
                  </button>
                )}

              {selectedItem?.equipmentId === 'microscope' && (
                <button
                  onClick={() => setMicroscopeOpen(true)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-2.5 py-1.5 text-[11px] font-medium text-violet-200 transition-colors hover:bg-violet-600 hover:text-white whitespace-nowrap sm:px-3 sm:text-xs"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Муоинаи микроскопӣ
                </button>
              )}

              <button
                onClick={handleOpenResult}
                disabled={!selectedItem}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-40 whitespace-nowrap sm:px-3 sm:text-xs"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Натиҷаи реаксия
              </button>
            </div>

            {/* 3D Manipulation Controls (single-row horizontal scroll on mobile) */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap sm:gap-2">
              <div className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-800 bg-[#0B0E14] px-2 py-1 sm:gap-1.5 sm:px-2.5">
                <Move className="h-3.5 w-3.5 text-slate-400" />
                <button
                  disabled={!selectedItem}
                  onClick={() =>
                    updateSelected((it) => ({
                      ...it,
                      position: [Math.max(-4, it.position[0] - 0.3), 0, it.position[2]],
                    }))
                  }
                  className="rounded px-1.5 py-0.5 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                  title="Ба чап"
                >
                  ←
                </button>
                <button
                  disabled={!selectedItem}
                  onClick={() =>
                    updateSelected((it) => ({
                      ...it,
                      position: [Math.min(4, it.position[0] + 0.3), 0, it.position[2]],
                    }))
                  }
                  className="rounded px-1.5 py-0.5 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                  title="Ба рост"
                >
                  →
                </button>
              </div>

              <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0B0E14] px-2.5 py-1">
                <RotateCw className="h-3.5 w-3.5 text-slate-400" />
                <input
                  type="range"
                  min={0}
                  max={6.28}
                  step={0.1}
                  value={selectedItem?.rotationY || 0}
                  disabled={!selectedItem}
                  onChange={(e) =>
                    updateSelected((it) => ({ ...it, rotationY: Number(e.target.value) }))
                  }
                  className="w-16 accent-cyan-500"
                />
              </div>

              <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0B0E14] px-2.5 py-1">
                <span className="text-[11px] text-slate-400">Андоза:</span>
                <input
                  type="range"
                  min={0.65}
                  max={1.6}
                  step={0.05}
                  value={selectedItem?.scale || 1}
                  disabled={!selectedItem}
                  onChange={(e) =>
                    updateSelected((it) => ({ ...it, scale: Number(e.target.value) }))
                  }
                  className="w-16 accent-cyan-500"
                />
              </div>

              <button
                disabled={!selectedItem || benchItems.length < 2}
                onClick={() =>
                  selectedItem &&
                  setConnectModeFromId(
                    connectModeFromId === selectedItem.instanceId
                      ? null
                      : selectedItem.instanceId,
                  )
                }
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-40 whitespace-nowrap ${
                  connectModeFromId === selectedItem?.instanceId
                    ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                Пайваст
              </button>

              {selectedHasConnections && (
                <button
                  onClick={handleDisconnectSelected}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-600 hover:text-white whitespace-nowrap"
                >
                  <Unlink className="h-3.5 w-3.5" />
                  Ҷудо кардан
                </button>
              )}

              <button
                disabled={!selectedItem || selectedItem.contents.length === 0}
                onClick={() =>
                  updateSelected((it) => ({
                    ...it,
                    contents: [],
                    isMixed: false,
                    isIgnited: false,
                    temperatureC: 22,
                  }))
                }
                className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-700 disabled:opacity-40 whitespace-nowrap"
              >
                Холӣ кардан
              </button>

              <button
                disabled={!selectedItem}
                onClick={() => {
                  if (!selectedId) return;
                  setBenchItems((prev) =>
                    prev
                      .filter((b) => b.instanceId !== selectedId)
                      .map((b) =>
                        b.connectedToId === selectedId ? { ...b, connectedToId: undefined } : b,
                      ),
                  );
                  setSelectedId(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-600 hover:text-white disabled:opacity-40 whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Хориҷ
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Substance Info Modal */}
      {inspectedSubstance && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-700 bg-[#111622] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-100">
                  {inspectedSubstance.name}{' '}
                  <span className="font-mono text-cyan-400">({inspectedSubstance.formula})</span>
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  {inspectedSubstance.group} · {inspectedSubstance.classLabel}
                </p>
              </div>
              <button
                onClick={() => setInspectedSubstance(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm">
              <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-800 bg-[#0B0E14] p-3 text-xs">
                <div>
                  <div className="text-slate-400">Массаи молярӣ</div>
                  <div className="mt-0.5 font-mono font-semibold text-slate-100 tabular-nums">
                    {inspectedSubstance.molarMass} г/мол
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Ҳолат / Зичӣ</div>
                  <div className="mt-0.5 font-mono font-semibold text-slate-100 tabular-nums">
                    {inspectedSubstance.state} ({inspectedSubstance.densityGPerMl})
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">t_ҷӯшиш</div>
                  <div className="mt-0.5 font-mono font-semibold text-slate-100 tabular-nums">
                    {inspectedSubstance.boilingPointC !== null
                      ? `${inspectedSubstance.boilingPointC}°C`
                      : 'Таҷзия мешавад'}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-400">Хусусиятҳои физикӣ</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-200">
                  {inspectedSubstance.physicalProperties}
                </p>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-400">Хусусиятҳои химиявӣ</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-200">
                  {inspectedSubstance.chemicalProperties}
                </p>
              </div>

              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                  <AlertTriangle className="h-4 w-4" />
                  Сатҳи хавф: {inspectedSubstance.hazardLevel}
                </div>
                <p className="mt-1 text-xs text-amber-100/90">
                  {inspectedSubstance.safetyPrecautions}
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-slate-800 pt-4">
              <button
                onClick={() => setInspectedSubstance(null)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                Пӯшидан
              </button>
              <button
                onClick={() => {
                  handleAddSubstanceToSelected(inspectedSubstance);
                  setInspectedSubstance(null);
                }}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Ба таҷҳизот илова кардан
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Microscope Inspection Modal */}
      {microscopeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-700 bg-[#111622] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-semibold text-slate-100">
                Муоинаи микроскопӣ (400×)
              </h3>
              <button
                onClick={() => setMicroscopeOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 flex flex-col items-center">
              <div className="relative flex h-48 w-48 items-center justify-center overflow-hidden rounded-full border-4 border-slate-700 bg-[#0B0E14] shadow-inner">
                {selectedLinkedVessel && selectedLinkedVessel.contents.length > 0 ? (
                  <>
                    <div
                      className="absolute inset-0 opacity-35"
                      style={{
                        backgroundColor:
                          selectedLinkedEvaluation?.visual.solutionColor || '#38bdf8',
                      }}
                    />
                    <div className="relative grid grid-cols-3 gap-3 p-4">
                      {Array.from({ length: 9 }).map((_, idx) => (
                        <span
                          key={idx}
                          className="h-5 w-5 rounded-full border border-white/40 shadow"
                          style={{
                            backgroundColor:
                              selectedLinkedEvaluation?.visual.hasPrecipitate
                                ? selectedLinkedEvaluation.visual.precipitateColor || '#f8fafc'
                                : selectedLinkedEvaluation?.visual.solutionColor || '#38bdf8',
                            transform: `scale(${0.75 + (idx % 3) * 0.2})`,
                          }}
                        />
                      ))}
                    </div>
                  </>
                ) : (
                  <span className="px-4 text-center text-xs text-slate-400">
                    Намуна дар зарфи наздик нест
                  </span>
                )}
              </div>
              <p className="mt-3 text-center text-xs leading-relaxed text-slate-300">
                {selectedLinkedVessel && selectedLinkedVessel.contents.length > 0
                  ? `Дар зарфи «${selectedLinkedVessel.label}» сохтори микроскопии зарраҳо ва фазаи маҳлул мушоҳида мешавад.`
                  : 'Микроскопро ба наздикии стакан ё пробирка гузоред ва пайваст кунед.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Reaction Results Modal */}
      {resultModalData && (
        <ReactionResultModal
          reaction={resultModalData.reaction}
          vessel={resultModalData.vessel}
          benchItems={benchItems}
          onClose={() => setResultModalData(null)}
          onSaveExperiment={onSaveExperiment}
        />
      )}
    </div>
  );
}
