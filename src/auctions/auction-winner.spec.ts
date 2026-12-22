import { choosePassWinner, chooseTimeoutWinner } from './auction-winner';

describe('auction winner selection', () => {
  it('awards a pass to the current bidder when the other manager passes', () => {
    expect(
      choosePassWinner(
        { current_bidder: 'user-a', turn_user_id: 'user-b' },
        'user-b',
        ['user-a', 'user-b'],
      ),
    ).toBe('user-a');
  });

  it('awards a pass to the opponent when there is no current bid', () => {
    expect(
      choosePassWinner(
        { current_bidder: null, turn_user_id: 'user-a' },
        'user-a',
        ['user-a', 'user-b'],
      ),
    ).toBe('user-b');
  });

  it('awards a timeout to the highest bidder or the opponent of the turn user', () => {
    expect(
      chooseTimeoutWinner(
        { current_bidder: 'user-b', turn_user_id: 'user-a' },
        ['user-a', 'user-b'],
      ),
    ).toBe('user-b');
    expect(
      chooseTimeoutWinner({ current_bidder: null, turn_user_id: 'user-a' }, [
        'user-a',
        'user-b',
      ]),
    ).toBe('user-b');
  });
});
