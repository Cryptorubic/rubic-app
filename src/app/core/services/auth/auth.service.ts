import { Injectable } from '@angular/core';
import { BehaviorSubject, combineLatest, distinctUntilChanged, map, Observable } from 'rxjs';
import { ErrorsService } from 'src/app/core/errors/errors.service';
import { WalletConnectorService } from 'src/app/core/services/wallets/wallet-connector-service/wallet-connector.service';
import { HeaderStore } from '../../header/services/header.store';
import { UserInterface } from './models/user.interface';
import { WALLET_NAME } from '@core/wallets-modal/components/wallets-modal/models/wallet-name';
import { compareAddresses } from '@shared/utils/utils';
import { GoogleTagManagerService } from '@core/services/google-tag-manager/google-tag-manager.service';
import { ChainType } from '@cryptorubic/core';

function isEqualAddresses(
  prev: Partial<Record<ChainType, string>>,
  next: Partial<Record<ChainType, string>>
): boolean {
  const prevKeys = Object.keys(prev) as ChainType[];
  const nextKeys = Object.keys(next) as ChainType[];
  return (
    prevKeys.length === nextKeys.length &&
    prevKeys.every(chainType => compareAddresses(prev[chainType], next[chainType]))
  );
}

/**
 * Service that provides methods for working with authentication and user interaction.
 */
@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly _currentUser$ = new BehaviorSubject<UserInterface | undefined>(undefined);

  public readonly currentUser$ = this._currentUser$.asObservable();

  get user(): UserInterface | undefined {
    return this._currentUser$.getValue();
  }

  get userAddress(): string | undefined {
    return this.user?.address;
  }

  get userChainType(): ChainType {
    return this.user?.chainType;
  }

  public readonly connectedAddresses$: Observable<Partial<Record<ChainType, string>>> =
    combineLatest([this.currentUser$, this.walletConnectorService.addressChange$]).pipe(
      map(([user]) => (user?.address ? this.walletConnectorService.getConnectedAddresses() : {})),
      distinctUntilChanged(isEqualAddresses)
    );

  public getAddressForChainType(chainType: ChainType): string | null {
    if (!this.userAddress) {
      return null;
    }
    return this.walletConnectorService.getAddressForChainType(chainType);
  }

  constructor(
    private readonly headerStore: HeaderStore,
    private readonly walletConnectorService: WalletConnectorService,
    private readonly errorService: ErrorsService,
    private readonly gtmService: GoogleTagManagerService
  ) {
    this.initSubscriptions();
  }

  private initSubscriptions(): void {
    this.walletConnectorService.addressChange$.subscribe(address => {
      this.setCurrentUser(address, this.walletConnectorService.chainType);
    });
  }

  private setCurrentUser(address: string, chainType: ChainType): void {
    if (!compareAddresses(address, this.userAddress)) {
      this._currentUser$.next({ address, chainType });
    }
  }

  /**
   * Checks if storage contains information about user and tries to connect.
   */
  public async loadStorageUser(): Promise<void> {
    const success = await this.walletConnectorService.setupProvider();
    this._currentUser$.next(null);
    if (!success) {
      return;
    }

    this.connectWallet({ hideError: true });
  }

  public async connectWallet(options: {
    walletName?: WALLET_NAME;
    chainId?: number;
    hideError?: boolean;
  }): Promise<void> {
    try {
      if (this.userAddress) this.disconnectWallet();

      const { walletName } = options;
      if (walletName && this.walletConnectorService.provider?.walletName !== walletName) {
        this.walletConnectorService.connectProvider(walletName, options.chainId);
      }

      await this.walletConnectorService.activate();
      const { address, chainType } = this.walletConnectorService;
      this.setCurrentUser(address, chainType);

      if (walletName) {
        this.gtmService.fireConnectWalletEvent(walletName);
      }
    } catch (err) {
      this.walletConnectorService.deactivate();
      this._currentUser$.next(null);
      this.headerStore.setWalletsLoadingStatus(false); // @todo move
      if (!options.hideError) {
        this.errorService.catch(err);
      }
    }
  }

  public disconnectWallet(): void {
    this.walletConnectorService.deactivate();
    this._currentUser$.next(null);
  }

  public async setUserData(): Promise<void> {
    this._currentUser$.next({
      ...this._currentUser$.value,
      avatar: null,
      name: null
    });
  }
}
