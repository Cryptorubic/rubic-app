import { TX_STATUS, TxStatus, TxStatusData } from '@cryptorubic/web3';
import { CrossChainStatus } from './models/cross-chain-status';
import { BlockchainName } from '@cryptorubic/core';
import { SdkLegacyService } from '../../../sdk-legacy.service';
import { RubicApiService } from '../../../rubic-api/rubic-api.service';
import { RubicAny } from '@app/shared/models/utility-types/rubic-any';

export interface CrossChainStatusOptions {
  /**
   * Already known source tx status. If it is SUCCESS, source tx is not requested again.
   */
  knownSrcStatus?: TxStatus;
  /**
   * Do not request source tx status at all (e.g. rate-limited explorers).
   */
  skipSrcCheck?: boolean;
}

const DST_STATUSES_IMPLYING_SRC_SUCCESS: TxStatus[] = [
  TX_STATUS.SUCCESS,
  TX_STATUS.FALLBACK,
  TX_STATUS.READY_TO_CLAIM,
  TX_STATUS.WAITING_FOR_TRUSTLINE,
  TX_STATUS.WAITING_FOR_REFUND_TRUSTLINE
];

/**
 * Contains methods for getting cross-chain trade statuses.
 */
export class CrossChainStatusManager {
  constructor(
    private readonly sdkLegacyService: SdkLegacyService,
    private readonly rubicApiService: RubicApiService
  ) {}

  /**
   * Requests source tx status and destination status (statusExtended) in parallel.
   */
  public async getCrossChainStatusExtended(
    rubicId: string,
    srcHash: string | undefined,
    fromBlockchain: BlockchainName,
    options: CrossChainStatusOptions = {}
  ): Promise<CrossChainStatus> {
    const srcStatusPromise = this.resolveSrcTxStatus(srcHash, fromBlockchain, options);
    const [srcResult, dstResult] = await Promise.allSettled([
      srcStatusPromise,
      this.getDstTxDataExtended(rubicId, srcHash)
    ]);

    let srcTxStatus: TxStatus =
      srcResult.status === 'fulfilled' ? srcResult.value : TX_STATUS.PENDING;
    const dstTxData: TxStatusData =
      dstResult.status === 'fulfilled'
        ? dstResult.value
        : { status: TX_STATUS.PENDING, hash: null };

    if (srcTxStatus === TX_STATUS.FAIL) {
      return { srcTxStatus, dstTxStatus: TX_STATUS.FAIL, dstTxHash: null };
    }

    // Destination fail is trusted only after source tx is confirmed
    if (dstTxData.status === TX_STATUS.FAIL && srcTxStatus !== TX_STATUS.SUCCESS) {
      return { srcTxStatus, dstTxStatus: TX_STATUS.PENDING, dstTxHash: null };
    }

    // Destination progressed, so source tx is definitely mined
    if (DST_STATUSES_IMPLYING_SRC_SUCCESS.includes(dstTxData.status)) {
      srcTxStatus = TX_STATUS.SUCCESS;
    }

    return {
      srcTxStatus,
      dstTxStatus: dstTxData.status,
      dstTxHash: dstTxData.hash,
      ...(dstTxData.extraInfo && { extraInfo: dstTxData.extraInfo })
    };
  }

  private async resolveSrcTxStatus(
    srcHash: string | undefined,
    fromBlockchain: BlockchainName,
    options: CrossChainStatusOptions
  ): Promise<TxStatus> {
    // Signed orders have no source transaction to check
    if (!srcHash) {
      return TX_STATUS.SUCCESS;
    }
    if (options.knownSrcStatus === TX_STATUS.SUCCESS) {
      return TX_STATUS.SUCCESS;
    }
    if (options.skipSrcCheck) {
      return options.knownSrcStatus ?? TX_STATUS.PENDING;
    }

    const adapter = this.sdkLegacyService.adaptersFactoryService.getAdapter(
      fromBlockchain as RubicAny
    );
    return adapter.getSrcTxStatus(fromBlockchain, srcHash);
  }

  private async getDstTxDataExtended(rubicId: string, srcHash?: string): Promise<TxStatusData> {
    const txStatusData = await this.rubicApiService.fetchCrossChainTxStatusExtended(
      rubicId,
      srcHash
    );

    if (txStatusData.status === TX_STATUS.SUCCESS) {
      return {
        status: TX_STATUS.SUCCESS,
        hash: txStatusData.destinationTxHash
      };
    }

    if (txStatusData.status === 'REVERTED') {
      return {
        status: TX_STATUS.FALLBACK,
        hash: txStatusData.destinationTxHash
      };
    }

    if (txStatusData.status === 'NOT_FOUND' || txStatusData.status === 'LONG_PENDING') {
      return {
        status: TX_STATUS.PENDING,
        hash: null
      };
    }

    return {
      status: txStatusData.status,
      hash: txStatusData.destinationTxHash
    };
  }
}
