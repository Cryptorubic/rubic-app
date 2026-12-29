import {
  BLOCKCHAIN_NAME,
  EvmBlockchainName,
  TronBlockchainName,
  SolanaBlockchainName,
  TonBlockchainName,
  BitcoinBlockchainName,
  SuiBlockchainName,
  StellarBlockchainName
} from '@cryptorubic/core';
import { StellarRpcProvider } from 'node_modules/@cryptorubic/web3/src/lib/adapter/adapters/adapter-stellar/models/stellar-rpc-provider';
import { TronWebProvider } from 'node_modules/@cryptorubic/web3/src/lib/adapter/adapters/adapter-tron/models/tron-web-provider';

export const rpcList: Record<EvmBlockchainName, string[]> &
  Record<TronBlockchainName, TronWebProvider[]> &
  Record<SolanaBlockchainName, string[]> &
  Record<TonBlockchainName, string[]> &
  Record<BitcoinBlockchainName, string[]> &
  Record<SuiBlockchainName, string[]> &
  Record<StellarBlockchainName, StellarRpcProvider[]> = {
  [BLOCKCHAIN_NAME.ETHEREUM]: [
    'https://x-api.rubic.exchange/drpc/ethereum?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4',
    'https://rpc.ankr.com/eth/a569c6f7d83a39592921667624975861dbc1764ce94dac1304793f5945fab681'
  ],
  [BLOCKCHAIN_NAME.BINANCE_SMART_CHAIN]: [
    'https://x-api.rubic.exchange/drpc/binance-smart-chain?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4',
    'https://bsc-dataseed.bnbchain.org'
  ],
  [BLOCKCHAIN_NAME.POLYGON]: [
    'https://x-api.rubic.exchange/drpc/polygon?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4',
    'https://1rpc.io/matic'
  ],
  [BLOCKCHAIN_NAME.HARMONY]: [
    'https://rpc.ankr.com/harmony/a569c6f7d83a39592921667624975861dbc1764ce94dac1304793f5945fab681',
    'https://api.harmony.one',
    'https://api.s0.t.hmny.io/'
  ],
  [BLOCKCHAIN_NAME.AVALANCHE]: [
    'https://x-api.rubic.exchange/drpc/avalanche?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4',
    'https://1rpc.io/avax/c'
  ],
  [BLOCKCHAIN_NAME.MOONRIVER]: [
    'https://moonriver.public.blastapi.io',
    'https://moonriver.unitedbloc.com:2000',
    'https://moonriver-rpc.publicnode.com',
    'https://moonriver.api.onfinality.io/public',
    'https://x-api.rubic.exchange/drpc/moonriver?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.FANTOM]: [
    'https://rpc.ankr.com/fantom/a569c6f7d83a39592921667624975861dbc1764ce94dac1304793f5945fab681',
    'https://1rpc.io/ftm',
    'https://x-api.rubic.exchange/drpc/fantom?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.ARBITRUM]: [
    'https://x-api.rubic.exchange/drpc/arbitrum?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4',
    'https://arb1.arbitrum.io/rpc'
  ],
  [BLOCKCHAIN_NAME.AURORA]: [
    'https://mainnet.aurora.dev',
    'https://x-api.rubic.exchange/drpc/aurora?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.TELOS]: [
    'https://mainnet.telos.net/evm',
    'https://rpc1.eu.telos.net/evm',
    'https://rpc2.eu.telos.net/evm',
    'https://rpc1.us.telos.net/evm',
    'https://rpc1.us.telos.net/evm'
  ],
  [BLOCKCHAIN_NAME.OPTIMISM]: [
    'https://x-api.rubic.exchange/drpc/optimistic-ethereum?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4',
    'https://mainnet.optimism.io'
  ],
  [BLOCKCHAIN_NAME.CRONOS]: [
    'https://evm-cronos.crypto.org',
    'https://x-api.rubic.exchange/drpc/cronos?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.OKE_X_CHAIN]: ['https://exchainrpc.okex.org'],
  [BLOCKCHAIN_NAME.GNOSIS]: [
    'https://rpc.ankr.com/gnosis/a569c6f7d83a39592921667624975861dbc1764ce94dac1304793f5945fab681',
    'https://x-api.rubic.exchange/drpc/xdai?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.FUSE]: [
    'https://fuse-pokt.nodies.app',
    'https://rpc.fuse.io',
    'https://x-api.rubic.exchange/drpc/fuse?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.MOONBEAM]: [
    'https://rpc.ankr.com/moonbeam/a569c6f7d83a39592921667624975861dbc1764ce94dac1304793f5945fab681',
    'https://moonbeam.publicnode.com',
    'https://1rpc.io/glmr',
    'https://x-api.rubic.exchange/drpc/moonbeam?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.CELO]: [
    'https://rpc.ankr.com/celo/a569c6f7d83a39592921667624975861dbc1764ce94dac1304793f5945fab681'
  ],
  [BLOCKCHAIN_NAME.BOBA]: [
    'https://mainnet.boba.network',
    'https://lightning-replica.boba.network'
  ],
  [BLOCKCHAIN_NAME.BOBA_BSC]: ['https://bnb.boba.network'],
  [BLOCKCHAIN_NAME.ASTAR_EVM]: [
    'https://evm.astar.network/',
    'https://astar.public.blastapi.io',
    'https://rpc.astar.network:8545'
  ],
  [BLOCKCHAIN_NAME.KAVA]: [
    'https://evm.kava.io',
    'https://x-api.rubic.exchange/drpc/kava?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.TRON]: [
    // {
    //   fullHost:
    //     'https://rpc.ankr.com/premium-http/tron/a569c6f7d83a39592921667624975861dbc1764ce94dac1304793f5945fab681'
    // },
    // {
    //   fullHost: 'https://go.getblock.io/adeeade0e28e4b879ac4340637e0946d'
    // },
    // {
    //   fullHost: 'https://api.trongrid.io'
    // }
    {
      fullHost: 'https://x-api.rubic.exchange/trongrid'
    }
  ],
  [BLOCKCHAIN_NAME.BITGERT]: [
    'https://serverrpc.com',
    'https://dedicated.brisescan.com/',
    'https://rpc-bitgert-vefi.com',
    'https://rpc.icecreamswap.com',
    'https://mainnet-rpc.brisescan.com',
    'https://chainrpc.com'
  ],
  [BLOCKCHAIN_NAME.OASIS]: ['https://emerald.oasis.dev'],
  [BLOCKCHAIN_NAME.METIS]: [
    'https://rpc.ankr.com/metis/a569c6f7d83a39592921667624975861dbc1764ce94dac1304793f5945fab681',
    'https://andromeda.metis.io/?owner=1088',
    'https://metis-mainnet.public.blastapi.io',
    'https://x-api.rubic.exchange/drpc/metis?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.DFK]: [
    'https://subnets.avax.network/defi-kingdoms/dfk-chain/rpc',
    'https://avax-dfk.gateway.pokt.network/v1/lb/6244818c00b9f0003ad1b619/ext/bc/q2aTwKuyzgs8pynF7UXBZCU7DejbZbZ6EUyHr3JQzYgwNPUPi/rpc'
  ],
  [BLOCKCHAIN_NAME.KLAYTN]: [
    'https://rpc.ankr.com/klaytn/a569c6f7d83a39592921667624975861dbc1764ce94dac1304793f5945fab681',
    'https://x-api.rubic.exchange/drpc/klaytn?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.VELAS]: ['https://evmexplorer.velas.com/rpc', 'https://explorer.velas.com/rpc'],
  [BLOCKCHAIN_NAME.SYSCOIN]: [
    'https://rpc.ankr.com/syscoin/a569c6f7d83a39592921667624975861dbc1764ce94dac1304793f5945fab681',
    'https://rpc.syscoin.org'
  ],
  [BLOCKCHAIN_NAME.ETHEREUM_CLASSIC]: [
    'https://besu-at.etc-network.info',
    'https://geth-at.etc-network.info'
  ],
  [BLOCKCHAIN_NAME.FLARE]: [
    'https://rpc.ankr.com/flare/a569c6f7d83a39592921667624975861dbc1764ce94dac1304793f5945fab681',
    'https://flare.rpc.thirdweb.com',
    'https://flare-api.flare.network/ext/C/rpc'
  ],
  [BLOCKCHAIN_NAME.IOTEX]: ['https://pokt-api.iotex.io'],
  [BLOCKCHAIN_NAME.THETA]: ['https://eth-rpc-api.thetatoken.org/rpc'],
  // [BLOCKCHAIN_NAME.BITCOIN_CASH]: [
  //   'https://smartbch.greyh.at',
  //   'https://smartbch.fountainhead.cash/mainnet'
  // ],
  [BLOCKCHAIN_NAME.ZK_SYNC]: [
    'https://x-api.rubic.exchange/drpc/zksync?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4',
    'https://mainnet.era.zksync.io'
  ],
  [BLOCKCHAIN_NAME.PULSECHAIN]: ['https://rpc.pulsechain.com', 'https://pulsechain.publicnode.com'],
  [BLOCKCHAIN_NAME.LINEA]: [
    'https://x-api.rubic.exchange/drpc/linea?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4',
    'https://linea-mainnet.infura.io/v3/30f7c1536c48439b834bb59e7dfe7d71',
    'https://linea.drpc.org',
    'https://linea.blockpi.network/v1/rpc/public'
  ],
  [BLOCKCHAIN_NAME.BASE]: [
    'https://x-api.rubic.exchange/drpc/base?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4',
    'https://mainnet.base.org',
    'https://1rpc.io/base',
    'https://base.blockpi.network/v1/rpc/public',
    'https://base-mainnet.public.blastapi.io'
  ],
  [BLOCKCHAIN_NAME.MANTLE]: [
    'https://rpc.ankr.com/mantle/a569c6f7d83a39592921667624975861dbc1764ce94dac1304793f5945fab681',
    'https://1rpc.io/mantle',
    'https://mantle-mainnet.public.blastapi.io',
    'https://mantle.publicnode.com',
    'https://x-api.rubic.exchange/drpc/mantle?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.FUJI]: [
    'https://endpoints.omniatech.io/v1/avax/fuji/public',
    'https://ava-testnet.public.blastapi.io/ext/bc/C/rpc'
  ],
  [BLOCKCHAIN_NAME.MUMBAI]: [
    'https://rpc-mumbai.maticvigil.com',
    'https://polygon-testnet.public.blastapi.io',
    'https://endpoints.omniatech.io/v1/matic/mumbai/public'
  ],
  [BLOCKCHAIN_NAME.GOERLI]: [
    'https://goerli.blockpi.network/v1/rpc/public',
    'https://eth-goerli.public.blastapi.io',
    'https://endpoints.omniatech.io/v1/eth/goerli/public'
  ],
  [BLOCKCHAIN_NAME.BINANCE_SMART_CHAIN_TESTNET]: [
    'https://data-seed-prebsc-1-s3.binance.org:8545',
    'https://endpoints.omniatech.io/v1/bsc/testnet/public',
    'https://bsc-testnet.public.blastapi.io'
  ],
  [BLOCKCHAIN_NAME.SCROLL_SEPOLIA]: ['https://sepolia-rpc.scroll.io/'],
  [BLOCKCHAIN_NAME.ARTHERA]: [],
  [BLOCKCHAIN_NAME.ZETACHAIN]: [
    'https://zetachain-evm.blockpi.network/v1/rpc/public',
    'https://zetachain.blockpi.network/rpc/v1/94eada401271d16a169b6661424ab4d6d1cefd37',
    'https://zetachain-mainnet-archive.allthatnode.com:8545',
    'https://x-api.rubic.exchange/drpc/zetachain?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.SEPOLIA]: ['https://l1rpc.jolnir.taiko.xyz'],
  [BLOCKCHAIN_NAME.MANTA_PACIFIC]: [
    'https://pacific-rpc.manta.network/http',
    'https://1rpc.io/manta',
    'https://x-api.rubic.exchange/drpc/manta-pacific?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.SCROLL]: [
    'https://x-api.rubic.exchange/drpc/scroll?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4',
    'https://rpc.scroll.io/',
    'https://1rpc.io/scroll'
  ],
  [BLOCKCHAIN_NAME.SOLANA]: [
    // 'https://mainnet.helius-rpc.com/?api-key=57811715-bc56-431e-a19e-7181ca73849c',
    'https://x-api.rubic.exchange/sol_rpc?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4',
    'https://rpc.ankr.com/solana',
    'https://api.mainnet-beta.solana.com'
  ],
  [BLOCKCHAIN_NAME.BERACHAIN_TESTNET]: ['https://artio.rpc.berachain.com/'],
  [BLOCKCHAIN_NAME.HOLESKY]: [
    'https://ethereum-holesky.publicnode.com',
    'https://1rpc.io/holesky',
    'https://holesky-rpc.nocturnode.tech'
  ],
  [BLOCKCHAIN_NAME.HORIZEN_EON]: [
    'https://rpc.ankr.com/horizen_eon/a569c6f7d83a39592921667624975861dbc1764ce94dac1304793f5945fab681',
    'https://eon-rpc.horizenlabs.io/ethv1'
  ],
  [BLOCKCHAIN_NAME.MERLIN]: [
    'https://rpc.merlinchain.io',
    'https://merlin.blockpi.network/v1/rpc/public',
    'https://x-api.rubic.exchange/drpc/merlin?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.ROOTSTOCK]: [
    'https://mycrypto.rsk.co',
    'https://x-api.rubic.exchange/drpc/rootstock?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.MODE]: [
    'https://mode-mainnet.blastapi.io/f2a2318c-ed4d-4366-9675-ccfd49434359',
    'https://mainnet.mode.network',
    'https://1rpc.io/mode',
    'https://mode.drpc.org',
    'https://x-api.rubic.exchange/drpc/mode?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.ZK_FAIR]: [
    'https://rpc.zkfair.io',
    'https://zkfair.blockpi.network/v1/rpc/public',
    'https://endpoints.omniatech.io/v1/zkfair/mainnet/public'
  ],
  [BLOCKCHAIN_NAME.ZK_LINK]: ['https://rpc.zklink.io', 'https://rpc.zklink.network'],
  [BLOCKCHAIN_NAME.XLAYER]: [
    'https://rpc.ankr.com/xlayer/a569c6f7d83a39592921667624975861dbc1764ce94dac1304793f5945fab681',
    'https://rpc.xlayer.tech',
    'https://endpoints.omniatech.io/v1/xlayer/mainnet/public',
    'https://xlayerrpc.okx.com',
    'https://x-api.rubic.exchange/drpc/xlayer?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.TAIKO]: [
    'https://rpc.ankr.com/taiko/a569c6f7d83a39592921667624975861dbc1764ce94dac1304793f5945fab681',
    'https://rpc.mainnet.taiko.xyz',
    'https://rpc.taiko.xyz',
    'https://x-api.rubic.exchange/drpc/taiko?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.SEI]: [
    'https://evm-rpc.sei-apis.com',
    'https://x-api.rubic.exchange/drpc/sei?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.CORE]: [
    'https://rpc.ankr.com/core/a569c6f7d83a39592921667624975861dbc1764ce94dac1304793f5945fab681',
    'https://1rpc.io/core',
    'https://core.public.infstones.com',
    'https://x-api.rubic.exchange/drpc/core?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.BAHAMUT]: [
    'https://rpc.ankr.com/bahamut/a569c6f7d83a39592921667624975861dbc1764ce94dac1304793f5945fab681',
    'https://rpc1.bahamut.io',
    'https://rpc2.bahamut.io'
  ],
  [BLOCKCHAIN_NAME.TON]: [
    'https://go.getblock.io/fd91e4291b6847bf89e10df5f4ae98d8',
    'https://go.getblock.io/aad518fd572d490eb42c1d5f201ce1b7'
  ],
  [BLOCKCHAIN_NAME.BITLAYER]: [
    'https://rpc.ankr.com/bitlayer/a569c6f7d83a39592921667624975861dbc1764ce94dac1304793f5945fab681',
    'https://rpc.bitlayer.org',
    'https://rpc-bitlayer.rockx.com',
    'https://rpc.bitlayer-rpc.com'
  ],
  [BLOCKCHAIN_NAME.GRAVITY]: ['https://1625.rpc.thirdweb.com', 'https://rpc.gravity.xyz'],
  [BLOCKCHAIN_NAME.UNICHAIN_SEPOLIA_TESTNET]: [
    'https://sepolia.unichain.org',
    'https://1301.rpc.thirdweb.com/'
  ],
  [BLOCKCHAIN_NAME.BITCOIN]: [''],
  [BLOCKCHAIN_NAME.FRAXTAL]: [
    'https://rpc.frax.com',
    'https://fraxtal-rpc.publicnode.com',
    'https://fraxtal.drpc.org',
    'https://x-api.rubic.exchange/drpc/fraxtal?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  // [BLOCKCHAIN_NAME.SONIC]: ['https://rpc.soniclabs.com', 'https://sonic.drpc.org'],
  // [BLOCKCHAIN_NAME.SONEIUM_TESTNET]: ['https://rpc.minato.soneium.org/'],
  [BLOCKCHAIN_NAME.MORPH]: ['https://rpc-quicknode.morphl2.io', 'https://rpc.morphl2.io'],
  [BLOCKCHAIN_NAME.BERACHAIN]: [
    'https://rpc.berachain.com/',
    'https://x-api.rubic.exchange/drpc/berachain?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.SUI]: ['https://fullnode.mainnet.sui.io:443'],
  [BLOCKCHAIN_NAME.SONEIUM]: [
    'https://1868.rpc.thirdweb.com/',
    'https://rpc.soneium.org/',
    'https://soneium.drpc.org',
    'https://x-api.rubic.exchange/drpc/soneium?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ],
  [BLOCKCHAIN_NAME.UNICHAIN]: ['https://unichain-rpc.publicnode.com'],
  [BLOCKCHAIN_NAME.HEMI]: ['https://rpc.hemi.network/rpc'],
  [BLOCKCHAIN_NAME.PLASMA]: ['https://rpc.plasma.to'],
  [BLOCKCHAIN_NAME.HYPER_EVM]: ['https://rpc.hyperliquid.xyz/evm'],
  [BLOCKCHAIN_NAME.MONAD]: [
    'https://rpc.monad.xyz',
    'https://rpc1.monad.xyz',
    'https://rpc3.monad.xyz',
    'https://rpc-mainnet.monadinfra.com'
  ],
  [BLOCKCHAIN_NAME.STELLAR]: [
    {
      soroban:
        'https://x-api.rubic.exchange/stellar_rpc?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4',
      horizon: 'https://x-api.rubic.exchange/stellar_http',
      horizonHeaders: {
        apiKey: 'sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
      }
    }
  ],
  [BLOCKCHAIN_NAME.MEGAETH]: ['https://mainnet.megaeth.com/rpc'],
  [BLOCKCHAIN_NAME.ROBINHOOD]: [
    'https://rpc.mainnet.chain.robinhood.com/',
    'https://x-api.rubic.exchange/drpc/robinhood?apikey=sndfje3u4b3fnNSDNFUSDNVSunw345842hrnfd3b4nt4'
  ]
};

function getSolanaRpcOverride(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const storageKey = 'rub-3416.solanaRpc';
  const configure = new URLSearchParams(window.location.search).get('solRpc') === 'check';
  try {
    const current = window.sessionStorage.getItem(storageKey);
    if (!configure) {
      return current;
    }

    const input = window.prompt(
      'Solana RPC for this tab. Enter an HTTPS URL, clear to reset, or cancel to keep current settings.'
    );
    if (input === null) {
      return current;
    }

    const value = input.trim();
    if (!value) {
      window.sessionStorage.removeItem(storageKey);
      return null;
    }

    if (!URL.canParse(value) || new URL(value).protocol !== 'https:') {
      window.alert('Invalid HTTPS URL. Solana RPC settings were left unchanged.');
      return current;
    }

    window.sessionStorage.setItem(storageKey, value);
    return value;
  } catch {
    if (configure) {
      window.alert('Session storage unavailable. Using default Solana RPCs.');
    }
    return null;
  }
}

const solanaRpcOverride = getSolanaRpcOverride();
if (solanaRpcOverride) {
  rpcList[BLOCKCHAIN_NAME.SOLANA] = [solanaRpcOverride];
}
