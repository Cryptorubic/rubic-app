import { inject, Inject, Injectable } from '@angular/core';
import {
  EvmBlockchainName,
  QuoteAllInterface,
  QuoteRequestInterface,
  QuoteResponseInterface,
  SwapPrivateRequestInterface,
  SwapRequestInterface,
  WsQuoteRequestInterface,
  WsQuoteResponseInterface
} from '@cryptorubic/core';
import {
  EvmTransactionConfig,
  InsufficientFundsError,
  InsufficientFundsGasPriceValueError,
  rubicApiLinkMapping,
  RubicSdkError,
  SimulationFailedError,
  TradeExpiredError,
  UnapprovedContractError,
  UnapprovedMethodError,
  UnlistedError,
  UnsupportedReceiverAddressError
} from '@cryptorubic/web3';
import {
  BehaviorSubject,
  catchError,
  concatMap,
  firstValueFrom,
  from,
  fromEvent,
  interval,
  map,
  Observable,
  of,
  throwError
} from 'rxjs';
import { SwapResponseInterface } from '../features/ws-api/models/swap-response-interface';
import { TransferSwapRequestInterface } from '../features/ws-api/chains/transfer-trade/models/transfer-swap-request-interface';
import { SwapErrorResponseInterface } from '../features/ws-api/models/swap-error-response-interface';
import { WrappedAsyncTradeOrNull } from '../features/ws-api/models/wrapped-async-trade-or-null';
import { RubicApiErrorDto } from '../features/ws-api/models/rubic-api-error';
import { TransformUtils } from '../features/ws-api/transform-utils';
import { CrossChainTxStatusConfig } from '../features/ws-api/models/cross-chain-tx-status-config';
import { io, Socket } from 'socket.io-client';
import { SdkLegacyService } from '../sdk-legacy.service';
import { DeflationTokenLowSlippageError } from '@app/core/errors/models/common/deflation-token-low-slippage.error';
import { RubicError } from '@app/core/errors/models/rubic-error';
import { ERROR_TYPE } from '@app/core/errors/models/error-type';
import { RubicAny } from '@app/shared/models/utility-types/rubic-any';
import { TurnstileService } from '@core/services/turnstile/turnstile.service';
import {
  delay,
  exhaustMap,
  filter,
  first,
  retry,
  startWith,
  switchMap,
  throttleTime
} from 'rxjs/operators';
import { WsErrorResponseInterface } from '../features/ws-api/models/ws-error-response-interface';
import { ENVIRONMENT } from 'src/environments/environment';
import { PlatformConfigurationService } from '@core/services/backend/platform-configuration/platform-configuration.service';
import { WA_NAVIGATOR, WA_WINDOW } from '@ng-web-apis/common';
import {
  OmnistonOrderExpiredError,
  isOmnistonOrderExpiredError
} from '@core/errors/models/common/omniston-order-expired.error';

const LANDING_HOSTNAMES = [
  'rubic.exchange',
  'dev.rubic.exchange',
  'dev2.rubic.exchange',
  'stage.rubic.exchange'
];

@Injectable({
  providedIn: 'root'
})
export class RubicApiService {
  private readonly configService = inject(PlatformConfigurationService);

  private get apiUrl(): string {
    const rubicApiLink = rubicApiLinkMapping[ENVIRONMENT.environmentName];

    // return 'http://localhost:3000';
    return rubicApiLink ? rubicApiLink : 'https://dev1-api-v2.rubic.exchange';
  }

  private readonly _socket$ = new BehaviorSubject<Socket | null>(null);

  public readonly socket$ = this._socket$.asObservable();

  private get client(): Socket | null {
    return this._socket$.value;
  }

  private setClient(socket: Socket): void {
    this._socket$.next(socket);
  }

  private latestQuoteParams: QuoteRequestInterface | null = null;

  constructor(
    private readonly sdkLegacyService: SdkLegacyService,
    private readonly turnstileService: TurnstileService,
    @Inject(WA_NAVIGATOR) private readonly navigator: Navigator,
    @Inject(WA_WINDOW) private readonly window: Window
  ) {}

  /**
   * Referrer sent to rubic-api:
   * - 'rubic.app' when the app is opened directly;
   * - 'rubic.landing' when embedded as an iframe on the rubic landing (prod, dev, dev2, stage);
   * - 'rubic.iframe' when embedded as an iframe anywhere else.
   */
  private get apiReferrer(): string {
    if (this._apiReferrer === null) {
      this._apiReferrer = this.detectApiReferrer();
    }
    return this._apiReferrer;
  }

  private _apiReferrer: string | null = null;

  private detectApiReferrer(): string {
    if (this.window.self === this.window.top) {
      return 'rubic.app';
    }
    try {
      const parentUrl = this.window.location.ancestorOrigins?.[0] || this.window.document.referrer;
      return LANDING_HOSTNAMES.includes(new URL(parentUrl).hostname)
        ? 'rubic.landing'
        : 'rubic.iframe';
    } catch {
      return 'rubic.iframe';
    }
  }

  private withReferrer<T extends object>(body: T): T & { referrer: string } {
    return { ...body, referrer: this.apiReferrer };
  }

  public setSocket(): void {
    const ioClient = io(this.apiUrl, {
      reconnectionDelayMax: 10000,
      path: `/api/routes/ws/`,
      transports: ['websocket'],
      autoConnect: true,
      reconnection: true
    });

    this.setClient(ioClient);
  }

  /**
   * @description tries get token immediately after call
   * and refresh CF token every 4.5 minutes  and send it to rubic-api
   */
  public initCfTokenAutoRefresh(): Observable<{ success: boolean }> {
    this.refreshCloudflareToken(true);
    return interval(4.5 * 60 * 1_000).pipe(switchMap(() => this.refreshCloudflareToken(false)));
  }

  public async refreshCloudflareToken(needRecalculation: boolean): Promise<{ success: boolean }> {
    const shouldSendToken = await this.turnstileService.askForCloudflareToken();
    const token = await firstValueFrom(this.turnstileService.token$);

    if (!this.client?.connected) {
      return { success: false };
    }
    if (shouldSendToken) {
      this.client.emit('auth_cloudflare', { token, needRecalculation });
    }

    return { success: token !== null };
  }

  public calculateAsync(params: WsQuoteRequestInterface, attempt = 0): void {
    this.latestQuoteParams = this.withReferrer(params);
    if (attempt > 2) return;
    if (this.client?.connected) {
      this.client.emit('calculate', this.latestQuoteParams);
    } else {
      const repeatInterval = 3_000;
      setTimeout(() => {
        this.calculateAsync(params, attempt + 1);
      }, repeatInterval);
    }
  }

  public stopCalculation(): void {
    if (this.latestQuoteParams) {
      this.client?.emit('stop_calculation');
      this.latestQuoteParams = null;
    }
  }

  public async quoteAllRoutes(body: QuoteRequestInterface): Promise<QuoteAllInterface> {
    try {
      return await firstValueFrom(
        this.sdkLegacyService.httpClient.post<QuoteAllInterface>(
          `${this.apiUrl}/api/routes/quoteAll`,
          this.withReferrer(body)
        )
      );
    } catch (err: RubicAny) {
      if ('error' in err.error) {
        throw this.getApiError({ error: err.error.error, id: '' });
      }
      if ('errors' in err.error) {
        throw this.getApiError({ error: err.error.errors[0], id: '' });
      }
      throw err;
    }
  }

  public async fetchSwapData<T>(
    body: SwapRequestInterface | TransferSwapRequestInterface
  ): Promise<SwapResponseInterface<T>> {
    try {
      const result = await firstValueFrom(
        this.sdkLegacyService.httpClient.post<
          SwapResponseInterface<T> | SwapErrorResponseInterface
        >(`${this.apiUrl}/api/routes/swap`, this.withReferrer(body))
      );
      if ('error' in result) {
        throw this.getApiError(result);
      }
      return result;
    } catch (err: RubicAny) {
      if (err instanceof RubicSdkError) {
        throw err;
      }
      if ('error' in err) {
        throw this.getApiError((err as { error: SwapErrorResponseInterface }).error);
      }
      throw this.getApiError(err);
    }
  }

  public async fetchSwapDepositData<T>(
    body: TransferSwapRequestInterface
  ): Promise<SwapResponseInterface<T>> {
    try {
      const result = await firstValueFrom(
        this.sdkLegacyService.httpClient.post<
          SwapResponseInterface<T> | SwapErrorResponseInterface
        >(`${this.apiUrl}/api/routes/swapDepositTrade`, this.withReferrer(body))
      );
      if ('error' in result) {
        throw this.getApiError(result);
      }
      return result;
    } catch (err: RubicAny) {
      if (err instanceof RubicSdkError) {
        throw err;
      }
      if ('error' in err) {
        throw this.getApiError((err as { error: SwapErrorResponseInterface }).error);
      }
      throw this.getApiError(err);
    }
  }

  public async fetchSwapPrivateTrade<T>(
    body: SwapPrivateRequestInterface
  ): Promise<SwapResponseInterface<T>> {
    try {
      const result = await firstValueFrom(
        this.sdkLegacyService.httpClient.post<
          SwapResponseInterface<T> | SwapErrorResponseInterface
        >(`${this.apiUrl}/api/routes/swapPrivateTrade`, this.withReferrer(body))
      );
      if ('error' in result) {
        throw this.getApiError(result);
      }
      return result;
    } catch (err: RubicAny) {
      if (err instanceof RubicSdkError) {
        throw err;
      }
      if ('error' in err) {
        throw this.getApiError((err as { error: SwapErrorResponseInterface }).error);
      }
      throw this.getApiError(err);
    }
  }

  public fetchRoutes(body: QuoteRequestInterface): Promise<QuoteAllInterface> {
    return firstValueFrom(
      this.sdkLegacyService.httpClient.post<QuoteAllInterface>(
        `${this.apiUrl}/api/routes/quoteAll`,
        this.withReferrer(body)
      )
    );
  }

  public async fetchBestQuote(body: QuoteRequestInterface): Promise<QuoteResponseInterface> {
    try {
      const resp = await firstValueFrom(
        this.sdkLegacyService.httpClient.post<QuoteResponseInterface>(
          `${this.apiUrl}/api/routes/quoteBest`,
          this.withReferrer(body)
        )
      );

      if ('error' in resp) {
        const errorResp = resp as SwapErrorResponseInterface;
        if (errorResp) {
          throw this.getApiError(errorResp);
        }

        throw this.getApiError((resp as { error: SwapErrorResponseInterface }).error);
      }
      return resp;
    } catch (err) {
      if (err instanceof RubicSdkError) {
        throw err;
      }

      throw this.getApiError(err);
    }
  }

  public async quoteBestSwapData(
    body: Partial<QuoteRequestInterface>
  ): Promise<QuoteResponseInterface> {
    try {
      const result = await firstValueFrom(
        this.sdkLegacyService.httpClient.post<QuoteResponseInterface>(
          `${this.apiUrl}/api/routes/quoteBest`,
          this.withReferrer(body)
        )
      );
      // if ('error' in result) {
      //   throw this.getApiError(result);
      // }
      return result;
    } catch (err: RubicAny) {
      if (err instanceof RubicSdkError) {
        throw err;
      }
      if ('error' in err) {
        throw this.getApiError((err as { error: SwapErrorResponseInterface }).error);
      }
      throw this.getApiError(err);
    }
  }

  public async fetchBestSwapData<T>(
    body: Partial<SwapRequestInterface> | TransferSwapRequestInterface
  ): Promise<SwapResponseInterface<T>> {
    try {
      const result = await firstValueFrom(
        this.sdkLegacyService.httpClient.post<
          SwapResponseInterface<T> | SwapErrorResponseInterface
        >(`${this.apiUrl}/api/routes/swapBest`, this.withReferrer(body))
      );
      if ('error' in result) {
        throw this.getApiError(result);
      }
      return result;
    } catch (err: RubicAny) {
      if (err instanceof RubicSdkError) {
        throw err;
      }
      if ('error' in err) {
        throw this.getApiError((err as { error: SwapErrorResponseInterface }).error);
      }
      throw this.getApiError(err);
    }
  }

  public handleCloudflareTokenResponse(): Observable<{
    success: boolean;
    needRecalculation: boolean;
  }> {
    return this.socket$.pipe(
      filter(socket => !!socket),
      switchMap(socket =>
        fromEvent<{ success: boolean; needRecalculation: boolean }>(socket, 'auth_cloudflare')
      )
    );
  }

  public handleOnlineChange(): Observable<Event> {
    return this.socket$.pipe(
      filter(socket => !!socket),
      switchMap(() => fromEvent(this.window, 'online').pipe(delay(1_000)))
    );
  }

  public handleSocketConnectError(): Observable<Event> {
    return this.socket$.pipe(
      filter(socket => !!socket),
      switchMap(socket => fromEvent(socket, 'connect_error'))
    );
  }

  public handleSocketDisconnect(): Observable<string[]> {
    return this.socket$.pipe(
      filter(socket => !!socket),
      switchMap(socket => fromEvent<string[]>(socket, 'disconnect'))
    );
  }

  public handleSocketConnected(): Observable<void> {
    return this.socket$.pipe(
      filter(socket => !!socket),
      switchMap(socket => {
        const connect$ = fromEvent<void>(socket, 'connect');
        return socket.connected ? connect$.pipe(startWith(undefined as void)) : connect$;
      })
    );
  }

  public handleQuotesAsync(): Observable<WrappedAsyncTradeOrNull> {
    return this.configService.useCloudflareProtection$.pipe(
      switchMap(useCFProtection =>
        useCFProtection ? this.turnstileService.token$.pipe(first(el => el !== null)) : of('token')
      ),
      switchMap(token => {
        if (!token) return throwError(() => new Error('cloudflare token is undefined'));

        return fromEvent<
          WsQuoteResponseInterface & {
            data: RubicApiErrorDto;
            type: string;
          }
        >(this.client, 'events').pipe(
          concatMap(wsResponse => {
            const {
              trade,
              total,
              calculated,
              data,
              privateCalculated,
              privateTotal,
              private: isPrivate
            } = wsResponse;

            if (!this.latestQuoteParams) {
              return of({
                total,
                calculated,
                privateCalculated,
                privateTotal,
                wrappedTrade: null,
                ...(data && { tradeType: wsResponse.type })
              });
            }

            const rubicApiError = data
              ? {
                  ...data,
                  type: wsResponse.type
                }
              : data;

            const promise =
              this.latestQuoteParams?.srcTokenBlockchain !==
              this.latestQuoteParams?.dstTokenBlockchain
                ? TransformUtils.transformCrossChain(
                    trade,
                    this.latestQuoteParams!,
                    this.latestQuoteParams!.integratorAddress!,
                    this.sdkLegacyService,
                    this,
                    isPrivate,
                    rubicApiError as RubicAny
                  )
                : TransformUtils.transformOnChain(
                    trade,
                    this.latestQuoteParams!,
                    this.latestQuoteParams!.integratorAddress!,
                    this.sdkLegacyService,
                    this,
                    isPrivate,
                    rubicApiError as RubicAny
                  );
            return from(promise).pipe(
              catchError(() => of(null)),
              map(wrappedTrade => ({
                total,
                calculated,
                privateCalculated,
                privateTotal,
                wrappedTrade,
                ...(data && { tradeType: wsResponse.type })
              }))
            );
          })
        );
      }),
      retry({ delay: 1_000 })
    );
  }

  public handleWsExceptions(): Observable<boolean> {
    return fromEvent<WsErrorResponseInterface>(this.client, 'exception').pipe(
      throttleTime(3_000),
      exhaustMap(wsError => {
        return this.handleWsApiError(wsError);
      })
    );
  }

  public fetchCrossChainTxStatus(srcTxHash: string): Promise<CrossChainTxStatusConfig> {
    return firstValueFrom(
      this.sdkLegacyService.httpClient.get<CrossChainTxStatusConfig>(
        `${this.apiUrl}/api/info/status?srcTxHash=${srcTxHash}`
      )
    );
  }

  /**
   * @param rubicId Id of rubic-api trade
   * @param {optional} srcTxHash  Hash of source transaction to use old search endpoint via hash on python api. Not needed for deposit providers.
   * @returns
   */
  public fetchCrossChainTxStatusExtended(
    rubicId: string,
    srcTxHash?: string
  ): Promise<CrossChainTxStatusConfig> {
    const params = new URLSearchParams({
      rubicId,
      ...(srcTxHash && { srcTxHash })
    }).toString();

    return firstValueFrom(
      this.sdkLegacyService.httpClient.get<CrossChainTxStatusConfig>(
        `${this.apiUrl}/api/info/statusExtended?${params}`
      )
    );
  }

  public getMessageToAuthWallet(walletAddress: string): Promise<{ messageToAuth: string }> {
    return firstValueFrom(
      this.sdkLegacyService.httpClient.get<{ messageToAuth: string }>(
        `${this.apiUrl}/api/utility/authWalletMessage?walletAddress=${walletAddress}`
      )
    );
  }

  public sendToRelay(id: string, data: string): Promise<{ signature: string }> {
    return firstValueFrom(
      this.sdkLegacyService.httpClient.post<{ signature: string }>(
        `${this.apiUrl}/api/utility/solana/relay`,
        {
          data,
          id
        }
      )
    );
  }

  /**
   * Starts Omniston swap with order signed by user. Repeated call after success is safe.
   * @param id Id of rubic-api trade, the same as in /routes/swap
   * @param signature Hex signature of transaction.typedData
   */
  public async registerOmnistonOrder(
    id: string,
    signature: string
  ): Promise<{ id: string; exchangeId: string }> {
    try {
      return await firstValueFrom(
        this.sdkLegacyService.httpClient.post<{ id: string; exchangeId: string }>(
          `${this.apiUrl}/api/routes/omniston/registerOrder`,
          { id, signature }
        )
      );
    } catch (err: RubicAny) {
      throw this.getOmnistonOrderError(err);
    }
  }

  private getOmnistonOrderError(err: RubicAny): RubicError<ERROR_TYPE> {
    const body = err?.error;
    const code: number | undefined = body?.code ?? body?.error?.code;
    const reason: string =
      body?.reason ?? body?.error?.reason ?? body?.error?.message ?? body?.message ?? '';

    if (isOmnistonOrderExpiredError(err)) {
      return new OmnistonOrderExpiredError();
    }
    if (code === 3014 || reason.includes('signature')) {
      return reason.includes('does not match')
        ? new RubicError('Your wallet is not supported by this provider.')
        : new RubicError('Invalid order signature. Please try again.');
    }

    console.error('Failed to register Omniston order', err);
    return new RubicError('Failed to start the swap. Please try again.');
  }

  public claimOrRedeemCoins(
    srcTxHash: string,
    srcBlockchain: EvmBlockchainName
  ): Promise<EvmTransactionConfig> {
    return firstValueFrom(
      this.sdkLegacyService.httpClient.get<EvmTransactionConfig>(
        `${this.apiUrl}/api/utility/claim`,
        {
          params: { sourceTransactionHash: srcTxHash, fromBlockchain: srcBlockchain }
        }
      )
    );
  }

  /**
   * @returns whether should recalculate quote after handling
   */
  private handleWsApiError(err: WsErrorResponseInterface): Observable<boolean> {
    const result = err.error;
    switch (result?.code) {
      case 6001:
      case 6002: {
        return from(this.refreshCloudflareToken(true)).pipe(map(res => res.success));
      }
      default:
        return of(false);
    }
  }

  private getApiError(err: SwapErrorResponseInterface): RubicSdkError {
    const result = err.error;
    switch (result?.code) {
      case 3003: {
        return new InsufficientFundsError((result.data as { tokenSymbol: string }).tokenSymbol);
      }
      case 3004: {
        return new InsufficientFundsGasPriceValueError();
      }
      case 3005: {
        return new SimulationFailedError(err);
      }
      case 3006: {
        return new UnsupportedReceiverAddressError();
      }
      case 3007: {
        return new SimulationFailedError(err);
      }
      case 3008: {
        // RubicError
        return new DeflationTokenLowSlippageError(
          (result.data as { tokenAddress: string }).tokenAddress
        );
      }
      case 4001: {
        return new RubicSdkError('Meson only supports proxy swaps!');
      }
      case 4002: {
        const method = result.reason.split('Selector - ')?.[1]?.slice(0, -1);
        return new UnapprovedMethodError(method || 'Unknown');
      }
      case 4003: {
        const contract = result.reason.split('Contract - ')[1]?.slice(0, -1);
        return new UnapprovedContractError(contract || 'Unknown');
      }
      case 4004: {
        const contractAndSelector = result.reason.split('Selector - ')?.[1]?.slice(0, -1);
        const [method, contract] = contractAndSelector?.split('. Contract - ') || [
          'Unknown',
          'Unknown'
        ];
        return new UnlistedError(contract || 'Unknown', method || 'Unknown');
      }
      case 1004: {
        return new TradeExpiredError();
      }
    }
    return new RubicSdkError(JSON.stringify(err));
  }
}
