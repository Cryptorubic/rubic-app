import { WA_WINDOW } from '@ng-web-apis/common';
import { Inject, Injectable, NgZone } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { ErrorsService } from '@core/errors/errors.service';
import { AddEvmChainParams } from '@core/services/wallets/models/add-evm-chain-params';
import { MetamaskWalletAdapter } from '@core/services/wallets/wallets-adapters/evm/metamask-wallet-adapter';
import { CoinBaseWalletAdapter } from '@core/services/wallets/wallets-adapters/evm/coin-base-wallet-adapter';
import { StoreService } from '@core/services/store/store.service';
import { RubicWindow } from '@shared/utils/rubic-window';
import { HttpService } from '@core/services/http/http.service';
import { TUI_IS_IOS } from '@taiga-ui/cdk';
import { CommonWalletAdapter } from '@core/services/wallets/wallets-adapters/common-wallet-adapter';
import { TrustWalletAdapter } from '@core/services/wallets/wallets-adapters/evm/trust-wallet-adapter';
import { WALLET_NAME } from '@core/wallets-modal/components/wallets-modal/models/wallet-name';
import { TronLinkAdapter } from '@core/services/wallets/wallets-adapters/tron/tron-link-adapter';
import { blockchainScanner } from '@shared/constants/blockchain/blockchain-scanner';
import { rpcList } from '@shared/constants/blockchain/rpc-list';
import { blockchainIcon } from '@shared/constants/blockchain/blockchain-icon';
import { defaultBlockchainData } from '@core/services/wallets/wallet-connector-service/constants/default-blockchain-data';
import { EvmWalletAdapter } from '@core/services/wallets/wallets-adapters/evm/common/evm-wallet-adapter';
import { blockchainLabel } from '@app/shared/constants/blockchain/blockchain-label';
import { UserRejectNetworkSwitchError } from '@core/errors/models/provider/user-reject-network-switch-error';
import { WalletNotInstalledError } from '@app/core/errors/models/provider/wallet-not-installed-error';
import { PhantomSolanaWalletAdapter } from '@core/services/wallets/wallets-adapters/solana/phantom-solana-wallet-adapter';
import { SolflareWalletAdapter } from '@core/services/wallets/wallets-adapters/solana/solflare-wallet-adapter';
import { SafeWalletAdapter } from '@core/services/wallets/wallets-adapters/evm/safe-wallet-adapter';
import { TonConnectAdapter } from '../wallets-adapters/ton/ton-connect-adapter';
import { WalletConnectMultichainAdapter } from '../wallets-adapters/wallet-connect/wallet-connect-multichain-adapter';
import {
  isSupportsManyChainTypes,
  SupportsManyChains
} from '@core/services/wallets/models/abstract-interfaces';
import { RubicError } from '@app/core/errors/models/rubic-error';
import { SlushWalletAdapter } from '../wallets-adapters/sui/slush-wallet-adapter';
import { SuietWalletAdapter } from '../wallets-adapters/sui/suiet-wallet-adapter';
import { MetamaskSolanaWalletAdapter } from '@core/services/wallets/wallets-adapters/solana/metamask-solana-wallet-adapter';
import {
  BLOCKCHAIN_NAME,
  blockchainId,
  BlockchainName,
  BlockchainsInfo,
  CHAIN_TYPE,
  ChainType,
  EVM_BLOCKCHAIN_NAME,
  EvmBlockchainName,
  nativeTokensList
} from '@cryptorubic/core';
import { BackpackSolanaWalletAdapter } from '../wallets-adapters/solana/backpack-solana-wallet-adapter';
import { PhantomWalletAdapter } from '../wallets-adapters/evm/phantom-wallet-adapter';
import PhantomWalletUnsupportedChainError from '@app/core/errors/models/common/phantom-wallet-unsupported-chain-error';
import { XverseWalletAdapter } from '../wallets-adapters/btc/xverse/xverse-wallet-adapter';

@Injectable({
  providedIn: 'root'
})
export class WalletConnectorService {
  private readonly networkChangeSubject$ = new BehaviorSubject<BlockchainName | null>(null);

  private readonly addressChangeSubject$ = new BehaviorSubject<string>(null);

  private privateProvider: CommonWalletAdapter;

  public get address(): string {
    return this.provider?.address;
  }

  private _selectedChainId = 1;

  private _selectedBlockchain: BlockchainName | null = null;

  public set selectedChain(blockchain: BlockchainName) {
    this._selectedBlockchain = blockchain;
    const chainId = blockchainId[blockchain];
    if (chainId) {
      this._selectedChainId = chainId;
    }
  }

  public get chainType(): ChainType {
    return this.provider?.chainType;
  }

  public get network(): BlockchainName | null {
    return this.provider?.network;
  }

  public get provider(): CommonWalletAdapter {
    return this.privateProvider;
  }

  public readonly networkChange$ = this.networkChangeSubject$.asObservable();

  public readonly addressChange$ = this.addressChangeSubject$.asObservable();

  constructor(
    private readonly storeService: StoreService,
    private readonly errorService: ErrorsService,
    private readonly httpService: HttpService,
    @Inject(WA_WINDOW) private readonly window: RubicWindow,
    @Inject(TUI_IS_IOS) private readonly isIos: boolean,
    private readonly zone: NgZone
  ) {}

  public checkIfSafeEnv(): boolean {
    const params = new URLSearchParams(this.window.location.search);
    return params.has('useSafe') ? params.get('useSafe') === 'true' : false;
  }

  /**
   * Setups provider based on local storage.
   */
  public async setupProvider(): Promise<boolean> {
    const isSafeEnv = this.checkIfSafeEnv();
    console.info('isSafeEnv: ', isSafeEnv);
    const provider = this.storeService.getItem('RUBIC_PROVIDER');
    if (!provider && !isSafeEnv) {
      return false;
    }
    this.connectProvider(isSafeEnv ? WALLET_NAME.SAFE : provider);
    return true;
  }

  public connectProvider(walletName: WALLET_NAME, chainId?: number): void {
    this.privateProvider = this.createWalletAdapter(walletName, chainId || this._selectedChainId);
  }

  private createWalletAdapter(walletName: WALLET_NAME, _chainId?: number): CommonWalletAdapter {
    const defaultConstructorParameters = [
      this.addressChangeSubject$,
      this.networkChangeSubject$,
      this.errorService,
      this.zone,
      this.window
    ] as const;

    if (walletName === WALLET_NAME.METAMASK) {
      return new MetamaskWalletAdapter(...defaultConstructorParameters);
    }

    if (walletName === WALLET_NAME.METAMASK_SOLANA) {
      return new MetamaskSolanaWalletAdapter(...defaultConstructorParameters, this.storeService);
    }

    if (walletName === WALLET_NAME.WALLET_CONNECT) {
      return new WalletConnectMultichainAdapter(...defaultConstructorParameters, () =>
        this._selectedBlockchain ? BlockchainsInfo.getChainType(this._selectedBlockchain) : null
      );
    }

    if (walletName === WALLET_NAME.COIN_BASE) {
      return new CoinBaseWalletAdapter(...defaultConstructorParameters);
    }

    if (walletName === WALLET_NAME.TRUST_WALLET) {
      return new TrustWalletAdapter(...defaultConstructorParameters, this.isIos);
    }

    if (walletName === WALLET_NAME.TRON_LINK) {
      return new TronLinkAdapter(...defaultConstructorParameters);
    }

    if (walletName === WALLET_NAME.PHANTOM) {
      return new PhantomWalletAdapter(...defaultConstructorParameters);
    }

    if (walletName === WALLET_NAME.PHANTOM_SOLANA) {
      return new PhantomSolanaWalletAdapter(...defaultConstructorParameters);
    }

    if (walletName === WALLET_NAME.SOLFLARE) {
      return new SolflareWalletAdapter(...defaultConstructorParameters);
    }

    if (walletName === WALLET_NAME.SAFE) {
      return new SafeWalletAdapter(...defaultConstructorParameters);
    }

    if (walletName === WALLET_NAME.TON_CONNECT) {
      return new TonConnectAdapter(
        ...defaultConstructorParameters,
        this.httpService,
        this.storeService
      );
    }

    if (walletName === WALLET_NAME.SLUSH) {
      return new SlushWalletAdapter(...defaultConstructorParameters);
    }
    if (walletName === WALLET_NAME.SUIET_WALLET) {
      return new SuietWalletAdapter(...defaultConstructorParameters);
    }

    if (walletName === WALLET_NAME.BACKPACK) {
      return new BackpackSolanaWalletAdapter(...defaultConstructorParameters, this.storeService);
    }

    if (walletName === WALLET_NAME.XVERSE) {
      return new XverseWalletAdapter(...defaultConstructorParameters);
    }

    this.errorService.catch(new WalletNotInstalledError());
  }

  public async activate(): Promise<void> {
    await this.provider.activate();
    if (
      this.provider.walletName !== WALLET_NAME.SAFE &&
      this.provider.walletName !== WALLET_NAME.TON_CONNECT
    ) {
      this.storeService.setItem('RUBIC_PROVIDER', this.provider.walletName);
    }
  }

  public deactivate(): void {
    this.storeService.deleteItem('RUBIC_PROVIDER');
    this.storeService.deleteItem('RUBIC_CHAIN_ID');
    return this.provider?.deactivate();
  }

  /**
   * Chain types with accounts in current connection.
   * Multichain wallets (e.g. WalletConnect EVM + TON) return several, others only the active one.
   */
  public get connectedChainTypes(): ChainType[] {
    if (!this.provider?.address) {
      return [];
    }
    if (isSupportsManyChainTypes(this.provider)) {
      return this.provider.supportedChainTypes;
    }
    return this.chainType ? [this.chainType] : [];
  }

  /**
   * @returns connected account address for chain type, not only for the active one.
   */
  public getAddressForChainType(chainType: ChainType): string | null {
    if (!this.provider?.address || !chainType) {
      return null;
    }
    if (isSupportsManyChainTypes(this.provider)) {
      return this.provider.getAddressByChainType(chainType);
    }
    return chainType === this.chainType ? this.address : null;
  }

  /**
   * Checks if connected wallet works with blockchain.
   * Multichain wallets approve only part of requested blockchains, others are checked by chain type.
   */
  public isBlockchainSupportedByWallet(blockchain: BlockchainName): boolean {
    if (!this.provider?.address || !blockchain) {
      return false;
    }
    if (isSupportsManyChainTypes(this.provider)) {
      return this.provider.getSupportedBlockchains().includes(blockchain);
    }
    try {
      return BlockchainsInfo.getChainType(blockchain) === this.chainType;
    } catch {
      return false;
    }
  }

  /**
   * @returns connected account address for blockchain, or null if wallet does not support it.
   */
  public getAddressForBlockchain(blockchain: BlockchainName): string | null {
    if (!this.isBlockchainSupportedByWallet(blockchain)) {
      return null;
    }
    return this.getAddressForChainType(BlockchainsInfo.getChainType(blockchain));
  }

  /**
   * @returns blockchains approved by multichain wallet, or null if wallet is not limited by approved list.
   */
  public getSupportedBlockchains(): BlockchainName[] | null {
    return isSupportsManyChainTypes(this.provider) ? this.provider.getSupportedBlockchains() : null;
  }

  public getConnectedAddresses(): Partial<Record<ChainType, string>> {
    return this.connectedChainTypes.reduce<Partial<Record<ChainType, string>>>((acc, chainType) => {
      const address = this.getAddressForChainType(chainType);
      if (address) {
        acc[chainType] = address;
      }
      return acc;
    }, {});
  }

  public getBlockchainsBasedOnWallet(): BlockchainName[] {
    if (this.chainType === CHAIN_TYPE.EVM) {
      return Object.values(EVM_BLOCKCHAIN_NAME);
    }
    if (this.chainType === CHAIN_TYPE.TRON) {
      return [BLOCKCHAIN_NAME.TRON];
    }
    if (this.chainType === CHAIN_TYPE.SOLANA) {
      return [BLOCKCHAIN_NAME.SOLANA];
    }
    if (this.chainType === CHAIN_TYPE.TON) {
      return [BLOCKCHAIN_NAME.TON];
    }
    if (this.chainType === CHAIN_TYPE.BITCOIN) {
      return [BLOCKCHAIN_NAME.BITCOIN];
    }
    if (this.chainType === CHAIN_TYPE.STELLAR) {
      return [BLOCKCHAIN_NAME.STELLAR];
    }

    throw new Error('Blockchain is not supported');
  }

  /**
   * Checks if connected wallet can be switched to blockchain without reconnect:
   * either EVM -> EVM network switch, or chain type switch in multichain wallet (e.g. WalletConnect EVM <-> TON).
   */
  public canSwitchChain(blockchain: BlockchainName): boolean {
    if (!this.provider || !blockchain) {
      return false;
    }
    if (
      isSupportsManyChainTypes(this.provider) &&
      !this.isBlockchainSupportedByWallet(blockchain)
    ) {
      return false;
    }
    const targetChainType = BlockchainsInfo.getChainType(blockchain);
    if (targetChainType === this.chainType) {
      return targetChainType === CHAIN_TYPE.EVM;
    }
    return (
      isSupportsManyChainTypes(this.provider) &&
      this.provider.supportedChainTypes.includes(targetChainType)
    );
  }

  /**
   * Prompts the user to switch the network, or add it to the wallet if the network has not been added yet.
   * For multichain wallets also switches chain type (e.g. EVM <-> TON) if it's needed.
   * @param blockchain Chain to switch to.
   * @param customRpcUrl Custom rpc to add to user wallet.
   * @return True if the network switch was successful, otherwise false.
   */
  public async switchChain(blockchain: BlockchainName, customRpcUrl?: string): Promise<boolean> {
    const targetChainType = BlockchainsInfo.getChainType(blockchain);

    // Network is not approved in WalletConnect session: wallet rejects switch and add requests.
    if (
      isSupportsManyChainTypes(this.provider) &&
      !this.isBlockchainSupportedByWallet(blockchain)
    ) {
      this.errorService.catch(
        new RubicError(`${blockchainLabel[blockchain]} is not supported by connected wallet.`)
      );
      return false;
    }

    if (isSupportsManyChainTypes(this.provider) && this.chainType !== targetChainType) {
      try {
        await this.provider.switchChainType(targetChainType);
      } catch (err) {
        this.errorService.catch(err);
        return false;
      }
      if (targetChainType !== CHAIN_TYPE.EVM || this.network === blockchain) {
        return true;
      }
    }

    if (this.chainType !== CHAIN_TYPE.EVM || !BlockchainsInfo.isEvmBlockchainName(blockchain)) {
      throw new RubicError("Can't switch chain in non evm wallet!");
    }
    const evmBlockchainName = blockchain;
    const provider = this.provider as unknown as SupportsManyChains<AddEvmChainParams>;
    const chainId = `0x${blockchainId[evmBlockchainName].toString(16)}`;

    try {
      await provider.switchChain(chainId);
      return true;
    } catch (switchError) {
      if (switchError.code === 4902) {
        try {
          await this.addChain(evmBlockchainName, customRpcUrl);
          await provider.switchChain(chainId);
          return true;
        } catch (err) {
          this.errorService.catch(err);
        }
      } else if (switchError.code === 4001) {
        this.errorService.catch(new UserRejectNetworkSwitchError());
      } else if (
        switchError.message.includes('The Provider is not connected to the requested chain') &&
        this.provider instanceof PhantomWalletAdapter
      ) {
        this.errorService.catch(new PhantomWalletUnsupportedChainError(evmBlockchainName));
      } else {
        this.errorService.catch(switchError);
      }
    }
    return false;
  }

  /**
   * Adds new network through wallet provider.
   * @param evmBlockchainName Chain to switch to.
   * @param customRpcUrl Custom rpc to add to user wallet.
   */
  public async addChain(
    evmBlockchainName: EvmBlockchainName,
    customRpcUrl?: string
  ): Promise<void> {
    const params = this.getRpcParams(evmBlockchainName, customRpcUrl);
    await (this.provider as EvmWalletAdapter).addChain(params);
  }

  private getRpcParams(
    evmBlockchainName: EvmBlockchainName,
    customRpcUrl?: string
  ): AddEvmChainParams {
    const chainId = blockchainId[evmBlockchainName];
    const nativeCoin = nativeTokensList[evmBlockchainName];
    const scannerUrl = blockchainScanner[evmBlockchainName].baseUrl;
    const icon = blockchainIcon[evmBlockchainName];

    let chainName = blockchainLabel[evmBlockchainName];
    let rpcUrl: string;
    const defaultData = defaultBlockchainData[evmBlockchainName];

    if (customRpcUrl) {
      chainName = blockchainLabel[evmBlockchainName] + ' Protected';
      rpcUrl = customRpcUrl;
    } else if (defaultData) {
      chainName = defaultData.name;
      rpcUrl = defaultData.rpc;
    } else {
      rpcUrl = rpcList[evmBlockchainName][0];
    }

    return {
      chainId: `0x${chainId.toString(16)}`,
      chainName,
      nativeCurrency: {
        name: nativeCoin.name,
        symbol: nativeCoin.symbol,
        decimals: 18
      },
      rpcUrls: [rpcUrl],
      blockExplorerUrls: [scannerUrl],
      iconUrls: [`${this.window.location.origin}/${icon}`]
    };
  }
}
