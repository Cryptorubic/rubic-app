import { BlockchainName, ChainType } from '@cryptorubic/core';

export interface SupportsManyChains<ChainParams> {
  switchChain: (chainId: string) => Promise<void | never>;
  addChain: (params: ChainParams) => Promise<void | never>;
}

/**
 * Wallet adapter, which holds accounts of several chain types in one connection
 * and can switch the active chain type without reconnect.
 */
export interface SupportsManyChainTypes {
  readonly supportedChainTypes: ChainType[];
  switchChainType: (chainType: ChainType) => Promise<void | never>;
  getAddressByChainType: (chainType: ChainType) => string | null;
  getSupportedBlockchains: () => BlockchainName[];
}

export function isSupportsManyChainTypes(adapter: unknown): adapter is SupportsManyChainTypes {
  return (
    Boolean(adapter) &&
    typeof (adapter as SupportsManyChainTypes).switchChainType === 'function' &&
    Array.isArray((adapter as SupportsManyChainTypes).supportedChainTypes)
  );
}
