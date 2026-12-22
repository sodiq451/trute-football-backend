import {
  PublicUser,
  toPublicUser,
  UserWithProfile,
} from '../common/presenters/user.presenter';
import { TokenPair } from './token.types';

export interface AuthResponse extends TokenPair {
  user: PublicUser;
}

export function toAuthResponse(
  tokenPair: TokenPair,
  user: UserWithProfile,
): AuthResponse {
  return {
    ...tokenPair,
    user: toPublicUser(user),
  };
}
