import { inject, Injectable } from '@angular/core';
import {
  BLOCKCHAIN_NAME,
  BlockchainName,
  BlockchainsInfo,
  CHAIN_TYPE,
  ChainType,
  nativeTokensList,
  TEST_EVM_BLOCKCHAIN_NAME,
  Token as OldToken
} from '@cryptorubic/core';
import BigNumber from 'bignumber.js';
import { AbstractAdapter, waitFor, Web3Pure } from '@cryptorubic/web3';
import { RubicAny } from '@shared/models/utility-types/rubic-any';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  first,
  retry,
  switchMap
} from 'rxjs/operators';
import {
  combineLatestWith,
  defer,
  firstValueFrom,
  lastValueFrom,
  of,
  throwError,
  timer
} from 'rxjs';
import { BackendBalanceToken } from '@core/services/backend/tokens-api/models/tokens';
import { Token } from '@shared/models/tokens/token';
import { BalanceToken } from '@shared/models/tokens/balance-token';
import { sorterByTokenRank } from '@features/trade/components/assets-selector/services/tokens-list-service/utils/sorters';
import { compareTokens } from '@shared/utils/utils';
import { distinctObjectUntilChanged } from '@shared/utils/distinct-object-until-changed';
import { SwapsFormService } from '@features/trade/services/swaps-form/swaps-form.service';
import { AuthService } from '@core/services/auth/auth.service';
import { NewTokensStoreService } from '@core/services/tokens/new-tokens-store.service';
import { NewTokensApiService } from '@core/services/tokens/new-tokens-api.service';
import { SdkLegacyService } from '@core/services/sdk/sdk-legacy/sdk-legacy.service';
import { PlatformConfigurationService } from '@core/services/backend/platform-configuration/platform-configuration.service';
import { TokensCollectionsFacadeService } from '@core/services/tokens/tokens-collections-facade.service';
import { MinimalToken } from '@shared/models/tokens/minimal-token';
import { getChainTypeSafe } from './utils/get-chain-type-safe';

@Injectable({
  providedIn: 'root'
})
export class TokensBalanceService {
  private readonly formService = inject(SwapsFormService);

  private readonly authService = inject(AuthService);

  private readonly tokensStore = inject(NewTokensStoreService);

  private readonly apiService = inject(NewTokensApiService);

  private readonly sdkLegacyService = inject(SdkLegacyService);

  private readonly configService = inject(PlatformConfigurationService);

  private readonly collectionsFacade = inject(TokensCollectionsFacadeService);

  public initSubscribes(): void {
    this.subscribeOnWallet();
    this.pollFormTokenBalance();
    this.subscribeOnFormTokens();
  }

  private findTokenSync(token: MinimalToken, _searchBackend = false): BalanceToken | null {
    const foundToken =
      this.tokensStore.tokens[token.blockchain]._tokensObject$.value[token.address];
    if (foundToken) {
      return foundToken;
    }

    return null;
  }

  private getUserAddressForBlockchain(blockchain: BlockchainName): string | null {
    return blockchain ? this.authService.getAddressForBlockchain(blockchain) : null;
  }

  public async waitForBalanceChangeAndCall<T>(
    token: {
      address: string;
      blockchain: BlockchainName;
    },
    prevBalanceWei: BigNumber,
    callback: () => Promise<T>,
    retryCount: number = 0,
    maxRetries: number = 5
  ): Promise<T> {
    try {
      const blockchainAdapter = this.sdkLegacyService.adaptersFactoryService.getAdapter(
        token.blockchain as RubicAny
      );
      const balanceInWei = await blockchainAdapter.getBalance(
        this.getUserAddressForBlockchain(token.blockchain),
        token.address
      );

      if (balanceInWei.eq(prevBalanceWei)) {
        if (retryCount <= maxRetries) {
          await waitFor(3_000);
          return this.waitForBalanceChangeAndCall(
            token,
            prevBalanceWei,
            callback,
            retryCount + 1,
            maxRetries
          );
        }
      }

      return callback();
    } catch (err) {
      console.error('[TokensBalanceService_waitForBalanceChangeAndCall] error: ', err);
      throw err;
    }
  }

  public async getAndUpdateTokenBalance(
    token: {
      address: string;
      blockchain: BlockchainName;
    },
    maxRetries: number = 0
  ): Promise<BigNumber> {
    if (!token.blockchain) return new BigNumber(NaN);
    const userAddress = this.getUserAddressForBlockchain(token.blockchain);
    if (!userAddress) return new BigNumber(NaN);

    const chainType = BlockchainsInfo.getChainType(token.blockchain);
    const isAddressCorrectValue = await Web3Pure.isAddressCorrect(token.blockchain, userAddress);

    if (
      !chainType ||
      !isAddressCorrectValue
      // @TODO CHECK IF BLOCKCHAIN SUPPORTED
    ) {
      return new BigNumber(NaN);
    }

    const _balanceLoading$ = this.tokensStore.tokens[token.blockchain]._balanceLoading$;
    const _tokensObject$ = this.tokensStore.tokens[token.blockchain]._tokensObject$;

    try {
      _balanceLoading$.next(true);

      const blockchainAdapter = this.sdkLegacyService.adaptersFactoryService.getAdapter(
        token.blockchain as RubicAny
      );
      const balanceInWei = await lastValueFrom(
        defer(() => blockchainAdapter.getBalance(userAddress, token.address)).pipe(
          retry({
            count: maxRetries,
            delay: (error, retryCount) => {
              console.error('check balance error:', error, 'retry #', retryCount);
              // Tron Api too many requests error
              if (
                token.blockchain === BLOCKCHAIN_NAME.TRON &&
                error?.message?.includes('Request failed with status code 429')
              ) {
                return timer(5000);
              }
              return throwError(() => error);
            }
          })
        )
      );

      const storedToken = this.findTokenSync(token);
      if (!storedToken) return new BigNumber(NaN);

      const balance = OldToken.fromWei(balanceInWei, storedToken.decimals);
      if (storedToken && !storedToken.amount?.eq(balance)) {
        _tokensObject$.next({
          ..._tokensObject$.getValue(),
          [token.address]: { ...storedToken, amount: balance }
        });
      }

      return new BigNumber(balance);
    } catch (err) {
      console.debug(err);
      const storedToken = this.findTokenSync(token);
      return storedToken?.amount;
    } finally {
      _balanceLoading$.next(false);
    }
  }

  public async updateTokenBalanceAfterCcrSwap(
    fromToken: {
      address: string;
      blockchain: BlockchainName;
    },
    toToken: {
      address: string;
      blockchain: BlockchainName;
    }
  ): Promise<void> {
    const chainType = BlockchainsInfo.getChainType(fromToken.blockchain);

    if (Web3Pure.isNativeAddress(chainType, fromToken.address)) {
      await this.getAndUpdateTokenBalance(fromToken);
      await this.getAndUpdateTokenBalance(toToken);
    } else {
      await Promise.all([
        this.getAndUpdateTokenBalance(fromToken),
        this.getAndUpdateTokenBalance(toToken),
        this.getAndUpdateTokenBalance({
          address: Web3Pure.getNativeTokenAddress(chainType),
          blockchain: fromToken.blockchain
        })
      ]);
    }
  }

  public async updateTokenBalancesAfterItSwap(
    fromToken: {
      address: string;
      blockchain: BlockchainName;
    },
    toToken: {
      address: string;
      blockchain: BlockchainName;
    },
    fromTokenPrevBalanceWei: BigNumber,
    toTokenPrevBalanceWei: BigNumber
  ): Promise<void> {
    const balancePromises = [
      this.waitForBalanceChangeAndCall(fromToken, fromTokenPrevBalanceWei, () =>
        this.getAndUpdateTokenBalance(fromToken)
      ),
      this.waitForBalanceChangeAndCall(toToken, toTokenPrevBalanceWei, () =>
        this.getAndUpdateTokenBalance(toToken)
      )
    ];
    const fromChainType = BlockchainsInfo.getChainType(fromToken.blockchain);
    const web3Pure = Web3Pure.getInstance(fromChainType);

    if (
      !web3Pure.isNativeAddress(fromToken.address) &&
      !web3Pure.isNativeAddress(toToken.address)
    ) {
      balancePromises.concat(
        this.getAndUpdateTokenBalance({
          address: web3Pure.nativeTokenAddress,
          blockchain: fromToken.blockchain
        })
      );
    }

    await Promise.all(balancePromises);
  }

  private async fetchT1Balances(
    address: string,
    chainType: ChainType,
    chains: BlockchainName[],
    isAllowedChain: (chain: BlockchainName) => boolean = () => true
  ): Promise<boolean> {
    if (chainType !== CHAIN_TYPE.EVM) {
      return false;
    }
    const availableNetworks = chains.filter(chain => this.tokensStore.tokens?.[chain]);

    availableNetworks.forEach(chain => this.tokensStore.tokens[chain]._balanceLoading$.next(true));
    return new Promise(resolve => {
      this.apiService
        .getBackendBalances(address)
        .pipe(catchError(() => of(null)))
        .subscribe(el => {
          if (!el) {
            resolve(false);
          }
          Object.entries(el)
            .filter(
              ([chain]: [BlockchainName, BackendBalanceToken[]]) =>
                this.tokensStore.tokens?.[chain] && isAllowedChain(chain)
            )
            .forEach(([blockchain, tokens]) => {
              this.tokensStore.addBlockchainBalanceTokens(
                blockchain as BlockchainName,
                tokens as RubicAny
              );
              this.tokensStore.tokens[blockchain as BlockchainName]._balanceLoading$.next(false);
              resolve(true);
            });
        });
    });
  }

  public async fetchDifferentChainsBalances(
    tokens: Token[],
    setBalanceLoading = true
  ): Promise<BalanceToken[]> {
    const chainTokensMap: Partial<Record<BlockchainName, Token[]>> = {};
    tokens.forEach(token => {
      if (this.getUserAddressForBlockchain(token.blockchain)) {
        if (!chainTokensMap[token.blockchain]) {
          chainTokensMap[token.blockchain] = [];
        }
        chainTokensMap[token.blockchain].push(token);
      }
    });
    const promises = Object.entries(chainTokensMap).map(
      ([chain, chainTokens]: [BlockchainName, Token[]]) => {
        let adapter: AbstractAdapter<unknown, unknown, BlockchainName>;
        try {
          adapter = this.sdkLegacyService.adaptersFactoryService.getAdapter(chain as RubicAny);
        } catch {
          return Promise.resolve(
            tokens.map(token => ({ ...token, favorite: false, amount: new BigNumber(NaN) }))
          );
        }
        return firstValueFrom(
          this.tokensStore.tokens[chain].pageLoading$.pipe(first(loading => loading === false))
        ).then(() => {
          if (setBalanceLoading) {
            this.tokensStore.tokens[chain]._balanceLoading$.next(true);
          }
          const tokensAddresses = chainTokens.map(token => token.address);
          return adapter
            .getTokensBalances(this.getUserAddressForBlockchain(chain), tokensAddresses)
            .catch(() => tokensAddresses.map(() => new BigNumber(NaN)))
            .then(balances => {
              const tokensWithBalances = chainTokens.map((token, idx) => ({
                ...token,
                amount: balances?.[idx]?.gt(0)
                  ? OldToken.fromWei(balances[idx], token.decimals)
                  : new BigNumber(NaN)
              })) as BalanceToken[];
              const tokensWithNotNullBalance = tokensWithBalances.filter(t => !t.amount.isNaN());

              this.tokensStore.addBlockchainBalanceTokens(chain, tokensWithNotNullBalance);
              if (setBalanceLoading) {
                this.tokensStore.tokens[chain]._balanceLoading$.next(false);
              }

              return tokensWithBalances;
            });
        });
      }
    );
    const tokensWithBalances = await Promise.all(promises);
    return tokensWithBalances.flat().sort(sorterByTokenRank);
  }

  public async fetchListBalances(
    address: string,
    chainType: ChainType,
    chains: BlockchainName[]
  ): Promise<void> {
    const resultChains = chains.filter(
      (chain: BlockchainName) => chainType === getChainTypeSafe(chain)
    );

    if (!resultChains.length) {
      return;
    }

    return new Promise(resolve => {
      resultChains.forEach((chain, index) => {
        const adapter = this.sdkLegacyService.adaptersFactoryService.getAdapter(chain as RubicAny);
        firstValueFrom(
          this.tokensStore.tokens[chain].pageLoading$.pipe(first(loading => loading === false))
        ).then(() => {
          this.tokensStore.tokens[chain]._balanceLoading$.next(true);
          const tokensObject = this.collectionsFacade.blockchainTokens[chain].getTokens();
          const tokens = Object.values(tokensObject).map(token => token.address);

          adapter
            .getTokensBalances(address, tokens)
            .catch(() => tokens.map(() => new BigNumber(NaN)))
            .then(balances => {
              const tokensWithBalances = Object.values(tokensObject).map((token, idx) => ({
                ...token,
                amount: balances?.[idx]?.gt(0)
                  ? OldToken.fromWei(balances[idx], token.decimals)
                  : new BigNumber(NaN)
              })) as BalanceToken[];
              const tokensWithNotNullBalance = tokensWithBalances.filter(t => !t.amount.isNaN());

              this.tokensStore.addBlockchainBalanceTokens(chain, tokensWithNotNullBalance);
              this.tokensStore.tokens[chain]._balanceLoading$.next(false);

              if (resultChains.length === index + 1) {
                resolve();
              }
            });
        });
      });
    });
  }

  private async fetchT2Balances(
    address: string,
    type: ChainType,
    availableNetworks: BlockchainName[],
    isAllowedChain: (chain: BlockchainName) => boolean = () => true
  ): Promise<void> {
    const blChains: BlockchainName[] = Object.values(TEST_EVM_BLOCKCHAIN_NAME);

    const chains = Object.values(BLOCKCHAIN_NAME).filter(
      (chain: BlockchainName) =>
        !availableNetworks.includes(chain) &&
        !blChains.includes(chain) &&
        type === BlockchainsInfo.getChainType(chain) &&
        isAllowedChain(chain)
    );

    return this.fetchListBalances(address, type, chains);
  }

  public async fetchTokenBalance(
    tokenAddress: string,
    blockchain: BlockchainName
  ): Promise<BalanceToken> {
    const foundToken = this.findTokenSync({ address: tokenAddress, blockchain });
    const blockchainAdapter = this.sdkLegacyService.adaptersFactoryService.getAdapter(
      BLOCKCHAIN_NAME.ARBITRUM
    );

    const chainBalancesPromise = blockchainAdapter
      .getBalance(this.authService.userAddress, tokenAddress)
      .catch(() => new BigNumber(NaN));
    //
    return chainBalancesPromise.then(balance => {
      return { ...foundToken, amount: OldToken.fromWei(balance, foundToken.decimals) };
    });
  }

  public async updateParticipantTokens(): Promise<void> {
    const fromToken = this.formService.inputValue?.fromToken;
    const toToken = this.formService.inputValue?.toToken;
    const nativeToken = nativeTokensList?.[fromToken?.blockchain];

    await Promise.all([
      ...(fromToken ? [this.getAndUpdateTokenBalance(fromToken)] : []),
      ...(toToken ? [this.getAndUpdateTokenBalance(toToken)] : []),
      ...(nativeToken && !compareTokens(nativeToken, fromToken)
        ? [this.getAndUpdateTokenBalance(nativeToken)]
        : [])
    ]);
  }

  public subscribeOnWallet(): void {
    this.authService.connectedAccounts$
      .pipe(
        combineLatestWith(
          this.configService.balanceNetworks$.pipe(first(el => Boolean(el?.length)))
        )
      )
      .subscribe(([{ addresses, supportedBlockchains }, balanceNetworks]) => {
        const entries = Object.entries(addresses) as [ChainType, string][];
        this.tokensStore.clearAllBalances();
        if (!entries.length) {
          return;
        }

        this.collectionsFacade.allTokens.setBalanceLoading(true);
        Promise.all(
          entries.map(([chainType, address]) =>
            this.fetchChainTypeBalances(address, chainType, balanceNetworks, supportedBlockchains)
          )
        ).finally(() => this.collectionsFacade.allTokens.setBalanceLoading(false));
      });
  }

  private async fetchChainTypeBalances(
    address: string,
    chainType: ChainType,
    balanceNetworks: BlockchainName[],
    supportedBlockchains: BlockchainName[] | null
  ): Promise<void> {
    const isAllowedChain = (chain: BlockchainName): boolean =>
      !supportedBlockchains || supportedBlockchains.includes(chain);
    const allowedBalanceNetworks = balanceNetworks.filter(isAllowedChain);

    const [successT1request] = await Promise.all([
      this.fetchT1Balances(address, chainType, allowedBalanceNetworks, isAllowedChain),
      this.fetchT2Balances(address, chainType, balanceNetworks, isAllowedChain)
    ]);
    if (!successT1request) {
      await this.fetchListBalances(address, chainType, allowedBalanceNetworks);
    }
  }

  private pollFormTokenBalance(): void {
    this.formService.fromToken$
      .pipe(
        distinctUntilChanged(compareTokens),
        switchMap(token => {
          if (token) {
            return this.getAndUpdateTokenBalance({
              address: token.address,
              blockchain: token.blockchain
            });
          }
          return of(null);
        })
      )
      .subscribe();
  }

  private subscribeOnFormTokens(): void {
    let fromInterval: ReturnType<typeof setTimeout>;
    let toInterval: ReturnType<typeof setTimeout>;

    this.formService.fromToken$
      .pipe(debounceTime(200), distinctObjectUntilChanged())
      .subscribe(fromToken => {
        // fromInterval.clear
        clearInterval(fromInterval);
        if (fromToken) {
          fromInterval = setInterval(() => {
            this.getAndUpdateTokenBalance(fromToken);
          }, 30_000);
        }
      });

    this.formService.toToken$
      .pipe(debounceTime(200), distinctObjectUntilChanged())
      .subscribe(toToken => {
        clearInterval(toInterval);
        if (toToken) {
          toInterval = setInterval(() => {
            this.getAndUpdateTokenBalance(toToken);
          }, 30_000);
        }
      });
  }
}
