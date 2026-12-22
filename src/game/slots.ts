export const SLOT_CODES = [
  'gk',
  'lb',
  'cb1',
  'cb2',
  'rb',
  'cm1',
  'cm2',
  'cm3',
  'lw',
  'cf',
  'rw',
] as const;

export type SlotCode = (typeof SLOT_CODES)[number];

export const PLAYER_POSITION_CODES = [
  'GK',
  'LB',
  'CB',
  'RB',
  'CDM',
  'CM',
  'CAM',
  'LM',
  'RM',
  'LW',
  'RW',
  'CF',
] as const;

export type PlayerPositionCode = (typeof PLAYER_POSITION_CODES)[number];

export const SLOT_ELIGIBLE_POSITIONS: Record<SlotCode, readonly string[]> = {
  gk: ['GK'],
  lb: ['LB'],
  cb1: ['CB'],
  cb2: ['CB'],
  rb: ['RB'],
  cm1: ['CDM', 'CM'],
  cm2: ['CM', 'CAM'],
  cm3: ['CDM', 'CM', 'CAM'],
  lw: ['LW', 'LM'],
  cf: ['CF'],
  rw: ['RW', 'RM'],
};

export function isSlotCode(value: string): value is SlotCode {
  return (SLOT_CODES as readonly string[]).includes(value);
}

export function isPlayerEligibleForSlot(
  positions: readonly string[],
  slot: SlotCode,
): boolean {
  const eligiblePositions = SLOT_ELIGIBLE_POSITIONS[slot];
  return positions.some((position) => eligiblePositions.includes(position));
}

export function toOccupiedSlotSet(
  assignedSlots: readonly (string | null | undefined)[],
): Set<string> {
  const occupied = new Set<string>();
  for (const slot of assignedSlots) {
    if (slot) {
      occupied.add(slot);
    }
  }
  return occupied;
}

export function canFieldPlayer(
  positions: readonly string[],
  occupiedSlots: ReadonlySet<string>,
): boolean {
  return SLOT_CODES.some(
    (slot) =>
      !occupiedSlots.has(slot) && isPlayerEligibleForSlot(positions, slot),
  );
}

export function chooseAutoSlot(
  positions: readonly string[],
  occupiedSlots: ReadonlySet<string>,
): SlotCode | null {
  const eligibleEmptySlot = SLOT_CODES.find(
    (slot) =>
      !occupiedSlots.has(slot) && isPlayerEligibleForSlot(positions, slot),
  );

  if (eligibleEmptySlot) {
    return eligibleEmptySlot;
  }

  const anyEmptySlot = SLOT_CODES.find((slot) => !occupiedSlots.has(slot));
  return anyEmptySlot ?? null;
}
