import { GAME_CONSTANTS } from './game.constants';
import { canFieldPlayer } from './slots';

const EMPTY_SLOT_SET: ReadonlySet<string> = new Set<string>();

export interface SquadState {
  countByUser: Map<string, number>;
  occupiedSlotsByUser: Map<string, Set<string>>;
}

export function buildSquadState(
  rows: readonly {
    user_id: string;
    assigned_slot: string | null;
  }[],
): SquadState {
  const countByUser = new Map<string, number>();
  const occupiedSlotsByUser = new Map<string, Set<string>>();

  for (const row of rows) {
    countByUser.set(row.user_id, (countByUser.get(row.user_id) ?? 0) + 1);

    const occupiedSlots =
      occupiedSlotsByUser.get(row.user_id) ?? new Set<string>();
    if (row.assigned_slot) {
      occupiedSlots.add(row.assigned_slot);
    }
    occupiedSlotsByUser.set(row.user_id, occupiedSlots);
  }

  return { countByUser, occupiedSlotsByUser };
}

export function getSquadCount(state: SquadState, userId: string): number {
  return state.countByUser.get(userId) ?? 0;
}

export function getOccupiedSlots(
  state: SquadState,
  userId: string,
): ReadonlySet<string> {
  return state.occupiedSlotsByUser.get(userId) ?? EMPTY_SLOT_SET;
}

export function canMemberSignPlayer(
  state: SquadState,
  userId: string,
  positions: readonly string[],
): boolean {
  const hasSquadSpace =
    getSquadCount(state, userId) < GAME_CONSTANTS.SQUAD_SIZE;
  return (
    hasSquadSpace && canFieldPlayer(positions, getOccupiedSlots(state, userId))
  );
}
