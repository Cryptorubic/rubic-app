import { Inject, Injectable, Injector } from '@angular/core';
import {
  BehaviorSubject,
  combineLatest,
  firstValueFrom,
  forkJoin,
  from,
  timer,
  Observable,
  of,
  Subject,
  Subscription
} from 'rxjs';
import {
  catchError,
  combineLatestWith,
  debounceTime,
  distinctUntilChanged,
  exhaustMap,
  filter,
  finalize,
  first,
  map,
  skip,
  startWith,
  switchMap,
  takeWhile,
  tap,
  timeout
} from 'rxjs/operators';
import { SwapsFormService } from '@features/trade/services/swaps-form/swaps-form.service';
import { BalanceToken } from '@shared/models/tokens/balance-token';
import { AssetSelector } from '@shared/models/asset-selector';
import { BLOCKCHAINS } from '@shared/constants/blockchain/ui-blockchains';
import { blockchainColor } from '@shared/constants/blockchain/blockchain-color';
import { SwapsStateService } from '@features/trade/services/swaps-state/swaps-state.service';
import { SwapsControllerService } from '@features/trade/services/swaps-controller/swaps-controller.service';
import { TX_STATUS, TxStatus } from '@cryptorubic/web3';
import { SdkService } from '@core/services/sdk/sdk.service';
import { TransactionState } from '@features/trade/models/transaction-state';
import { WalletConnectorService } from '@core/services/wallets/wallet-connector-service/wallet-connector.service';
import { TradePageService } from '@features/trade/services/trade-page/trade-page.service';
import { UnreadTradesService } from '@core/services/unread-trades-service/unread-trades.service';
import { SettingsService } from '@features/trade/services/settings-service/settings.service';
import { SelectedTrade } from '@features/trade/models/selected-trade';
import { NotificationsService } from '@core/services/notifications/notifications.service';
import { TranslateService } from '@ngx-translate/core';
import {
  mevBotRpcAddresses,
  MevBotSupportedBlockchain,
  mevBotSupportedBlockchains
} from './models/mevbot-data';
import { ErrorsService } from '@app/core/errors/errors.service';
import { FallbackSwapError } from '@app/core/errors/models/provider/fallback-swap-error';
import { CrossChainApiService } from '../cross-chain-routing-api/cross-chain-api.service';
import { ERROR_TYPE } from '@app/core/errors/models/error-type';
import { RubicError } from '@app/core/errors/models/rubic-error';
import { TxRevertedInBlockchainError } from '@app/core/errors/models/common/tx-reverted-in-blockchain.error';
import {
  BLOCKCHAIN_NAME,
  BlockchainName,
  BlockchainsInfo,
  CHAIN_TYPE,
  CrossChainTradeType,
  EvmBlockchainName,
  OnChainTradeType
} from '@cryptorubic/core';
import { CrossChainTrade } from '@app/core/services/sdk/sdk-legacy/features/cross-chain/calculation-manager/providers/common/cross-chain-trade';
import { isAsyncOnChainTradeType } from '@features/trade/constants/async-on-chain-trade-types';
import { SimulationFailedError } from '@app/core/errors/models/common/simulation-failed.error';
import { ModalService } from '@app/core/modals/services/modal.service';
import { TradeInfo } from '../../models/trade-info';
import { transactionStep, TransactionStep } from '../../models/transaction-steps';
import { RateChangeInfo } from '../../models/rate-change-info';
import { UserRejectError } from '@app/core/errors/models/provider/user-reject-error';
import { SwapRetryModalInput } from '../../components/swap-retry-pending-modal/models/swap-retry-modal-input';
import { checkAmountChange } from '../../utils/check-amount-change';
import {
  crossChainTransferTradeSupportedProviders,
  CrossChainTransferTradeType
} from '@app/core/services/sdk/sdk-legacy/features/cross-chain/calculation-manager/providers/common/cross-chain-transfer-trade/constans/transfer-trade-supported-providers';
import { BRIDGE_PROVIDERS } from '../../constants/bridge-providers';

const DST_STATUS_POLLING_INTERVAL_MS = 3_000;

const DST_STATUS_REQUEST_TIMEOUT_MS = 15_000;

@Injectable()
export class PreviewSwapService {
  private readonly _transactionState$ = new BehaviorSubject<TransactionState>({
    step: 'inactive',
    data: {}
  });

  private readonly subscriptions$: Subscription[] = [];

  /*
   * used to change state of preview swap and redirect user back to form onError
   * onDestroy PreviewSwapComponent - it will prevent to unexpected side actions on UI
   */
  private useCallback = false;

  private dstPollingSubscription$: Subscription | null = null;

  /**
   * Source tx hash the destination status polling was started for.
   */
  private dstPollingHash: string | null = null;

  public get transactionState(): TransactionState {
    return this._transactionState$.getValue();
  }

  public readonly transactionState$ = this._transactionState$.asObservable();

  private readonly _selectedTradeState$ = new BehaviorSubject<SelectedTrade | null>(null);

  private readonly _initialSelectedTradeState$ = new BehaviorSubject<SelectedTrade | null>(null);

  public readonly selectedTradeState$ = this._selectedTradeState$.asObservable();

  private readonly _isRetryModalOpen$ = new BehaviorSubject<boolean>(false);

  private _continueSwapTrigger$: Subject<boolean>;

  private _isBackupProviderSelected$ = new BehaviorSubject<boolean>(false);

  private _isRateChanged$ = new BehaviorSubject<boolean>(false);

  private get isRetryModalOpen(): boolean {
    return this._isRetryModalOpen$.getValue();
  }

  private get initialSelectedTradeState(): SelectedTrade | null {
    return this._initialSelectedTradeState$.getValue();
  }

  private set isRetryModalOpen(isOpen: boolean) {
    this._isRetryModalOpen$.next(isOpen);
  }

  private set isBackupProviderSelected(isSelected: boolean) {
    this._isBackupProviderSelected$.next(isSelected);
  }

  private set isRateChanged(isChanged: boolean) {
    this._isRateChanged$.next(isChanged);
  }

  public tradeInfo$: Observable<TradeInfo> = forkJoin([
    this.swapForm.fromToken$.pipe(first()),
    this.swapForm.fromAmount$.pipe(first()),
    this.swapForm.toToken$.pipe(first()),
    this.swapForm.toAmount$.pipe(first())
  ]).pipe(
    map(([fromToken, fromAmount, toToken, toAmount]) => {
      const fromAsset = this.getTokenAsset(fromToken);
      const fromValue = {
        tokenAmount: fromAmount.actualValue,
        fiatAmount:
          fromAmount.actualValue.gt(0) && fromToken.price
            ? fromAmount.actualValue.multipliedBy(fromToken.price || 0).toFixed(2)
            : null
      };

      const toAsset = this.getTokenAsset(toToken);
      const toValue = {
        tokenAmount: toAmount,
        fiatAmount:
          toAmount.gt(0) && toToken.price
            ? toAmount.multipliedBy(toToken.price || 0).toFixed(2)
            : null
      };

      return { fromAsset, fromValue, toAsset, toValue };
    })
  );

  constructor(
    private readonly swapsStateService: SwapsStateService,
    private readonly swapForm: SwapsFormService,
    private readonly swapsControllerService: SwapsControllerService,
    private readonly sdkService: SdkService,
    private readonly walletConnectorService: WalletConnectorService,
    private readonly tradePageService: TradePageService,
    private readonly recentTradesStoreService: UnreadTradesService,
    private readonly settingsService: SettingsService,
    private readonly notificationsService: NotificationsService,
    private readonly translateService: TranslateService,
    private readonly errorService: ErrorsService,
    private readonly ccrApiService: CrossChainApiService,
    private readonly modalService: ModalService,
    @Inject(Injector) private readonly injector: Injector
  ) {}

  private getTokenAsset(token: BalanceToken): AssetSelector {
    const blockchain = BLOCKCHAINS[token.blockchain];
    const color = blockchainColor[token.blockchain];

    return {
      secondImage: blockchain.img,
      secondLabel: blockchain.name,
      mainImage: token.image,
      mainLabel: token.symbol,
      secondColor: color
    };
  }

  public setNextTxState(state: TransactionState): void {
    this._transactionState$.next(state);
  }

  public async requestTxSign(): Promise<void> {
    const tradeState = await firstValueFrom(this.selectedTradeState$);
    if (tradeState.needAuthWallet) {
      this.startAuthWallet();
    } else if (tradeState.needApprove) {
      this.startApprove();
    } else {
      this.startSwap();
    }
  }

  public startSwap(): void {
    this.setNextTxState({ step: 'swapRequest', data: this.transactionState.data });
  }

  public startAuthWallet(): void {
    this.setNextTxState({ step: 'authWalletPending', data: this.transactionState.data });
  }

  public startApprove(): void {
    this.setNextTxState({ step: 'approvePending', data: this.transactionState.data });
  }

  public backToForm(): void {
    this.continueBackupSwap(false);

    this.swapsStateService.resetBackupTrades();
    this.tradePageService.setState('form');
  }

  public handleTrustline(): void {
    const currState = this.transactionState;

    const nextState: TransactionState = {
      ...currState,
      data: {
        ...currState.data,
        needTrustlineOptions: {
          needTrustlineAfterSwap: false,
          needTrustlineBeforeSwap: false
        }
      },
      ...(currState.data.needTrustlineOptions?.needTrustlineAfterSwap && {
        step: transactionStep.trustlineReady
      })
    };
    this.setNextTxState(nextState);
  }

  public activatePage(): void {
    this.resetTransactionState();
    this.subscribeOnNetworkChange();
    this.subscribeOnAddressChange();
    this.subscribeOnSelectedTradeChange();
    this.subscribeOnValidation();
    this.handleTransactionState();
    this.handleRetryModal();
  }

  public activateDepositPage(): void {
    this.resetTransactionState();
    this.subscribeOnDepositValidation();
  }

  public deactivatePage(): void {
    this.stopDstTxStatusPolling();
    this.subscriptions$.forEach(sub => sub?.unsubscribe());
    this.subscriptions$.length = 0;
    this.useCallback = false;
    this._selectedTradeState$.next(null);
  }

  private handleRetryModal(): void {
    const retryModalSubscription$ = this._isRetryModalOpen$
      .pipe(
        skip(1),
        distinctUntilChanged(),
        switchMap(isOpen => {
          if (isOpen) {
            this.isRateChanged = false;
            const swapRetryModalInput$ = this.getSwapRetryModalInput();

            return this.modalService
              .openSwapRetryPendingModal(swapRetryModalInput$, this.injector)
              .pipe(map(() => of(true)));
          }
          return of(false);
        }),
        tap(isManualClose$ => {
          this.modalService.closeSwapRetryModal();
          if (isManualClose$) {
            this.backToForm();
          }
        })
      )
      .subscribe();

    this.subscriptions$.push(retryModalSubscription$);
  }

  public continueBackupSwap(allowedToContinue: boolean): void {
    this._continueSwapTrigger$?.next(allowedToContinue);
  }

  private handleTransactionState(): void {
    let retriesCount: number = 0;
    const transactionStateSubscription$ = this.transactionState$
      .pipe(
        filter(state => state.step !== 'inactive'),
        combineLatestWith(this.selectedTradeState$),
        distinctUntilChanged(([prevTxState, prevTradeState], [nextTxState, nextTradeState]) => {
          return (
            prevTxState.step === nextTxState.step &&
            prevTxState.level === nextTxState.level &&
            prevTradeState.tradeType === nextTradeState.tradeType
          );
        }),
        debounceTime(10),
        switchMap(([txState, tradeState]) => {
          retriesCount = txState.level ? retriesCount : 0;
          if (txState.step === 'approvePending') {
            return this.handleApprove(tradeState);
          }
          if (txState.step === 'authWalletPending') {
            return this.handleAuthMessage(tradeState);
          }
          if (txState.step === 'swapRequest') {
            return this.makeSwapRequest(tradeState, txState.step);
          }
          if (txState.step === 'swapRetry' && txState.level !== retriesCount) {
            retriesCount = txState.level;
            return this.tryRetrySwap(tradeState, txState.step);
          }

          if (txState.step === 'trustlineReady') {
            this.setNextTxState({
              step: 'destinationPending',
              data: { ...this.transactionState.data }
            });
          }

          return of(null);
        })
      )
      .subscribe();

    this.subscriptions$.push(transactionStateSubscription$);
  }

  public initDstTxStatusPolling(
    srcHash: string,
    toBlockchain: BlockchainName,
    needTrustlineAfterSwap: boolean = false
  ): void {
    if (this.dstPollingHash === srcHash) {
      return;
    }
    this.stopDstTxStatusPolling();
    this.dstPollingHash = srcHash;

    let srcTxStatus: TxStatus | undefined;

    const pollingSubscription$ = timer(0, DST_STATUS_POLLING_INTERVAL_MS)
      .pipe(
        exhaustMap(() =>
          this.selectedTradeState$.pipe(
            first(),
            switchMap(tradeState => {
              const trade = tradeState.trade as CrossChainTrade;

              return from(
                this.sdkService.crossChainStatusManager.getCrossChainStatusExtended(
                  trade.rubicId,
                  trade.usesSignedOrder ? undefined : srcHash,
                  trade.from.blockchain,
                  {
                    knownSrcStatus: srcTxStatus,
                    // Blockcypher is rate-limited, source status is checked by the signer
                    skipSrcCheck: trade.from.blockchain === BLOCKCHAIN_NAME.BITCOIN
                  }
                )
              ).pipe(
                timeout(DST_STATUS_REQUEST_TIMEOUT_MS),
                catchError(() => {
                  return of({
                    srcTxStatus: srcTxStatus ?? TX_STATUS.PENDING,
                    dstTxStatus: TX_STATUS.PENDING,
                    dstTxHash: null
                  });
                })
              );
            })
          )
        ),
        tap(crossChainStatus => {
          if (crossChainStatus.srcTxStatus === TX_STATUS.SUCCESS) {
            srcTxStatus = TX_STATUS.SUCCESS;
            if (
              this.transactionState.step === transactionStep.sourcePending &&
              !needTrustlineAfterSwap
            ) {
              this.setNextTxState({
                step: 'destinationPending',
                data: { ...this.transactionState.data }
              });
            }
          }
        }),
        tap(crossChainStatus => {
          if (
            crossChainStatus.dstTxStatus === TX_STATUS.WAITING_FOR_TRUSTLINE &&
            this.transactionState.step !== transactionStep.trustlineReady
          ) {
            this.setNextTxState({
              step: 'trustlinePending',
              data: { ...this.transactionState.data }
            });
          }
          if (crossChainStatus.dstTxStatus === TX_STATUS.SUCCESS) {
            this.setNextTxState({
              step: 'success',
              data: {
                hash: crossChainStatus.dstTxHash,
                toBlockchain
              }
            });
          } else if (crossChainStatus.dstTxStatus === TX_STATUS.FALLBACK) {
            if (crossChainStatus.dstTxHash) {
              this.setNextTxState({
                step: 'success',
                data: {
                  hash: crossChainStatus.dstTxHash,
                  toBlockchain
                }
              });
            } else {
              this.setNextTxState({ step: 'error', data: this.transactionState.data });
            }
            this.errorService.catch(new FallbackSwapError());
            if (crossChainStatus.extraInfo?.mesonSwapId) {
              this.ccrApiService.sendMesonSwapId(crossChainStatus, srcHash);
            }
          } else if (
            crossChainStatus.dstTxStatus === TX_STATUS.FAIL ||
            crossChainStatus.dstTxStatus === TX_STATUS.WAITING_FOR_REFUND_TRUSTLINE
          ) {
            this.setNextTxState({ step: 'error', data: this.transactionState.data });
          }
        }),
        takeWhile(
          crossChainStatus =>
            crossChainStatus.dstTxStatus === TX_STATUS.PENDING ||
            crossChainStatus.dstTxStatus === TX_STATUS.WAITING_FOR_TRUSTLINE
        )
      )
      .subscribe();
    this.dstPollingSubscription$ = pollingSubscription$;
    this.subscriptions$.push(pollingSubscription$);
  }

  private stopDstTxStatusPolling(): void {
    this.dstPollingSubscription$?.unsubscribe();
    this.dstPollingSubscription$ = null;
    this.dstPollingHash = null;
  }

  private isSrcConfirmedByPolling(txHash: string | undefined): boolean {
    const confirmedSteps: TransactionStep[] = [
      transactionStep.destinationPending,
      transactionStep.trustlinePending,
      transactionStep.success
    ];
    return (
      !!txHash &&
      this.dstPollingHash === txHash &&
      confirmedSteps.includes(this.transactionState.step)
    );
  }

  private subscribeOnNetworkChange(): void {
    const networkChangeSubscription$ = this.walletConnectorService.networkChange$.subscribe(
      network => this.checkNetwork(network)
    );
    this.subscriptions$.push(networkChangeSubscription$);
  }

  private subscribeOnAddressChange(): void {
    const addressChangeSubscription$ = this.walletConnectorService.addressChange$.subscribe(
      address => this.checkAddress(address)
    );
    this.subscriptions$.push(addressChangeSubscription$);
  }

  public subscribeOnSelectedTradeChange(): void {
    const tradeStateChangeSubscription$ = this._selectedTradeState$
      .pipe(tap(trade => this.showSmartAccountHintIfNeeded(trade)))
      .subscribe();

    this.subscriptions$.push(tradeStateChangeSubscription$);
  }

  private showSmartAccountHintIfNeeded(trade: SelectedTrade): void {
    const fromChainType = BlockchainsInfo.getChainType(
      trade?.trade?.from.blockchain as BlockchainName
    );
    const isFromEvm = fromChainType === CHAIN_TYPE.EVM;
    const shouldShowHint =
      trade?.tradeType &&
      crossChainTransferTradeSupportedProviders.indexOf(
        trade?.tradeType as CrossChainTransferTradeType
      ) > -1 &&
      isFromEvm;
    if (!shouldShowHint) return;

    const msg = `If you are using a smart account, please be aware that ${this.getProviderName(
      trade?.tradeType
    )} may not recognise your transaction correctly. You can choose another best option.`;
    this.notificationsService.showInfo(msg);
  }

  private getProviderName(tradeType: CrossChainTradeType | OnChainTradeType): string {
    const provider = BRIDGE_PROVIDERS[tradeType as CrossChainTradeType];
    return provider.name || 'unknown';
  }

  private checkAddress(address: string = this.walletConnectorService.address): void {
    const state = this._transactionState$.getValue();
    state.data.activeWallet = Boolean(address);
    this.setNextTxState(state);
  }

  private checkNetwork(network: BlockchainName = this.walletConnectorService.network): void {
    const selectedTrade = this._selectedTradeState$.value;
    const tokenBlockchain = selectedTrade?.trade?.from?.blockchain;
    const state = this._transactionState$.getValue();
    state.data.wrongNetwork = Boolean(tokenBlockchain) && network !== tokenBlockchain;
    this.setNextTxState(state);
  }

  private checkTrustline(): void {
    const selectedTrade = this._selectedTradeState$.value;
    const state = this._transactionState$.getValue();
    state.data.needTrustlineOptions = selectedTrade.needTrustlineOptions;
    this.setNextTxState(state);
  }

  private async loadRpcParams(useCustomRpc: boolean): Promise<boolean> {
    const tradeState = await firstValueFrom(this.selectedTradeState$);
    const fromBlockchain = tradeState.trade.from.blockchain as EvmBlockchainName;
    const isMevBotSupported = mevBotSupportedBlockchains.some(
      mevBotChain => mevBotChain === fromBlockchain
    );

    if (useCustomRpc && isMevBotSupported) {
      const rpc = mevBotRpcAddresses[fromBlockchain as MevBotSupportedBlockchain];

      try {
        await this.walletConnectorService.addChain(fromBlockchain, rpc);
        return true;
      } catch {
        return false;
      }
    }

    return true;
  }

  public setSelectedProvider(): void {
    this.swapsStateService.setBackupsForTrade(this.swapsStateService.tradeState);
    this._selectedTradeState$.next(this.swapsStateService.tradeState);
  }

  public tryRetrySwap(prevState: SelectedTrade, txStep: TransactionStep): Observable<void> {
    this.swapsStateService.updateBackups(prevState);
    const backupTrade = this.swapsStateService.selectNextBackupTrade();

    if (backupTrade) {
      this.isRetryModalOpen = true;
      this._selectedTradeState$.next(backupTrade);
      return this.makeSwapRequest(backupTrade, txStep);
    } else {
      this.closeRetryModal();
      return this.modalService
        .openAllSwapBackupsFailedModal()
        .pipe(finalize(() => this.backToForm()));
    }
  }

  public closeRetryModal(): void {
    if (this.isRetryModalOpen) {
      this.isRetryModalOpen = false;
    }
  }

  private async checkBackupProviderRate(tradeState: SelectedTrade): Promise<boolean> {
    const oldWeiAmount = this.initialSelectedTradeState.trade.to.weiAmount;
    const newWeiAmount = tradeState.trade.to.weiAmount;
    const isRateChanged = checkAmountChange(newWeiAmount, oldWeiAmount);

    if (isRateChanged) {
      this.isRateChanged = true;
      const rateChangeInfo = {
        oldAmount: this.initialSelectedTradeState.trade.to.tokenAmount,
        newAmount: tradeState.trade.to.tokenAmount,
        tokenSymbol: tradeState.trade.to.symbol
      };

      return await this.modalService.openSwapRetryProviderSelectModal(
        tradeState,
        this.tradeInfo$,
        rateChangeInfo,
        this.injector
      );
    }

    return true;
  }

  private getSwapRetryModalInput(): Observable<SwapRetryModalInput> {
    const initialBackupsCount = this.swapsStateService.backupTrades.length;

    return combineLatest([
      this.swapsStateService.backupTradesCount$,
      this._isBackupProviderSelected$,
      this._isRateChanged$,
      this._selectedTradeState$
    ]).pipe(
      map(([backupTradesCount, isBackupProviderSelected, isRateChanged, selectedTradeState]) => {
        return {
          initialBackupsCount,
          backupTradesCount,
          isBackupProviderSelected,
          isRateChanged,
          selectedTradeState
        };
      })
    );
  }

  private async catchSwitchCancel(): Promise<void> {
    const warningText = this.translateService.instant('notifications.cancelRpcSwitch');
    this.notificationsService.show(warningText, {
      appearance: 'warning',
      autoClose: 5000,
      data: null
    });
    this.resetTransactionState();
  }

  private makeSwapRequest(tradeState: SelectedTrade, txStep: TransactionStep): Observable<void> {
    let txHash: string;
    this.useCallback = true;
    const useMevProtection =
      tradeState.trade.from.blockchain === tradeState.trade.to.blockchain
        ? this.settingsService.instantTradeValue.useMevBotProtection
        : this.settingsService.crossChainRoutingValue.useMevBotProtection;

    if (txStep === 'swapRequest') {
      this._initialSelectedTradeState$.next(tradeState);
    }

    return from(this.loadRpcParams(useMevProtection)).pipe(
      debounceTime(50),
      switchMap(rpcChanged => {
        const isSwapRetry = txStep === 'swapRetry';
        return rpcChanged
          ? this.swapsControllerService.swap(tradeState, !isSwapRetry, {
              onHash: (hash: string) => {
                if (this.useCallback) {
                  this.closeRetryModal();
                  txHash = hash;
                  this.setNextTxState({
                    step: 'sourcePending',
                    data: { ...this.transactionState.data }
                  });

                  const trade = tradeState.trade;
                  if (
                    trade instanceof CrossChainTrade &&
                    !trade.usesSignedOrder &&
                    !tradeState.needTrustlineOptions?.needTrustlineAfterSwap
                  ) {
                    this.initDstTxStatusPolling(hash, trade.to.blockchain);
                  }
                }
              },
              onSwap: () => {
                // @TODO Refactor
                if (this.useCallback) {
                  this.closeRetryModal();
                  const isAsyncOnChain = isAsyncOnChainTradeType(tradeState.trade.type);

                  if (tradeState.trade instanceof CrossChainTrade || isAsyncOnChain) {
                    const needTrustlineAfterSwap =
                      tradeState.needTrustlineOptions?.needTrustlineAfterSwap;
                    const isPollingStarted = !!txHash && this.dstPollingHash === txHash;
                    if (
                      !needTrustlineAfterSwap &&
                      (!isPollingStarted ||
                        this.transactionState.step === transactionStep.sourcePending)
                    ) {
                      this.setNextTxState({
                        step: 'destinationPending',
                        data: { ...this.transactionState.data }
                      });
                    }

                    this.initDstTxStatusPolling(
                      txHash,
                      tradeState.trade.to.blockchain,
                      needTrustlineAfterSwap
                    );
                  } else {
                    this.setNextTxState({
                      step: 'success',
                      data: {
                        hash: txHash,
                        toBlockchain: tradeState.trade.to.blockchain
                      }
                    });
                  }
                }

                this.recentTradesStoreService.updateUnreadTrades();
              },
              shouldIgnoreError: () => this.useCallback && this.isSrcConfirmedByPolling(txHash),
              onError: (err: RubicError<ERROR_TYPE> | null) => {
                if (this.useCallback) {
                  this.stopDstTxStatusPolling();
                  if (err instanceof SimulationFailedError) {
                    this.setNextTxState({
                      step: 'swapRetry',
                      data: this.transactionState.data,
                      level: (this.transactionState.level ?? 0) + 1
                    });
                  } else if (err instanceof TxRevertedInBlockchainError) {
                    this.closeRetryModal();
                    this.setNextTxState({ step: 'error', data: this.transactionState.data });
                  } else if (!(err instanceof UserRejectError && !err.showAlert)) {
                    this.closeRetryModal();
                    this.setNextTxState({ step: 'inactive', data: {} });
                    this.tradePageService.setState('form');
                  }
                }
              },
              onSimulationSuccess: async () => {
                if (txStep === 'swapRequest') return true;

                this._continueSwapTrigger$ = new Subject();
                this.isBackupProviderSelected = true;

                try {
                  let allowedToContinue = await this.checkBackupProviderRate(tradeState);

                  if (!allowedToContinue) {
                    this.backToForm();
                    return false;
                  }

                  allowedToContinue = await firstValueFrom(this._continueSwapTrigger$);
                  return allowedToContinue;
                } finally {
                  this.closeRetryModal();
                  this.isBackupProviderSelected = false;
                }
              },
              onRateChange: (rateChangeInfo: RateChangeInfo) => {
                this.isRateChanged = true;
                return firstValueFrom(this.modalService.openRateChangedModal(rateChangeInfo));
              }
            })
          : this.catchSwitchCancel();
      })
    );
  }

  private handleApprove(tradeState: SelectedTrade): Promise<void> {
    this.useCallback = true;
    return this.swapsControllerService.approve(tradeState, {
      onSwap: () => {
        if (this.useCallback) {
          this.startSwap();
        }
      },
      onError: () => {
        if (this.useCallback) {
          this.setNextTxState({
            step: 'approveReady',
            data: this.transactionState.data
          });
        }
      }
    });
  }

  private handleAuthMessage(tradeState: SelectedTrade): Promise<void> {
    this.useCallback = true;
    return this.swapsControllerService.authWallet(tradeState, {
      onSwap: () => {
        if (this.useCallback) {
          this.startSwap();
        }
      },
      onError: () => {
        if (this.useCallback) {
          this.setNextTxState({
            step: 'authWalletReady',
            data: this.transactionState.data
          });
        }
      }
    });
  }

  private subscribeOnValidation(): void {
    const validationSubscription$ = this.selectedTradeState$.pipe(startWith()).subscribe(() => {
      this.checkAddress();
      this.checkNetwork();
      this.checkTrustline();
    });
    this.subscriptions$.push(validationSubscription$);
  }

  private subscribeOnDepositValidation(): void {
    const validationSubscription$ = this.selectedTradeState$.pipe(startWith()).subscribe(() => {
      this.checkTrustline();
    });
    this.subscriptions$.push(validationSubscription$);
  }

  private resetTransactionState(): void {
    this.setNextTxState({ step: 'idle', data: {} });
  }
}
