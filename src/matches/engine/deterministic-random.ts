import { createHash } from 'node:crypto';

const FIVE_TWO_BITS = 2 ** 52;

export function deterministicUnit(seed: string): number {
  const hexDigest = createHash('md5').update(seed).digest('hex');
  const integerValue = Number.parseInt(hexDigest.slice(0, 13), 16);
  return integerValue / FIVE_TWO_BITS;
}

export function deterministicIndex(seed: string, length: number): number {
  if (length <= 0) {
    return 0;
  }
  const index = Math.floor(deterministicUnit(seed) * length);
  return Math.min(index, length - 1);
}

export function samplePoisson(
  lambda: number,
  seedPrefix: string,
  maxGoals: number,
): number {
  const limit = Math.exp(-lambda);
  let product = 1;
  let k = 0;

  while (k <= maxGoals) {
    k += 1;
    product *= deterministicUnit(`${seedPrefix}:${k}`);
    if (product <= limit) {
      break;
    }
  }

  return Math.min(k - 1, maxGoals);
}

export function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}

export function weightedPick<T>(
  items: readonly T[],
  weightOf: (item: T) => number,
  unit: number,
): T | null {
  const weights = items.map(weightOf);
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  if (totalWeight <= 0) {
    return null;
  }

  const target = unit * totalWeight;
  let cumulativeWeight = 0;

  for (let index = 0; index < items.length; index += 1) {
    cumulativeWeight += weights[index];
    if (target < cumulativeWeight) {
      return items[index];
    }
  }

  return items[items.length - 1] ?? null;
}
