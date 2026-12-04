import { EQUIPMENT_MAP } from '../data/equipment';
import { BenchItem, EquipmentId } from '../types/lab';

export interface DockedTransform {
  position: [number, number, number];
  rotationY: number;
  isDocked: boolean;
  dockedToId?: string;
  dockedToType?: EquipmentId;
}

const MOUNT_BASE_TYPES = new Set<EquipmentId>([
  'retort_stand',
  'water_bath',
  'electronic_balance',
]);

const ACCESSORY_TYPES = new Set<EquipmentId>([
  'gas_delivery_tube',
  'thermometer',
  'alcohol_burner',
  'matchstick',
  'condenser',
  'pipette',
  'burette',
  'separatory_funnel',
  'funnel',
]);

/**
 * Normalizes a connection between two bench items so the child/accessory always
 * sets `connectedToId` to the parent/host (e.g., test_tube -> retort_stand,
 * gas_delivery_tube -> flask, matchstick -> gas_delivery_tube, burner -> flask).
 */
export function resolveCanonicalConnection(
  first: BenchItem,
  second: BenchItem,
): { childId: string; parentId: string } {
  const a = first.equipmentId;
  const b = second.equipmentId;

  // Host stands / baths / balances always act as parent
  if (MOUNT_BASE_TYPES.has(a) && !MOUNT_BASE_TYPES.has(b)) {
    return { childId: second.instanceId, parentId: first.instanceId };
  }
  if (MOUNT_BASE_TYPES.has(b) && !MOUNT_BASE_TYPES.has(a)) {
    return { childId: first.instanceId, parentId: second.instanceId };
  }

  // Matchstick attaches to gas_delivery_tube, burner, or vessel
  if (a === 'matchstick' && b !== 'matchstick') {
    return { childId: first.instanceId, parentId: second.instanceId };
  }
  if (b === 'matchstick' && a !== 'matchstick') {
    return { childId: second.instanceId, parentId: first.instanceId };
  }

  // Gas delivery tube, thermometer, condenser, burner attach to vessels
  const aIsVessel = Boolean(EQUIPMENT_MAP.get(a)?.isContainer);
  const bIsVessel = Boolean(EQUIPMENT_MAP.get(b)?.isContainer);

  if (ACCESSORY_TYPES.has(a) && bIsVessel && !ACCESSORY_TYPES.has(b)) {
    return { childId: first.instanceId, parentId: second.instanceId };
  }
  if (ACCESSORY_TYPES.has(b) && aIsVessel && !ACCESSORY_TYPES.has(a)) {
    return { childId: second.instanceId, parentId: first.instanceId };
  }

  // Default: first attaches to second
  return { childId: first.instanceId, parentId: second.instanceId };
}

export function getVesselMouthLocalY(equipmentId: EquipmentId): number {
  switch (equipmentId) {
    case 'test_tube':
      return 1.05;
    case 'round_bottom_flask':
      return 0.96;
    case 'erlenmeyer_flask':
      return 0.98;
    case 'volumetric_flask':
      return 1.11;
    case 'beaker':
      return 0.77;
    case 'distillation_apparatus':
      return 1.05;
    case 'watch_glass':
      return 0.22;
    default:
      return 0.95;
  }
}

export function getGasNozzleWorldPos(
  tube: BenchItem,
  tubePos: [number, number, number],
  isDocked: boolean,
): [number, number, number] {
  const s = tube.scale || 1;
  const localTip: [number, number, number] = isDocked
    ? [0.58 * s, 0.18 * s, 0]
    : [0.52 * s, 0.72 * s, 0];
  const cos = Math.cos(tube.rotationY);
  const sin = Math.sin(tube.rotationY);
  const rx = localTip[0] * cos + localTip[2] * sin;
  const rz = -localTip[0] * sin + localTip[2] * cos;
  return [tubePos[0] + rx, tubePos[1] + localTip[1], tubePos[2] + rz];
}

export function resolveDockingTransform(
  item: BenchItem,
  allItems: BenchItem[],
  visited: Set<string> = new Set(),
): DockedTransform {
  const fallback: DockedTransform = {
    position: item.position,
    rotationY: item.rotationY,
    isDocked: false,
  };

  if (!item.connectedToId || visited.has(item.instanceId)) {
    return fallback;
  }

  const parent = allItems.find((b) => b.instanceId === item.connectedToId);
  if (!parent) {
    return fallback;
  }

  visited.add(item.instanceId);
  const parentTx = resolveDockingTransform(parent, allItems, visited);
  const pPos = parentTx.position;
  const pScale = parent.scale || 1;
  const pType = parent.equipmentId;
  const cType = item.equipmentId;

  // 1. Clamped onto Retort Stand (Штатив)
  if (pType === 'retort_stand') {
    let localOffset: [number, number, number] = [0.16 * pScale, 0.36 * pScale, 0];
    if (cType === 'test_tube') {
      localOffset = [0.05 * pScale, 0.28 * pScale, 0];
    } else if (cType === 'round_bottom_flask') {
      localOffset = [0.18 * pScale, 0.46 * pScale, 0];
    } else if (cType === 'erlenmeyer_flask' || cType === 'volumetric_flask' || cType === 'beaker') {
      localOffset = [0.18 * pScale, 0.46 * pScale, 0];
    } else if (cType === 'burette' || cType === 'separatory_funnel' || cType === 'pipette' || cType === 'funnel') {
      localOffset = [0.16 * pScale, 0.14 * pScale, 0];
    } else if (cType === 'condenser') {
      localOffset = [0.18 * pScale, 0.4 * pScale, 0];
    } else if (cType === 'thermometer') {
      localOffset = [0.05 * pScale, 0.32 * pScale, 0];
    }
    const cos = Math.cos(parentTx.rotationY);
    const sin = Math.sin(parentTx.rotationY);
    const rx = localOffset[0] * cos + localOffset[2] * sin;
    const rz = -localOffset[0] * sin + localOffset[2] * cos;
    return {
      position: [pPos[0] + rx, pPos[1] + localOffset[1], pPos[2] + rz],
      rotationY: parentTx.rotationY,
      isDocked: true,
      dockedToId: parent.instanceId,
      dockedToType: pType,
    };
  }

  // 2. Placed inside Water Bath (Ҳаммоми обӣ)
  if (pType === 'water_bath') {
    return {
      position: [pPos[0], pPos[1] + 0.14 * pScale, pPos[2]],
      rotationY: item.rotationY,
      isDocked: true,
      dockedToId: parent.instanceId,
      dockedToType: pType,
    };
  }

  // 3. Placed on Electronic Balance (Мизони электронӣ)
  if (pType === 'electronic_balance') {
    const cos = Math.cos(parentTx.rotationY);
    const sin = Math.sin(parentTx.rotationY);
    const dz = -0.05 * pScale;
    return {
      position: [pPos[0] + dz * sin, pPos[1] + 0.175 * pScale, pPos[2] + dz * cos],
      rotationY: item.rotationY,
      isDocked: true,
      dockedToId: parent.instanceId,
      dockedToType: pType,
    };
  }

  // 4. Gas Delivery Tube plugged flush into a vessel mouth (Найчаи газгузар)
  if (cType === 'gas_delivery_tube') {
    const mouthY = Math.max(0.18, getVesselMouthLocalY(pType) - 0.03) * pScale;
    const xShift = pType === 'distillation_apparatus' ? -0.62 * pScale : 0;
    return {
      position: [pPos[0] + xShift, pPos[1] + mouthY, pPos[2]],
      rotationY: parentTx.rotationY,
      isDocked: true,
      dockedToId: parent.instanceId,
      dockedToType: pType,
    };
  }

  // 5. Thermometer dipped into vessel (Термометр)
  if (cType === 'thermometer') {
    const xShift = pType === 'distillation_apparatus' ? -0.62 * pScale : -0.02 * pScale;
    return {
      position: [pPos[0] + xShift, pPos[1] + 0.22 * pScale, pPos[2]],
      rotationY: parentTx.rotationY,
      isDocked: true,
      dockedToId: parent.instanceId,
      dockedToType: pType,
    };
  }

  // 6. Alcohol Burner underneath elevated vessel or neatly on left beside bench vessel (clear of right-hand gas tube)
  if (cType === 'alcohol_burner') {
    const isElevated = pPos[1] >= 0.2;
    return {
      position: isElevated
        ? [pPos[0], 0, pPos[2]]
        : [pPos[0] - 0.52 * pScale, 0, pPos[2] + 0.08],
      rotationY: item.rotationY,
      isDocked: true,
      dockedToId: parent.instanceId,
      dockedToType: pType,
    };
  }

  // 7. Condenser attached to flask neck (Конденсатор)
  if (cType === 'condenser') {
    return {
      position: [pPos[0] + 0.6 * pScale, pPos[1] + 0.34 * pScale, pPos[2]],
      rotationY: parentTx.rotationY,
      isDocked: true,
      dockedToId: parent.instanceId,
      dockedToType: pType,
    };
  }

  // 8. Dropping / pouring tools (Пипетка, Бюретка, Воронка, Воронкаи ҷудокунӣ) poised over vessel
  if (
    cType === 'pipette' ||
    cType === 'burette' ||
    cType === 'separatory_funnel' ||
    cType === 'funnel'
  ) {
    const mouthY = getVesselMouthLocalY(pType) * pScale;
    return {
      position: [pPos[0] - 0.05, Math.max(0.72, pPos[1] + mouthY - 0.1), pPos[2]],
      rotationY: parentTx.rotationY,
      isDocked: true,
      dockedToId: parent.instanceId,
      dockedToType: pType,
    };
  }

  // 9. Matchstick poised right at gas nozzle, burner wick, or vessel mouth (Гугирдчӯб)
  if (cType === 'matchstick') {
    if (pType === 'gas_delivery_tube') {
      const tip = getGasNozzleWorldPos(parent, pPos, parentTx.isDocked);
      const s = item.scale || 1;
      return {
        position: [tip[0] + 0.1 * s, Math.max(0, tip[1] - 0.23 * s), tip[2] + 0.02],
        rotationY: parentTx.rotationY,
        isDocked: true,
        dockedToId: parent.instanceId,
        dockedToType: pType,
      };
    }
    if (pType === 'alcohol_burner') {
      return {
        position: [pPos[0] + 0.12, pPos[1] + 0.22, pPos[2] + 0.02],
        rotationY: 0,
        isDocked: true,
        dockedToId: parent.instanceId,
        dockedToType: pType,
      };
    }
    const mouthY = getVesselMouthLocalY(pType) * pScale;
    return {
      position: [pPos[0] + 0.12, Math.max(0, pPos[1] + mouthY - 0.18), pPos[2] + 0.02],
      rotationY: 0,
      isDocked: true,
      dockedToId: parent.instanceId,
      dockedToType: pType,
    };
  }

  return fallback;
}

/**
 * Returns the root ancestor ID when dragging an assembled apparatus rig.
 */
export function getDockingRootId(instanceId: string, allItems: BenchItem[]): string {
  let curr = allItems.find((b) => b.instanceId === instanceId);
  const seen = new Set<string>([instanceId]);
  while (curr?.connectedToId && !seen.has(curr.connectedToId)) {
    const parent = allItems.find((b) => b.instanceId === curr!.connectedToId);
    if (!parent) break;
    seen.add(parent.instanceId);
    curr = parent;
  }
  return curr?.instanceId || instanceId;
}

/**
 * Finds the relevant linked vessel for sensors, gas delivery tubes, condensers, balances, etc.
 * Checks explicit connection in either direction first, then falls back to closest active vessel within 1.65 units.
 */
export function resolveLinkedVessel(
  item: BenchItem,
  allItems: BenchItem[],
): BenchItem | null {
  if (item.connectedToId) {
    const direct = allItems.find((b) => b.instanceId === item.connectedToId);
    if (direct) {
      // If thermometer/matchstick is connected to gas_delivery_tube, follow one more hop to vessel if needed
      if (direct.equipmentId === 'gas_delivery_tube' && item.equipmentId !== 'matchstick') {
        const sub = resolveLinkedVessel(direct, allItems);
        if (sub) return sub;
      }
      if (EQUIPMENT_MAP.get(direct.equipmentId)?.isContainer || direct.equipmentId === 'gas_delivery_tube') {
        return direct;
      }
    }
  }

  // Reverse connection: another vessel points to this item (e.g., vessel connected to balance/water_bath)
  const reverse = allItems.find(
    (b) =>
      b.connectedToId === item.instanceId &&
      (EQUIPMENT_MAP.get(b.equipmentId)?.isContainer || b.contents.length > 0),
  );
  if (reverse) return reverse;

  // Proximity fallback (using resolved positions)
  const myPos = resolveDockingTransform(item, allItems).position;
  let best: BenchItem | null = null;
  let bestDist = 1.65;
  for (const other of allItems) {
    if (other.instanceId === item.instanceId) continue;
    const isVessel = Boolean(EQUIPMENT_MAP.get(other.equipmentId)?.isContainer);
    if (!isVessel && other.contents.length === 0) continue;
    const oPos = resolveDockingTransform(other, allItems).position;
    const dist = Math.hypot(myPos[0] - oPos[0], myPos[2] - oPos[2]);
    const scoreDist = other.contents.length > 0 ? dist * 0.85 : dist;
    if (dist < 1.65 && scoreDist < bestDist) {
      bestDist = scoreDist;
      best = other;
    }
  }
  return best;
}
