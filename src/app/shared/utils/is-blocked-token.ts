import { BlockchainName } from '@cryptorubic/core';
import { BLOCKED_TOKENS } from '@shared/constants/tokens/blocked-tokens';

type TokenLike = { blockchain?: BlockchainName | string; address?: string };

function getBlockedTokenKey(blockchain: string, address: string): string {
  return `${blockchain}::${address.toLowerCase()}`;
}

const blockedTokensSet = new Set<string>(
  Object.entries(BLOCKED_TOKENS).flatMap(([blockchain, addresses]) =>
    addresses.map(address => getBlockedTokenKey(blockchain, address))
  )
);

export function isBlockedToken(token: TokenLike | null | undefined): boolean {
  if (!token?.blockchain || !token?.address) {
    return false;
  }
  return blockedTokensSet.has(getBlockedTokenKey(token.blockchain, token.address));
}

export function filterBlockedTokens<T extends TokenLike>(
  tokens: ReadonlyArray<T> | null | undefined
): T[] {
  return (tokens ?? []).filter(token => !isBlockedToken(token));
}
