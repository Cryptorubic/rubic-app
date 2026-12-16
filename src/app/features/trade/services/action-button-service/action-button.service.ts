import { Inject, Injectable, Injector } from '@angular/core';
import { combineLatestWith, debounceTime, map, shareReplay, startWith } from 'rxjs/operators';
import { shareReplayConfig } from '@shared/constants/common/share-replay-config';
import { TRADE_STATUS } from '@shared/models/swaps/trade-status';
import { SwapsStateService } from '@features/trade/services/swaps-state/swaps-state.service';
import { WalletConnectorService } from '@core/services/wallets/wallet-connector-service/wallet-connector.service';
import { TradePageService } from '@features/trade/services/trade-page/trade-page.service';
import { ModalService } from '@core/modals/services/modal.service';
import { TargetNetworkAddressService } from '@features/trade/services/target-network-address-service/target-network-address.service';
import { SelectedTrade } from '@features/trade/models/selected-trade';
import { isDepositTrade } from '@app/core/services/sdk/sdk-legacy/features/on-chain/calculation-manager/common/on-chain-transfer-trade/is-deposit-trade';
import { SwapsFormService } from '../swaps-form/swaps-form.service';
import { SwapFormInput } from '../../models/swap-form-controls';
import { getEmptySwapFormInput } from '@app/features/privacy/utils/empty-swap-form-input';
import { RefreshService } from '@features/trade/services/refresh-service/refresh.service';

type StateOptions = [
  SelectedTrade,
  boolean,
  boolean,
  string,
  boolean,
  boolean,
  string,
  SwapFormInput,
  boolean
];

@Injectable()
export class ActionButtonService {
  public readonly buttonState$ = this.tradeState.tradeState$
    .pipe(
      combineLatestWith([
        this.tradeState.wrongBlockchain$,
        this.tradeState.notEnoughBalance$,
        this.walletConnector.addressChange$,
        this.targetNetworkAddressService.isAddressValid$,
        this.targetNetworkAddressService.isAddressRequired$,
        this.targetNetworkAddressService.address$,
        this.swapsFormService.inputValueDistinct$,
        this.refreshService.quotesExpired$
      ])
    )
    .pipe(
      debounceTime(10),
      startWith(this.getDefaultParams()),
      map((params: StateOptions) => this.getState(...params)),
      shareReplay(shareReplayConfig)
    );

  constructor(
    private readonly tradeState: SwapsStateService,
    private readonly walletConnector: WalletConnectorService,
    private readonly tradePageService: TradePageService,
    private readonly modalService: ModalService,
    @Inject(Injector) private readonly injector: Injector,
    private readonly targetNetworkAddressService: TargetNetworkAddressService,
    private readonly swapsFormService: SwapsFormService,
    private readonly refreshService: RefreshService
  ) {}

  private updateRates(): void {
    this.refreshService.onButtonClick();
  }

  private swap(): void {
    this.tradePageService.setState('preview');
  }

  private deposit(): void {
    this.tradePageService.setState('depositPreview');
  }

  private connectWallet(): void {
    this.modalService.openWalletModal(this.injector).subscribe();
  }

  private getState(
    currentTrade: SelectedTrade,
    wrongBlockchain: boolean,
    notEnoughBalance: boolean,
    address: string,
    isReceiverValid: boolean,
    isAddressRequired: boolean,
    receiverAddress: string,
    formInput: SwapFormInput,
    quotesExpired: boolean
  ): {
    type: 'error' | 'action';
    text: string;
    action: () => void;
  } {
    if (!currentTrade || !currentTrade.trade) {
      if (!formInput.fromToken || !formInput.toToken) {
        return {
          type: 'error',
          text: 'Select tokens',
          action: () => {}
        };
      }
      if (!formInput.fromAmount || formInput.fromAmount?.actualValue.eq(0)) {
        return {
          type: 'error',
          text: 'Enter amount',
          action: () => {}
        };
      }
    }
    if (quotesExpired) {
      return {
        type: 'action',
        text: 'Update rates',
        action: this.updateRates.bind(this)
      };
    }
    const isDeposit = isDepositTrade(currentTrade.trade);

    if (currentTrade.error) {
      return {
        type: 'error',
        text: this.getShortErrorMessage(currentTrade.error.message),
        action: () => {}
      };
    }
    if (isDeposit && !receiverAddress) {
      return {
        type: 'action',
        text: 'Preview swap',
        action: this.deposit.bind(this)
      };
    }
    if (!address && !isDeposit) {
      return {
        type: 'action',
        text: 'Connect wallet',
        action: this.connectWallet.bind(this)
      };
    }
    if (notEnoughBalance && !isDeposit) {
      return {
        type: 'error',
        text: 'Insufficient balance',
        action: () => {}
      };
    }

    if (
      currentTrade.status === TRADE_STATUS.READY_TO_SWAP ||
      currentTrade.status === TRADE_STATUS.READY_TO_APPROVE ||
      (currentTrade.trade && wrongBlockchain)
    ) {
      if (isAddressRequired && !currentTrade.private) {
        const trulyAddress = Boolean(receiverAddress);

        if (isReceiverValid && trulyAddress) {
          if (isDeposit) {
            return {
              type: 'action',
              text: 'Preview swap',
              action: this.deposit.bind(this)
            };
          }
          return {
            type: 'action',
            text: 'Preview swap',
            action: this.swap.bind(this)
          };
        }
        return {
          type: 'error',
          text: 'Enter receiver address',
          action: () => {}
        };
      } else {
        if (!isReceiverValid) {
          return {
            type: 'error',
            text: 'Enter correct receiver address',
            action: () => {}
          };
        }
        return {
          type: 'action',
          text: 'Preview swap',
          action: isDeposit ? this.deposit.bind(this) : this.swap.bind(this)
        };
      }
    }
    if (currentTrade.status === TRADE_STATUS.LOADING) {
      return {
        type: 'error',
        text: 'Calculating',
        action: () => {}
      };
    }
    if (currentTrade.status === TRADE_STATUS.NOT_INITIATED) {
      return {
        type: 'error',
        text: 'Select tokens',
        action: () => {}
      };
    }
    return {
      type: 'error',
      text: 'Trade is not available',
      action: () => {}
    };
  }

  private getShortErrorMessage(errorMessage: string): string {
    if (errorMessage.toLowerCase().includes('trustline not detected'))
      return 'Will be available soon';

    return errorMessage;
  }

  private getDefaultParams(): [
    SelectedTrade,
    boolean,
    boolean,
    string,
    boolean,
    boolean,
    string,
    SwapFormInput,
    boolean
  ] {
    return [null, false, false, '', true, false, '', getEmptySwapFormInput(), false];
  }
}
