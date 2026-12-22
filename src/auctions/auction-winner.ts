interface AuctionTurnState {
  current_bidder: string | null;
  turn_user_id: string | null;
}

export function choosePassWinner(
  auction: AuctionTurnState,
  callerId: string,
  memberIds: string[],
): string | null {
  if (auction.current_bidder && auction.current_bidder !== callerId) {
    return auction.current_bidder;
  }

  return memberIds.find((memberId) => memberId !== callerId) ?? null;
}

export function chooseTimeoutWinner(
  auction: AuctionTurnState,
  memberIds: string[],
): string | null {
  if (auction.current_bidder) {
    return auction.current_bidder;
  }

  return (
    memberIds.find((memberId) => memberId !== auction.turn_user_id) ?? null
  );
}
