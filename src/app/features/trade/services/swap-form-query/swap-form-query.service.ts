import { Injectable } from '@angular/core';
import { QueryParamsService } from '@core/services/query-params/query-params.service';
import { catchError, distinctUntilChanged, first, map, switchMap } from 'rxjs/operators';
import { BehaviorSubject, forkJoin, from, Observable, of } from 'rxjs';
import { BlockchainName, BlockchainsInfo, CHAIN_TYPE } from '@cryptorubic/core';
import BigNumber from 'bignumber.js';
import { QueryParams } from '@core/services/query-params/models/query-params';
import { List } from 'immutable';
import { BalanceToken } from '@shared/models/tokens/balance-token';
import { compareAddresses, compareObjects, switchIif } from '@shared/utils/utils';
import { GoogleTagManagerService } from '@core/services/google-tag-manager/google-tag-manager.service';
import { WalletConnectorService } from '@core/services/wallets/wallet-connector-service/wallet-connector.service';
import { SwapsFormService } from '@features/trade/services/swaps-form/swaps-form.service';
import { tuiIsPresent } from '@taiga-ui/cdk';
import { EvmAdapter, Web3Pure } from '@cryptorubic/web3';
import { TokensFacadeService } from '@core/services/tokens/tokens-facade.service';
import { AssetListType } from '@features/trade/models/asset';
import { FormsTogglerService } from '@features/trade/services/forms-toggler/forms-toggler.service';
import { MAIN_FORM_TYPE } from '@features/trade/services/forms-toggler/models';
import { isBlockedToken } from '@shared/utils/is-blocked-token';

@Injectable()
export class SwapFormQueryService {
  private readonly _initialLoading$ = new BehaviorSubject<boolean>(true);

  public readonly initialLoading$ = this._initialLoading$.asObservable();

  public get initialLoading(): boolean {
    return this._initialLoading$.getValue();
  }

  constructor(
    private readonly queryParamsService: QueryParamsService,
    private readonly swapsFormService: SwapsFormService,
    private readonly gtmService: GoogleTagManagerService,
    private readonly walletConnectorService: WalletConnectorService,
    private readonly tokensFacade: TokensFacadeService,
    private readonly formsTogglerService: FormsTogglerService
  ) {
    this.subscribeOnSwapForm();
    this.subscribeOnQueryParams();
  }

  private subscribeOnSwapForm(): void {
    this.swapsFormService.inputValue$
      .pipe(distinctUntilChanged((prev, curr) => compareObjects(prev, curr)))
      .subscribe(inputValue => {
        const isTransfer = this.formsTogglerService.isTransferMode;
        const toToken = isTransfer ? inputValue.fromToken : inputValue.toToken;
        const toBlockchain = isTransfer ? inputValue.fromBlockchain : inputValue.toBlockchain;

        this.queryParamsService.patchQueryParams({
          ...(inputValue.fromToken?.symbol && { from: inputValue.fromToken.symbol }),
          ...(toToken?.symbol && { to: toToken.symbol }),
          ...(inputValue.fromBlockchain && { fromChain: inputValue.fromBlockchain }),
          ...(toBlockchain && { toChain: toBlockchain }),
          ...(inputValue.fromAmount?.actualValue.gt(0) && {
            amount: inputValue.fromAmount.actualValue.toFixed()
          })
        });
      });
  }

  private subscribeOnQueryParams(): void {
    this.tokensFacade.tokens$
      .pipe(first(tuiIsPresent))
      .pipe(
        switchMap(tokens => {
          const queryParams = this.queryParamsService.queryParams;
          const protectedParams = this.getProtectedSwapParams(queryParams);
          const fromBlockchain = protectedParams.fromChain as BlockchainName;
          const toBlockchain = protectedParams.toChain;
          const isTransferMode = protectedParams.formType === MAIN_FORM_TYPE.TRANSFER;
          const isSameToken =
            protectedParams.from === protectedParams.to && fromBlockchain === toBlockchain;

          const findFromToken$ = this.getTokenBySymbolOrAddress(
            List(tokens),
            protectedParams.from,
            fromBlockchain,
            false
          );

          return findFromToken$.pipe(
            switchMap(fromToken => {
              if (isTransferMode) {
                return of({
                  fromToken,
                  toToken: fromToken,
                  fromBlockchain,
                  toBlockchain: fromBlockchain,
                  amount: protectedParams.amount,
                  amountTo: protectedParams.amountTo,
                  isTransferMode
                });
              }

              const findToToken$ = isSameToken
                ? of(null)
                : this.getTokenBySymbolOrAddress(
                    List(tokens),
                    protectedParams.to,
                    toBlockchain,
                    false
                  );

              return findToToken$.pipe(
                map(toToken => ({
                  fromToken,
                  toToken,
                  fromBlockchain,
                  toBlockchain,
                  amount: protectedParams.amount,
                  amountTo: protectedParams.amountTo,
                  isTransferMode
                }))
              );
            })
          );
        })
      )
      .subscribe(({ fromBlockchain, toToken, fromToken, toBlockchain, amount, isTransferMode }) => {
        this.gtmService.needTrackFormEventsNow = false;
        this.swapsFormService.inputControl.patchValue({
          fromBlockchain,
          toBlockchain,
          ...(fromToken && { fromToken }),
          ...(toToken && { toToken }),
          ...(amount && {
            fromAmount: {
              actualValue: new BigNumber(amount),
              visibleValue: amount
            }
          })
        });

        if (isTransferMode) {
          this.formsTogglerService.selectForm(MAIN_FORM_TYPE.TRANSFER);
        }

        this._initialLoading$.next(false);
      });
  }

  public getProtectedSwapParams(queryParams: QueryParams): QueryParams {
    let fromChain: AssetListType;
    if (BlockchainsInfo.isBlockchainName(queryParams.fromChain)) {
      fromChain = queryParams.fromChain;
    } else if (this.walletConnectorService.network) {
      fromChain = this.walletConnectorService.network;
    }

    let toChain: AssetListType;
    if (BlockchainsInfo.isBlockchainName(queryParams?.toChain)) {
      toChain = queryParams.toChain;
    }

    const newParams = {
      ...queryParams,
      ...(fromChain && { fromChain: fromChain as BlockchainName }),
      ...(toChain && { toChain: toChain as BlockchainName })
    };

    return newParams;
  }

  public getTokenBySymbolOrAddress(
    tokens: List<BalanceToken>,
    token: string,
    chain: BlockchainName,
    syncOnly: boolean
  ): Observable<BalanceToken | null> {
    if (!token || isBlockedToken({ address: token, blockchain: chain })) {
      return of(null);
    }

    const chainType = BlockchainsInfo.getChainType(chain);

    // @TODO refactoring.
    return from(Web3Pure.isAddressCorrect(chain, token)).pipe(
      switchMap(isAddressCorrect => {
        if (chainType && isAddressCorrect) {
          const address =
            chainType === CHAIN_TYPE.EVM ? EvmAdapter.toChecksumAddress(token) : token;
          return this.searchTokenByAddress(tokens, address, chain, syncOnly);
        }
        return this.searchTokenBySymbol(tokens, token, chain, syncOnly);
      }),
      catchError(() => {
        return this.searchTokenBySymbol(tokens, token, chain, syncOnly);
      }),
      map(foundToken => (isBlockedToken(foundToken) ? null : foundToken)),
      switchMap(foundToken =>
        forkJoin([
          of(foundToken),
          from(this.tokensFacade.getAndUpdateTokenBalance(foundToken)).pipe(
            catchError(() => of(new BigNumber(NaN)))
          )
        ])
      ),
      map(([foundToken, balance]) => ({
        ...foundToken,
        amount: balance
      }))
    );
  }

  private searchTokenBySymbol(
    tokens: List<BalanceToken>,
    symbol: string,
    chain: BlockchainName,
    syncOnly: boolean
  ): Observable<BalanceToken | null> {
    const similarTokens = tokens.filter(
      token => token.symbol.toLowerCase() === symbol.toLowerCase() && token.blockchain === chain
    );
    if (similarTokens.size) return of(similarTokens.first());
    if (syncOnly) return of(null);

    return this.tokensFacade.fetchQueryTokens({ symbol, blockchain: chain }).pipe(
      map(foundTokens => {
        if (foundTokens?.length) {
          const token = foundTokens.find(el => el.symbol.toLowerCase() === symbol.toLowerCase());
          if (!token) return { ...foundTokens[0], amount: new BigNumber(NaN) } as BalanceToken;

          const newToken = { ...token, amount: new BigNumber(NaN) } as BalanceToken;
          this.tokensFacade.addToken(newToken);

          return newToken;
        }
        return null;
      })
    );
  }

  private searchTokenByAddress(
    tokens: List<BalanceToken>,
    address: string,
    chain: BlockchainName,
    syncOnly: boolean
  ): Observable<BalanceToken> {
    const searchingToken = tokens.find(
      token => compareAddresses(token.address, address) && token.blockchain === chain
    );
    if (syncOnly) return of(searchingToken ?? null);

    return searchingToken
      ? of(searchingToken)
      : this.tokensFacade.fetchQueryTokens({ query: address, blockchain: chain }).pipe(
          switchIif(
            backendTokens => Boolean(backendTokens?.length),
            backendTokens => of(backendTokens?.[0]),
            () => this.tokensFacade.addTokenByAddress(address, chain).pipe(first())
          ),
          map(fetchedToken => {
            const newToken = {
              ...fetchedToken,
              amount: new BigNumber(NaN)
            } as unknown as BalanceToken;
            this.tokensFacade.addToken(newToken);
            return newToken;
          })
        );
  }
}
