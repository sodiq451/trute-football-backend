const ATTACK_WEIGHTS: Record<string, number> = {
  CF: 1.35,
  LW: 1.2,
  RW: 1.2,
  CAM: 1.1,
  LM: 0.95,
  RM: 0.95,
  CM: 0.75,
  CDM: 0.45,
  LB: 0.35,
  RB: 0.35,
  CB: 0.1,
};

const DEFENCE_WEIGHTS: Record<string, number> = {
  GK: 1.6,
  CB: 1.3,
  LB: 1.05,
  RB: 1.05,
  CDM: 1.05,
  CM: 0.65,
  CAM: 0.3,
  LM: 0.45,
  RM: 0.45,
  LW: 0.25,
  RW: 0.25,
};

const SCORER_WEIGHTS: Record<string, number> = {
  CF: 1.35,
  LW: 1.2,
  RW: 1.2,
  CAM: 1.1,
  LM: 0.95,
  RM: 0.95,
  CM: 0.75,
  CDM: 0.35,
  LB: 0.25,
  RB: 0.25,
  CB: 0.12,
  GK: 0,
};

const DEFAULT_ATTACK_WEIGHT = 0.3;
const DEFAULT_DEFENCE_WEIGHT = 0.1;
const DEFAULT_SCORER_WEIGHT = 0.05;

export function attackWeightForPositions(positions: readonly string[]): number {
  return maxWeightForPositions(
    positions,
    ATTACK_WEIGHTS,
    DEFAULT_ATTACK_WEIGHT,
  );
}

export function defenceWeightForPositions(
  positions: readonly string[],
): number {
  return maxWeightForPositions(
    positions,
    DEFENCE_WEIGHTS,
    DEFAULT_DEFENCE_WEIGHT,
  );
}

export function scorerWeightForPositions(positions: readonly string[]): number {
  return maxWeightForPositions(
    positions,
    SCORER_WEIGHTS,
    DEFAULT_SCORER_WEIGHT,
  );
}

function maxWeightForPositions(
  positions: readonly string[],
  weights: Record<string, number>,
  fallback: number,
): number {
  let highestWeight = Number.NEGATIVE_INFINITY;
  for (const position of positions) {
    const weight = weights[position] ?? fallback;
    if (weight > highestWeight) {
      highestWeight = weight;
    }
  }
  return Number.isFinite(highestWeight) ? highestWeight : fallback;
}
