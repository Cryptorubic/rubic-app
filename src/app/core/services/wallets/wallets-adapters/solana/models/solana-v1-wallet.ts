/**
 * Solana wallet, which can sign v1 transactions.
 * @solana/web3.js 1.x can't deserialize v1, so such transactions are signed as raw bytes.
 */
export interface SolanaV1Wallet {
  readonly supportsTransactionV1: boolean;

  signRawTransaction(transaction: Uint8Array): Promise<Uint8Array>;
}

export function isSolanaV1Wallet(wallet: unknown): wallet is SolanaV1Wallet {
  const v1Wallet = wallet as Partial<SolanaV1Wallet> | null | undefined;
  return (
    v1Wallet?.supportsTransactionV1 === true && typeof v1Wallet.signRawTransaction === 'function'
  );
}
