import {
  BLOCKCHAIN_NAME,
  BlockchainName,
  ErrorInterface,
  PriceTokenAmount,
  QuoteRequestInterface,
  QuoteResponseInterface,
  SwapRequestInterface
} from '@cryptorubic/core';
import BigNumber from 'bignumber.js';
import { EncodeTransactionOptions } from '../../../../common/models/encode-transaction-options';
import { SwapTransactionOptions } from '../../../../common/models/swap-transaction-options';
import { isAddressCorrect } from '../../../../common/utils/check-address';
import { CrossChainTradeType } from '../../models/cross-chain-trade-type';
import { BridgeType } from './models/bridge-type';
import { FeeInfo } from './models/fee-info';
import { OnChainSubtype } from './models/on-chain-subtype';
import { RubicStep } from './models/rubicStep';
import { TradeInfo } from './models/trade-info';
import { TransferSwapRequestInterface } from '../../../../ws-api/chains/transfer-trade/models/transfer-swap-request-interface';
import { SwapResponseInterface } from '../../../../ws-api/models/swap-response-interface';
import { SdkLegacyService } from '@app/core/services/sdk/sdk-legacy/sdk-legacy.service';
import {
  AbstractAdapter,
  BasicSendTransactionOptions,
  RubicSdkError,
  TradeExpiredError,
  UpdatedRatesError,
  WalletNotConnectedError,
  WrongFromAddressError,
  WrongReceiverAddressError
} from '@cryptorubic/web3';
import { HttpClient } from '@angular/common/http';
import { RubicApiService } from '@app/core/services/sdk/sdk-legacy/rubic-api/rubic-api.service';
import { RubicAny } from '@app/shared/models/utility-types/rubic-any';
import {
  sanitizePrivateSwapBody,
  sanitizeSwapBody
} from '../../../../common/utils/sanitize-swap-request';

/**
 * Abstract class for all cross-chain providers' trades.
 */
export abstract class CrossChainTrade<T = unknown> {
  protected lastTransactionConfig: T | null = null;

  protected _exchangeId: string | undefined;

  public get exchangeId(): string | undefined {
    return this._exchangeId;
  }

  protected _lastTo: PriceTokenAmount | null = null;

  /*
   * use to check latest recalculated output-token amount
   */
  public get lastTo(): PriceTokenAmount {
    if (!this._lastTo) {
      throw new RubicSdkError('_lastTo field is unavailable before swap() method call.');
    }
    return this._lastTo;
  }

  /**
   * Type of calculated cross-chain trade.
   */
  public abstract readonly type: CrossChainTradeType;

  /**
   * Token to sell with input amount.
   */
  public abstract readonly from: PriceTokenAmount;

  /**
   * Token to get with output amount.
   */
  public abstract readonly to: PriceTokenAmount;

  /**
   * Minimum amount of output token user will get in Eth units.
   */
  public abstract readonly toTokenAmountMin: BigNumber;

  /**
   * Swap fee information.
   */
  public abstract readonly feeInfo: FeeInfo;

  /**
   * Contains on-chain providers' type used in route.
   */
  public abstract readonly onChainSubtype: OnChainSubtype;

  /**
   * @deprecated
   * Contains bridge provider's type used in route.
   */
  public abstract readonly bridgeType: BridgeType;

  /**
   * True, if provider is aggregator.
   */
  public abstract readonly isAggregator: boolean;

  /**
   * Promotions array.
   */
  public promotions: string[] = [];

  public readonly contractSpender: string;

  protected get httpClient(): HttpClient {
    return this.sdkLegacyService.httpClient;
  }

  protected get chainAdapter(): AbstractAdapter<RubicAny, RubicAny, BlockchainName, {}, {}> {
    return this.sdkLegacyService.adaptersFactoryService.getAdapter(
      this.from.blockchain as RubicAny
    );
  }

  protected get walletAddress(): string {
    return this._apiFromAddress ?? this.chainAdapter.signer.walletAddress;
  }

  public get networkFee(): BigNumber {
    return new BigNumber(this.feeInfo.rubicProxy?.fixedFee?.amount || 0).plus(
      this.feeInfo.provider?.cryptoFee?.amount || 0
    );
  }

  public get platformFee(): BigNumber {
    return new BigNumber(this.feeInfo.rubicProxy?.platformFee?.percent || 0).plus(
      this.feeInfo.provider?.platformFee?.percent || 0
    );
  }

  protected get amountToCheck(): string {
    return this.to.stringWeiAmount;
  }

  public get needAuthWallet(): boolean {
    return false;
  }

  /**
   * True, if user signs an order instead of sending a transaction, so there is no source tx hash.
   */
  public get usesSignedOrder(): boolean {
    return false;
  }

  private _apiFromAddress: string | null = null;

  public set apiFromAddress(value: string | null) {
    this._apiFromAddress = value;
  }

  private _rubicId: string;

  public get rubicId(): string {
    return this._rubicId;
  }

  public readonly useProxy: boolean;

  public lastSwapResponse: SwapResponseInterface<T> | null = null;

  public readonly warnings: ErrorInterface[];

  public get integratorAddress(): string | undefined {
    return this.apiQuote.integratorAddress;
  }

  protected constructor(
    protected readonly providerAddress: string,
    protected readonly routePath: RubicStep[],
    protected readonly apiQuote: QuoteRequestInterface,
    protected readonly apiResponse: QuoteResponseInterface,
    protected readonly sdkLegacyService: SdkLegacyService,
    protected readonly rubicApiService: RubicApiService
  ) {
    this.useProxy = apiResponse.useRubicContract;
    this.contractSpender = apiResponse.transaction.approvalAddress || '';
    this._rubicId = apiResponse.id;
    this.warnings = apiResponse.warnings;
  }

  /**
   * Returns true, if allowance is not enough.
   */
  public async needApprove(): Promise<boolean> {
    return false;
  }

  /**
   * Sends approve transaction with connected wallet.
   * @param options Transaction options.
   * @param checkNeedApprove If true, first allowance is checked.
   * @param amount Amount of tokens in approval window in spending cap field
   */
  public async approve(
    _options: BasicSendTransactionOptions,
    _checkNeedApprove: boolean,
    _amount: BigNumber
  ): Promise<string> {
    return undefined;
  }

  /**
   * Sends swap transaction with connected wallet.
   * If user has not enough allowance, then approve transaction will be called first.
   *
   * @example
   * ```ts
   * const onConfirm = (hash: string) => console.log(hash);
   * const receipt = await trade.swap({ onConfirm });
   * ```
   *
   * @param options Transaction options.
   */
  public abstract swap(options?: SwapTransactionOptions): Promise<string | never>;

  /**
   * Builds transaction config, with encoded data.
   * @param options Encode transaction options.
   */
  public abstract encode(options: EncodeTransactionOptions): Promise<unknown>;

  public abstract authWallet(): Promise<string>;

  protected checkAmountChange(newWeiAmount: string, oldWeiAmount: string): void {
    const oldAmount = new BigNumber(oldWeiAmount);
    const newAmount = new BigNumber(newWeiAmount);
    const changePercent = 0.5;
    const acceptablePercentPriceChange = new BigNumber(changePercent).dividedBy(100);

    const amountPlusPercent = oldAmount.multipliedBy(acceptablePercentPriceChange.plus(1));
    const amountMinusPercent = oldAmount.multipliedBy(
      new BigNumber(1).minus(acceptablePercentPriceChange)
    );

    const shouldThrowError = newAmount.lt(amountMinusPercent) || newAmount.gt(amountPlusPercent);

    if (shouldThrowError) {
      throw new UpdatedRatesError(oldWeiAmount, newWeiAmount);
    }
  }

  protected async checkTradeErrors(): Promise<void | never> {
    this.checkWalletConnected();
    await Promise.all([
      this.checkBlockchainCorrect(),
      this.checkUserBalance(),
      this.checkBlockchainRequirements()
    ]);
  }

  protected checkWalletConnected(): never | void {
    if (!this.walletAddress) {
      throw new WalletNotConnectedError();
    }
  }

  public async checkBlockchainRequirements(): Promise<boolean> {
    if (this.to.blockchain === BLOCKCHAIN_NAME.SEI && !this.to.isNative && this.walletAddress) {
      const web3 = this.sdkLegacyService.adaptersFactoryService.getAdapter(BLOCKCHAIN_NAME.SEI);
      const transactionCount = await web3.getTransactionCount(this.walletAddress);
      const balance = await web3.getBalance(this.walletAddress, this.to.address);
      if (new BigNumber(balance).eq(0) && transactionCount === 0) {
        return true;
      }
    }
    return false;
  }

  protected async checkBlockchainCorrect(): Promise<void | never> {
    await this.chainAdapter.signer.checkBlockchainCorrect(this.from.blockchain);
  }

  protected async checkUserBalance(): Promise<void | never> {
    await this.chainAdapter.checkBalance(this.from, this.from.tokenAmount, this.walletAddress);
  }

  protected async checkFromAddress(
    fromAddress: string | undefined,
    isRequired = false,
    crossChainType?: CrossChainTradeType
  ): Promise<void | never> {
    if (!fromAddress) {
      if (isRequired) {
        throw new RubicSdkError(`'fromAddress' is required option`);
      }
      return;
    }
    const isAddressCorrectValue = await isAddressCorrect(
      fromAddress,
      this.from.blockchain,
      this.sdkLegacyService.httpClient,
      crossChainType
    );
    if (!isAddressCorrectValue) {
      throw new WrongFromAddressError();
    }
  }

  protected async checkReceiverAddress(
    receiverAddress: string | undefined,
    isRequired = false,
    crossChainType?: CrossChainTradeType
  ): Promise<void | never> {
    if (!receiverAddress) {
      if (isRequired) {
        throw new RubicSdkError(`'receiverAddress' is required option`);
      }
      return;
    }
    const isAddressCorrectValue = await isAddressCorrect(
      receiverAddress,
      this.to.blockchain,
      this.sdkLegacyService.httpClient,
      crossChainType
    );
    if (!isAddressCorrectValue) {
      throw new WrongReceiverAddressError();
    }
  }

  public getUsdPrice(providerFeeToken?: BigNumber): BigNumber {
    let feeSum = new BigNumber(0);
    const providerFee = this.feeInfo.provider?.cryptoFee;
    if (providerFee) {
      feeSum = feeSum.plus(
        providerFee.amount.multipliedBy(providerFeeToken || providerFee.token.price)
      );
    }

    return this.to.price.multipliedBy(this.to.tokenAmount).minus(feeSum);
  }

  public abstract getTradeInfo(): TradeInfo;

  protected abstract getTransactionConfigAndAmount(
    testMode?: boolean,
    receiverAddress?: string,
    refundAddress?: string
  ): Promise<{ config: T; amount: string }>;

  protected async setTransactionConfig(
    skipAmountChangeCheck: boolean,
    useCacheData: boolean,
    testMode?: boolean,
    receiverAddress?: string,
    refundAddress?: string
  ): Promise<T> {
    if (this.lastTransactionConfig && useCacheData) {
      return this.lastTransactionConfig;
    }

    const { config, amount } = await this.getTransactionConfigAndAmount(
      testMode,
      receiverAddress,
      refundAddress
    );

    this._lastTo = this.to.clone({ weiAmount: new BigNumber(amount) });
    this.lastTransactionConfig = config;

    setTimeout(() => {
      this.lastTransactionConfig = null;
    }, 15_000);

    if (!skipAmountChangeCheck) {
      this.checkAmountChange(amount, this.amountToCheck);
    }
    return config;
  }

  protected async fetchSwapData<Data>(
    body: SwapRequestInterface | TransferSwapRequestInterface
  ): Promise<SwapResponseInterface<Data>> {
    try {
      const sanitizedBody = sanitizeSwapBody(body);
      const res = await this.rubicApiService.fetchSwapData<Data>(sanitizedBody);
      this.lastSwapResponse = res as RubicAny;
      return res;
    } catch (err) {
      if (err instanceof TradeExpiredError) {
        return this.refetchTrade<Data>(body);
      }

      throw err;
    }
  }

  protected async fetchSwapDepositData<Data>(
    body: TransferSwapRequestInterface
  ): Promise<SwapResponseInterface<Data>> {
    try {
      const sanitizedBody = sanitizeSwapBody(body);
      const res = await this.rubicApiService.fetchSwapDepositData<Data>(sanitizedBody);
      this.lastSwapResponse = res as RubicAny;
      return res;
    } catch (err) {
      if (err instanceof TradeExpiredError) {
        return this.refetchTrade<Data>(body);
      }

      throw err;
    }
  }

  protected async fetchSwapPrivateData<Data>(
    body: TransferSwapRequestInterface
  ): Promise<SwapResponseInterface<Data>> {
    try {
      const sanitizedBody = sanitizePrivateSwapBody(body);
      const res = await this.rubicApiService.fetchSwapPrivateTrade<Data>(sanitizedBody);
      this.lastSwapResponse = res as RubicAny;
      return res;
    } catch (err) {
      if (err instanceof TradeExpiredError) {
        return this.refetchTrade<Data>(body);
      }

      throw err;
    }
  }

  private async refetchTrade<Data>(
    body: SwapRequestInterface | TransferSwapRequestInterface
  ): Promise<SwapResponseInterface<Data>> {
    const sanitizedBody = sanitizeSwapBody(body);
    const res = await this.rubicApiService.fetchBestSwapData<Data>({
      ...sanitizedBody,
      preferredProvider: this.type
    });
    this.lastSwapResponse = res as RubicAny;
    this._rubicId = res.quote.id;
    return res;
  }

  public clone(): CrossChainTrade {
    return { ...this };
  }
}
