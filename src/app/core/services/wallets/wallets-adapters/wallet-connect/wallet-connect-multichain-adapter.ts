import { NgZone } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Address } from '@ton/core';
import UniversalProvider from '@walletconnect/universal-provider';
import type { AppKit } from '@reown/appkit/core';
import {
  BLOCKCHAIN_NAME,
  BlockchainName,
  BlockchainsInfo,
  blockchainId,
  CHAIN_TYPE,
  ChainType,
  EVM_BLOCKCHAIN_NAME,
  EvmBlockchainName
} from '@cryptorubic/core';
import { CommonWalletAdapter } from '@core/services/wallets/wallets-adapters/common-wallet-adapter';
import { WALLET_NAME } from '@core/wallets-modal/components/wallets-modal/models/wallet-name';
import { ErrorsService } from '@core/errors/errors.service';
import { RubicWindow } from '@shared/utils/rubic-window';
import { RubicError } from '@core/errors/models/rubic-error';
import { WalletlinkError } from '@core/errors/models/provider/walletlink-error';
import { AddEvmChainParams } from '@core/services/wallets/models/add-evm-chain-params';
import {
  SupportsManyChains,
  SupportsManyChainTypes
} from '@core/services/wallets/models/abstract-interfaces';
import { WALLET_CONNECT_SUPPORTED_CHAINS } from '@core/services/wallets/constants/evm-chain-ids';
import { rpcList } from '@shared/constants/blockchain/rpc-list';
import { RubicAny } from '@shared/models/utility-types/rubic-any';
import {
  WALLET_CONNECT_METADATA,
  WALLET_CONNECT_PROJECT_ID
} from '@core/services/wallets/wallets-adapters/wallet-connect/wallet-connect-config';

const EVM_NAMESPACE = 'eip155';

const TON_NAMESPACE = 'ton';

const TON_MAINNET_CAIP_ID = 'ton:-239';

const EVM_METHODS = [
  'eth_sendTransaction',
  'eth_signTransaction',
  'eth_sendRawTransaction',
  'eth_sign',
  'personal_sign',
  'eth_signTypedData',
  'eth_signTypedData_v3',
  'eth_signTypedData_v4',
  'eth_accounts',
  'eth_requestAccounts',
  'wallet_switchEthereumChain',
  'wallet_addEthereumChain',
  'wallet_watchAsset',
  'wallet_getCapabilities',
  'wallet_sendCalls',
  'wallet_getCallsStatus'
];

const EVM_EVENTS = ['chainChanged', 'accountsChanged'];

const TON_METHODS = ['ton_sendMessage', 'ton_signData'];

const NAMESPACE_BY_CHAIN_TYPE: Partial<Record<ChainType, string>> = {
  [CHAIN_TYPE.EVM]: EVM_NAMESPACE,
  [CHAIN_TYPE.TON]: TON_NAMESPACE
};

const STORAGE_PREFIX = 'rubic-wc-multichain';

let universalProviderPromise: Promise<UniversalProvider> | null = null;

let appKitPromise: Promise<AppKit> | null = null;

function getUniversalProvider(): Promise<UniversalProvider> {
  if (!universalProviderPromise) {
    universalProviderPromise = UniversalProvider.init({
      projectId: WALLET_CONNECT_PROJECT_ID,
      metadata: WALLET_CONNECT_METADATA,
      customStoragePrefix: STORAGE_PREFIX
    }).catch(err => {
      universalProviderPromise = null;
      throw err;
    });
  }
  return universalProviderPromise;
}

function getAppKit(universalProvider: UniversalProvider): Promise<AppKit> {
  if (!appKitPromise) {
    appKitPromise = Promise.all([import('@reown/appkit/core'), import('@reown/appkit/networks')])
      .then(([{ createAppKit }, { mainnet, ton }]) =>
        createAppKit({
          projectId: WALLET_CONNECT_PROJECT_ID,
          metadata: WALLET_CONNECT_METADATA,
          networks: [mainnet, ton],
          universalProvider,
          manualWCControl: true,
          allowUnsupportedChain: true,
          themeMode: 'dark',
          features: {
            analytics: false,
            email: false,
            socials: false,
            swaps: false,
            onramp: false
          }
        })
      )
      .catch(err => {
        appKitPromise = null;
        throw err;
      });
  }
  return appKitPromise;
}

interface TonConnectMessage {
  address: string;
  amount: string;
  payload?: string;
  stateInit?: string;
}

interface WalletConnectTonWallet {
  sendTransaction(tx: {
    validUntil?: number;
    messages: TonConnectMessage[];
  }): Promise<{ boc: string }>;
}

interface WalletConnectEvmWallet {
  request<T = unknown>(args: { method: string; params?: unknown }): Promise<T>;
  on(event: string, listener: (...args: RubicAny[]) => void): void;
  removeListener(event: string, listener: (...args: RubicAny[]) => void): void;
}

/**
 * WalletConnect v2 adapter with one session for EVM and TON namespaces.
 */
export class WalletConnectMultichainAdapter
  extends CommonWalletAdapter<RubicAny>
  implements SupportsManyChains<AddEvmChainParams>, SupportsManyChainTypes
{
  public readonly walletName = WALLET_NAME.WALLET_CONNECT;

  private activeChainType: ChainType = CHAIN_TYPE.EVM;

  public get chainType(): ChainType {
    return this.activeChainType;
  }

  public get supportedChainTypes(): ChainType[] {
    return (Object.keys(NAMESPACE_BY_CHAIN_TYPE) as ChainType[]).filter(
      chainType => this.getNamespaceAccounts(NAMESPACE_BY_CHAIN_TYPE[chainType]).length > 0
    );
  }

  private provider: UniversalProvider | null = null;

  private evmChainId: number | null = null;

  private readonly evmWallet: WalletConnectEvmWallet = {
    request: <T>(args: { method: string; params?: unknown }) =>
      this.provider.request<T>(args as RubicAny, `${EVM_NAMESPACE}:${this.evmChainId}`),
    on: (event, listener) => this.provider.on(event, listener),
    removeListener: (event, listener) => this.provider.removeListener(event, listener)
  };

  private readonly tonWallet: WalletConnectTonWallet = {
    sendTransaction: tx => this.sendTonTransaction(tx)
  };

  private readonly onChainChanged = (chainReference: string | number): void => {
    const chainId = Number(chainReference);
    const blockchain = BlockchainsInfo.getBlockchainNameById(chainId);
    if (!blockchain || !BlockchainsInfo.isEvmBlockchainName(blockchain)) {
      return;
    }
    this.evmChainId = chainId;
    if (this.activeChainType === CHAIN_TYPE.EVM) {
      this.zone.run(() => this.applyChainType(CHAIN_TYPE.EVM));
    }
  };

  private readonly onAccountsChanged = (accounts: string[]): void => {
    const [account] = accounts ?? [];
    if (this.activeChainType === CHAIN_TYPE.EVM && account?.startsWith('0x')) {
      this.zone.run(() => {
        this.selectedAddress = account;
        this.onAddressChanges$.next(this.selectedAddress);
      });
    }
  };

  private readonly onSessionUpdate = (): void => {
    this.zone.run(() => {
      const supported = this.supportedChainTypes;
      if (!supported.length) {
        this.deactivate();
        return;
      }
      this.applyChainType(
        supported.includes(this.activeChainType) ? this.activeChainType : supported[0]
      );
    });
  };

  private readonly onSessionDelete = (): void => {
    this.zone.run(() => this.deactivate());
  };

  constructor(
    onAddressChanges$: BehaviorSubject<string>,
    onNetworkChanges$: BehaviorSubject<BlockchainName | null>,
    errorsService: ErrorsService,
    zone: NgZone,
    window: RubicWindow,
    private readonly getPreferredChainType: () => ChainType | null
  ) {
    super(onAddressChanges$, onNetworkChanges$, errorsService, zone, window);
  }

  public async activate(): Promise<void> {
    this.provider = await getUniversalProvider();

    if (!this.provider.session || !this.supportedChainTypes.length) {
      await this.connectWithQrModal();
    }

    const supported = this.supportedChainTypes;
    if (!supported.length) {
      await this.provider.disconnect().catch(() => {});
      throw new RubicError('Selected wallet does not support EVM or TON via WalletConnect.');
    }

    this.evmChainId = this.getSessionEvmChainId();
    this.isEnabled = true;
    this.subscribeOnProviderEvents();

    const preferred = this.getPreferredChainType?.();
    const initialChainType = supported.includes(preferred)
      ? preferred
      : supported.includes(CHAIN_TYPE.EVM)
        ? CHAIN_TYPE.EVM
        : supported[0];
    this.applyChainType(initialChainType);
  }

  public async deactivate(): Promise<void> {
    if (this.provider) {
      this.unsubscribeFromProviderEvents();
      if (this.provider.session) {
        await this.provider.disconnect().catch(() => {});
      }
    }
    if (appKitPromise) {
      await appKitPromise.then(modal => modal.resetWcConnection()).catch(() => {});
    }
    this.evmChainId = null;
    this.activeChainType = CHAIN_TYPE.EVM;
    super.deactivate();
  }

  public async switchChainType(chainType: ChainType): Promise<void> {
    if (!this.supportedChainTypes.includes(chainType)) {
      throw new RubicError(`Connected wallet does not support ${chainType} via WalletConnect.`);
    }
    if (chainType !== this.activeChainType) {
      this.applyChainType(chainType);
    }
  }

  public async switchChain(chainId: string): Promise<void> {
    this.checkEvmIsActive();
    await this.evmWallet.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId }]
    });
  }

  public async addChain(params: AddEvmChainParams): Promise<void> {
    this.checkEvmIsActive();
    await this.evmWallet.request({
      method: 'wallet_addEthereumChain',
      params: [params]
    });
  }

  public getAddressByChainType(chainType: ChainType): string | null {
    if (!this.isEnabled) {
      return null;
    }
    if (chainType === this.activeChainType) {
      return this.selectedAddress ?? null;
    }
    if (chainType === CHAIN_TYPE.TON) {
      return this.getTonFriendlyAddress();
    }
    if (chainType === CHAIN_TYPE.EVM) {
      return this.getAccountAddress(EVM_NAMESPACE, `${EVM_NAMESPACE}:${this.evmChainId}`);
    }
    return null;
  }

  public getSupportedBlockchains(): BlockchainName[] {
    if (!this.isEnabled) {
      return [];
    }
    const blockchains: BlockchainName[] = this.getApprovedEvmChainIds()
      .map(chainId => BlockchainsInfo.getBlockchainNameById(chainId))
      .filter(
        (blockchain): blockchain is EvmBlockchainName =>
          Boolean(blockchain) && BlockchainsInfo.isEvmBlockchainName(blockchain)
      );
    if (this.getNamespaceAccounts(TON_NAMESPACE).length) {
      blockchains.push(BLOCKCHAIN_NAME.TON);
    }
    return blockchains;
  }

  /**
   * @returns EVM chain ids approved in session: `namespaces.eip155.chains`, or chain ids of accounts.
   */
  private getApprovedEvmChainIds(): number[] {
    const namespace = this.provider?.session?.namespaces?.[EVM_NAMESPACE];
    if (!namespace) {
      return [];
    }
    const caipChains = namespace.chains?.length
      ? namespace.chains
      : namespace.accounts.map(account => account.split(':').slice(0, 2).join(':'));
    const chainIds = caipChains
      .map(caipChain => Number(caipChain.split(':')[1]))
      .filter(chainId => Number.isFinite(chainId) && chainId > 0);
    return [...new Set(chainIds)];
  }

  private getTonFriendlyAddress(): string | null {
    const tonAccount = this.getAccountAddress(TON_NAMESPACE);
    if (!tonAccount) {
      return null;
    }
    try {
      return Address.parse(tonAccount).toString({ bounceable: false, urlSafe: true });
    } catch {
      return null;
    }
  }

  private applyChainType(chainType: ChainType): void {
    this.activeChainType = chainType;

    if (chainType === CHAIN_TYPE.TON) {
      this.wallet = this.tonWallet;
      this.selectedChain = BLOCKCHAIN_NAME.TON;
      this.selectedAddress = this.getTonFriendlyAddress();
    } else {
      this.wallet = this.evmWallet;
      this.selectedChain =
        (BlockchainsInfo.getBlockchainNameById(this.evmChainId) as EvmBlockchainName) ?? null;
      this.selectedAddress = this.getAccountAddress(
        EVM_NAMESPACE,
        `${EVM_NAMESPACE}:${this.evmChainId}`
      );
    }

    this.onAddressChanges$.next(this.selectedAddress);
    this.onNetworkChanges$.next(this.selectedChain);
  }

  private checkEvmIsActive(): void {
    if (this.activeChainType !== CHAIN_TYPE.EVM) {
      throw new RubicError("Can't switch chain in non evm wallet!");
    }
  }

  private async connectWithQrModal(): Promise<void> {
    const modal = await getAppKit(this.provider);
    modal.resetWcConnection();

    try {
      await new Promise<void>((resolve, reject) => {
        let isSettled = false;
        let unsubscribe: () => void = () => {};
        const settle = (callback: () => void): void => {
          if (!isSettled) {
            isSettled = true;
            unsubscribe();
            callback();
          }
        };

        modal.open();
        unsubscribe = modal.subscribeState(state => {
          if (!state.open && !this.provider.session) {
            settle(() => reject(new WalletlinkError()));
          }
        });

        this.provider
          .connect({ optionalNamespaces: this.getOptionalNamespaces() })
          .then(() => settle(resolve))
          .catch(err => settle(() => reject(err)));
      });
    } finally {
      modal.close();
    }
  }

  private getOptionalNamespaces(): Parameters<
    UniversalProvider['connect']
  >[0]['optionalNamespaces'] {
    const rpcMap = Object.values(EVM_BLOCKCHAIN_NAME).reduce<Record<string, string>>(
      (acc, blockchain) => {
        const id = blockchainId[blockchain];
        const rpc = rpcList[blockchain]?.[0];
        if (WALLET_CONNECT_SUPPORTED_CHAINS.includes(id) && rpc) {
          acc[id] = rpc;
        }
        return acc;
      },
      {}
    );

    return {
      [EVM_NAMESPACE]: {
        chains: WALLET_CONNECT_SUPPORTED_CHAINS.map(id => `${EVM_NAMESPACE}:${id}`),
        methods: EVM_METHODS,
        events: EVM_EVENTS,
        rpcMap
      },
      [TON_NAMESPACE]: {
        chains: [TON_MAINNET_CAIP_ID],
        methods: TON_METHODS,
        events: []
      }
    };
  }

  private subscribeOnProviderEvents(): void {
    this.unsubscribeFromProviderEvents();
    this.provider.on('chainChanged', this.onChainChanged);
    this.provider.on('accountsChanged', this.onAccountsChanged);
    this.provider.on('session_update', this.onSessionUpdate);
    this.provider.on('session_delete', this.onSessionDelete);
  }

  private unsubscribeFromProviderEvents(): void {
    this.provider.off('chainChanged', this.onChainChanged);
    this.provider.off('accountsChanged', this.onAccountsChanged);
    this.provider.off('session_update', this.onSessionUpdate);
    this.provider.off('session_delete', this.onSessionDelete);
  }

  /**
   * @returns CAIP-10 accounts of namespace, e.g. `eip155:1:0x...` or `ton:-239:UQ...`.
   */
  private getNamespaceAccounts(namespace: string): string[] {
    return this.provider?.session?.namespaces?.[namespace]?.accounts ?? [];
  }

  private getAccountAddress(namespace: string, caipChainId?: string): string | null {
    const accounts = this.getNamespaceAccounts(namespace);
    const account =
      (caipChainId && accounts.find(acc => acc.startsWith(`${caipChainId}:`))) ?? accounts[0];
    return account ? account.split(':').slice(2).join(':') : null;
  }

  private getSessionEvmChainId(): number | null {
    const defaultChain = (this.provider.namespaces?.[EVM_NAMESPACE] as RubicAny)?.defaultChain;
    const [firstAccount] = this.getNamespaceAccounts(EVM_NAMESPACE);
    const chainId = Number(defaultChain ?? firstAccount?.split(':')[1]);
    return Number.isFinite(chainId) && chainId > 0 ? chainId : null;
  }

  private async sendTonTransaction({
    validUntil,
    messages
  }: {
    validUntil?: number;
    messages: TonConnectMessage[];
  }): Promise<{ boc: string }> {
    try {
      const result = await this.provider.request<string | { boc?: string; result?: string }>(
        {
          method: 'ton_sendMessage',
          params: [
            {
              valid_until: validUntil,
              from: this.getAccountAddress(TON_NAMESPACE),
              messages
            }
          ]
        },
        TON_MAINNET_CAIP_ID
      );
      return { boc: typeof result === 'string' ? result : (result.boc ?? result.result) };
    } catch (err) {
      const error = err as { code?: number; message?: string };
      const isUserReject =
        error?.code === 4001 ||
        error?.code === 5000 ||
        /reject|denied|cancel/i.test(error?.message ?? '');
      throw isUserReject ? new Error('Reject request') : err;
    }
  }
}
