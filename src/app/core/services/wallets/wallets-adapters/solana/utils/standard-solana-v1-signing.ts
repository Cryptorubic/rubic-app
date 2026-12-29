import {
  SolanaSignTransaction,
  SolanaSignTransactionFeature
} from '@solana/wallet-standard-features';
import { Wallet, WalletAccount } from '@wallet-standard/base';
import { StandardConnect, StandardConnectFeature } from '@wallet-standard/features';
import { getWallets } from '@wallet-standard/core';
import { SolanaV1Wallet } from '@core/services/wallets/wallets-adapters/solana/models/solana-v1-wallet';

const SOLANA_MAINNET = 'solana:mainnet';

type SignTransactionFeature = SolanaSignTransactionFeature[typeof SolanaSignTransaction];

type ConnectFeature = StandardConnectFeature[typeof StandardConnect];

function getSignTransactionFeature(wallet: Wallet | undefined): SignTransactionFeature | undefined {
  return wallet?.features[SolanaSignTransaction] as SignTransactionFeature | undefined;
}

/**
 * Wallets report supported versions in `solana:signTransaction` feature,
 * if `supportedTransactionVersions` is missing, wallet supports legacy transactions only.
 */
export function supportsSolanaTransactionV1(wallet: Wallet | undefined): boolean {
  return getSignTransactionFeature(wallet)?.supportedTransactionVersions?.includes(1) ?? false;
}

async function getAccount(wallet: Wallet, address: string): Promise<WalletAccount | undefined> {
  const account = wallet.accounts.find(el => el.address === address);
  if (account) return account;

  const connectFeature = wallet.features[StandardConnect] as ConnectFeature | undefined;
  const { accounts } = (await connectFeature?.connect({ silent: true })) ?? { accounts: [] };
  return accounts.find(el => el.address === address);
}

export async function signRawSolanaTransaction(
  wallet: Wallet | undefined,
  address: string,
  transaction: Uint8Array
): Promise<Uint8Array> {
  const feature = getSignTransactionFeature(wallet);
  if (!wallet || !feature) {
    throw new Error('Wallet does not support solana:signTransaction');
  }

  const account = await getAccount(wallet, address);
  if (!account) {
    throw new Error(`Account ${address} is not connected to the wallet`);
  }

  const [signed] = await feature.signTransaction({ account, chain: SOLANA_MAINNET, transaction });
  return signed.signedTransaction;
}

export function findStandardSolanaWallet(name: string): Wallet | undefined {
  return getWallets()
    .get()
    .find(el => el.name === name && el.chains.includes(SOLANA_MAINNET));
}

/**
 * Adds v1 signing to an injected wallet (e.g. `window.solana`) through the standard wallet with the same name.
 * Injected wallet object itself stays untouched.
 */
export function withStandardSolanaV1Signing<T extends object>(
  injectedWallet: T,
  standardWalletName: string,
  getAddress: () => string
): T & SolanaV1Wallet {
  // A proxy cannot return a bound replacement for a frozen own method.
  // Inherit the wallet API and keep the original wallet as the receiver.
  const target: T = Object.create(injectedWallet);
  return new Proxy(target, {
    get(_target, prop): unknown {
      if (prop === 'supportsTransactionV1') {
        return supportsSolanaTransactionV1(findStandardSolanaWallet(standardWalletName));
      }
      if (prop === 'signRawTransaction') {
        return (transaction: Uint8Array) =>
          signRawSolanaTransaction(
            findStandardSolanaWallet(standardWalletName),
            getAddress(),
            transaction
          );
      }

      const value = Reflect.get(injectedWallet, prop, injectedWallet);
      return typeof value === 'function' ? value.bind(injectedWallet) : value;
    }
  }) as T & SolanaV1Wallet;
}
