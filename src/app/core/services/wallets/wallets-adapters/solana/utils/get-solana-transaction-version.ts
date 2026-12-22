import {
  CHAIN_TYPE,
  SOLANA_TRANSACTION_VERSION,
  SolanaTransactionVersion
} from '@cryptorubic/core';
import { CommonWalletAdapter } from '@core/services/wallets/wallets-adapters/common-wallet-adapter';
import { WALLET_NAME } from '@core/wallets-modal/components/wallets-modal/models/wallet-name';
import { isSolanaV1Wallet } from '@core/services/wallets/wallets-adapters/solana/models/solana-v1-wallet';
import {
  findStandardSolanaWallet,
  supportsSolanaTransactionV1
} from '@core/services/wallets/wallets-adapters/solana/utils/standard-solana-v1-signing';

/**
 * Injected solana wallets, which register standard wallet with the same account.
 * Standard wallet is used to sign v1 transactions.
 */
export const INJECTED_SOLANA_STANDARD_NAMES: Partial<Record<WALLET_NAME, string>> = {
  [WALLET_NAME.PHANTOM_SOLANA]: 'Phantom',
  [WALLET_NAME.SOLFLARE]: 'Solflare'
};

/**
 * Solana transaction version, which connected wallet is able to sign.
 */
export function getSolanaTransactionVersion(
  provider: CommonWalletAdapter | undefined
): SolanaTransactionVersion {
  if (provider?.chainType !== CHAIN_TYPE.SOLANA) return SOLANA_TRANSACTION_VERSION.V0;

  const standardName = INJECTED_SOLANA_STANDARD_NAMES[provider.walletName];
  const supportsV1 = standardName
    ? supportsSolanaTransactionV1(findStandardSolanaWallet(standardName))
    : isSolanaV1Wallet(provider.wallet);

  return supportsV1 ? SOLANA_TRANSACTION_VERSION.V1 : SOLANA_TRANSACTION_VERSION.V0;
}
