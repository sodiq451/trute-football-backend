import {
  canFieldPlayer,
  chooseAutoSlot,
  isPlayerEligibleForSlot,
  toOccupiedSlotSet,
} from './slots';

describe('slots', () => {
  it('checks position eligibility per slot', () => {
    expect(isPlayerEligibleForSlot(['GK'], 'gk')).toBe(true);
    expect(isPlayerEligibleForSlot(['CB'], 'cb2')).toBe(true);
    expect(isPlayerEligibleForSlot(['CF'], 'gk')).toBe(false);
    expect(isPlayerEligibleForSlot(['CDM'], 'cm1')).toBe(true);
    expect(isPlayerEligibleForSlot(['LW'], 'lw')).toBe(true);
  });

  it('finds a fieldable empty slot', () => {
    const occupied = toOccupiedSlotSet(['gk', null, 'cb1']);

    expect(canFieldPlayer(['CF'], occupied)).toBe(true);
    expect(canFieldPlayer(['GK'], occupied)).toBe(false);
    expect(chooseAutoSlot(['LW', 'LM'], occupied)).toBe('lw');
  });

  it('falls back to the first empty slot when no eligible slot is open', () => {
    expect(chooseAutoSlot(['GK'], toOccupiedSlotSet(['gk']))).toBe('lb');
    expect(chooseAutoSlot(['CF'], toOccupiedSlotSet(['cf']))).toBe('gk');
  });
});
