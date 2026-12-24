import { BridgeType } from '@app/core/services/sdk/sdk-legacy/features/cross-chain/calculation-manager/providers/common/models/bridge-type';
import { ProviderInfo } from '@features/trade/models/provider-info';

const imageBasePath = 'assets/images/icons/providers/bridge/';
const privateTradeImageBasePath = 'assets/images/private-swaps/common/';
const commonImageBasePath = 'assets/images/icons/providers/common/';

export const BRIDGE_PROVIDERS: Record<BridgeType, ProviderInfo> = {
  //AAAAAAAAAAAAAAAAAAAA
  across: {
    averageTime: 5,
    color: '#6CF9D8',
    image: `${imageBasePath}across.svg`,
    name: 'Across'
  },
  allbridge: {
    averageTime: 5,
    color: '#5B978E',
    image: `${imageBasePath}allbridge.png`,
    name: 'Allbridge'
  },
  amarok: {
    averageTime: 5,
    color: '#5B76FD',
    image: `${imageBasePath}connext.svg`,
    name: 'Connext'
  },
  anyswap: {
    averageTime: 5,
    color: '#5F6BFB',
    image: `${imageBasePath}anyswap.svg`,
    name: 'AnySwap'
  },
  arbitrum: {
    averageTime: 5,
    color: '#1275b7',
    image: `${imageBasePath}arbitrum-bridge.svg`,
    name: 'Arbitrum Bridge'
  },
  archon_bridge: {
    averageTime: 5,
    color: '#000',
    image: `${imageBasePath}archon.svg`,
    name: 'Archon Bridge'
  },
  avalanche: {
    averageTime: 5,
    color: '#c2c2c2',
    image: `${imageBasePath}avalanche-bridge.svg`,
    name: 'Avalanche Bridge'
  },
  //BBBBBBBBBBBBBBB
  baltex: {
    averageTime: 5,
    color: 'white',
    image: `${imageBasePath}baltex.svg`,
    name: 'Baltex'
  },
  binance_via_bitxchange: {
    averageTime: 5,
    color: 'white',
    image: `${imageBasePath}binance.png`,
    name: 'Binance via BitXchange'
  },
  bitxchange: {
    averageTime: 5,
    color: 'white',
    image: `${imageBasePath}bitxchange.png`,
    name: 'BitXchange'
  },
  bridgers: {
    averageTime: 5,
    color: '#E6F3FF',
    image: `${imageBasePath}bridgers.png`,
    name: 'Bridgers'
  },
  bybit_via_bitxchange: {
    averageTime: 5,
    color: 'white',
    image: `${imageBasePath}bybit.jpeg`,
    name: 'Bybit via BitXchange'
  },
  //CCCCCCCCCCCCCCCCCCCC
  cbridge: {
    averageTime: 5,
    color: '#008aff',
    image: `${imageBasePath}celer.svg`,
    name: 'cBridge'
  },
  cce_cash: {
    averageTime: 5,
    color: '#cfd8ee',
    image: `${imageBasePath}cce_cash.png`,
    name: 'CCE Cash'
  },
  celer_bridge: {
    averageTime: 5,
    color: '#008aff',
    image: `${imageBasePath}cbridge.svg`,
    name: 'cBridge'
  },
  celercircle: {
    averageTime: 5,
    color: '#77E9C9',
    image: `${imageBasePath}celercircle.png`,
    name: 'CelerCircle'
  },
  celerim: {
    averageTime: 5,
    color: '#1682dc',
    image: `${imageBasePath}celerim.png`,
    name: 'Celerim'
  },
  change_hero: {
    averageTime: 5,
    color: '#1682dc',
    image: `${imageBasePath}change-hero.svg`,
    name: 'ChangeHero'
  },
  changelly: {
    averageTime: 5,
    color: '#8e28fe',
    image: `${imageBasePath}changelly.svg`,
    name: 'Changelly'
  },
  changenow: {
    averageTime: 5,
    color: '#8888bb',
    image: `${imageBasePath}changenow.png`,
    name: 'ChangeNOW'
  },
  clearswap_bridge: {
    averageTime: 5,
    color: '#8e28fe',
    image: `${privateTradeImageBasePath}clearswap.svg`,
    name: 'Clearswap'
  },
  connext: {
    averageTime: 5,
    color: '#8e28fe',
    image: `${imageBasePath}connext.svg`,
    name: 'Connext'
  },
  //DDDDDDDDDDDDDDDD
  dln: {
    averageTime: 5,
    color: '#bf38ee',
    image: `${imageBasePath}debridge.svg`,
    name: 'deBridge'
  },
  //EEEEEEEEEEEEEEEE
  eddy_bridge: {
    averageTime: 5,
    color: 'black',
    image: 'assets/images/icons/providers/on-chain/eddyfinance.ico',
    name: 'Eddy Finance'
  },
  exolix: {
    averageTime: 5,
    color: 'black',
    image: `${imageBasePath}exolix.svg`,
    name: 'Exolix'
  },
  //FFFFFFFFFFFFFFFFF
  fswap: {
    averageTime: 5,
    color: '#7F38A9',
    image: `${imageBasePath}fswap.svg`,
    name: 'Fswap'
  },
  //GGGGGGGGGGGGGGGGG
  gnosis: {
    averageTime: 5,
    color: '#7F38A9',
    image: `${imageBasePath}gnosisbridge.png`,
    name: 'Gnosis Bridge'
  },
  //HHHHHHHHHH
  hop: {
    averageTime: 5,
    color: '#de7fb8',
    image: `${imageBasePath}hop.svg`,
    name: 'Hop'
  },
  houdini_bridge: {
    averageTime: 5,
    color: '#a919d1',
    image: `${privateTradeImageBasePath}houdini.svg`,
    name: 'Houdini Swap'
  },
  hyphen: {
    averageTime: 5,
    color: '#353392',
    image: `${imageBasePath}hyphen.svg`,
    name: 'Hyphen'
  },
  //IIIIIIIIIIIIII
  ibc: {
    averageTime: 5,
    color: '#152042',
    image: `${imageBasePath}ibc.png`,
    name: 'IBC'
  },
  instaswap: {
    averageTime: 5,
    color: '#080d12',
    image: `${imageBasePath}instaswap.svg`,
    name: 'InstaSwap'
  },
  //LLLLLLLLLLLLLLLLL
  layerswap: {
    averageTime: 3,
    color: '#E42575',
    image: `${commonImageBasePath}layerswap.svg`,
    name: 'Layerswap'
  },
  layerswap_deposit: {
    averageTime: 3,
    color: '#E42575',
    image: `${imageBasePath}layerswap-deposit.svg`,
    name: 'Layerswap Deposit'
  },
  layerzero: {
    averageTime: 5,
    color: '#999999',
    image: `${imageBasePath}layerzero.svg`,
    name: 'LayerZero'
  },
  lifi: {
    averageTime: 5,
    color: '#bf38ee',
    image: `${imageBasePath}lifi.svg`,
    name: 'LiFi'
  },
  lifuel: {
    averageTime: 5,
    color: '#bf38ee',
    image: `${imageBasePath}lifuel.png`,
    name: 'Li Fuel'
  },
  lizex: {
    averageTime: 5,
    color: '#FFFFFF',
    image: `${imageBasePath}lizex.svg`,
    name: 'Lizex'
  },
  //MMMMMMMMMMMMMMMMMMM
  maker: {
    averageTime: 5,
    color: 'white',
    image: `${imageBasePath}wormhole.svg`,
    name: `Maker's wormhole`
  },
  mayan: {
    averageTime: 5,
    color: 'white',
    image: `${imageBasePath}mayan.svg`,
    name: 'Mayan'
  },
  mayaprotocol: {
    averageTime: 5,
    color: 'white',
    image: `${imageBasePath}mayaprotocol.svg`,
    name: 'Maya Protocol'
  },
  meson: {
    averageTime: 5,
    color: '#29d5b0',
    image: `${imageBasePath}meson.svg`,
    name: 'Meson'
  },
  multichain: {
    averageTime: 5,
    color: '#452fbf',
    image: `${imageBasePath}multichain.png`,
    name: 'Multichain'
  },
  //NNNNNNNNNNNNNNNNNN
  near_intents: {
    averageTime: 5,
    color: '#452fbf',
    image: `assets/images/icons/coins/near.svg`,
    name: 'Near Intents'
  },
  //OOOOOOOOOOOOOOOOOO
  omni: {
    averageTime: 5,
    color: '#5CAAE8',
    image: `${imageBasePath}omnibridge.png`,
    name: 'Omni Bridge'
  },
  omniston_bridge: {
    averageTime: 5,
    color: 'white',
    image: `${imageBasePath}omniston.svg`,
    name: 'STON.fi'
  },
  openocean: {
    averageTime: 5,
    color: '#15D9E1',
    image: `${imageBasePath}openocean.png`,
    name: 'Open Ocean'
  },
  optimism: {
    averageTime: 5,
    color: '#FF0420',
    image: `${imageBasePath}optimism-gateway.svg`,
    name: 'Optimism Gateway'
  },
  orbiter_bridge: {
    averageTime: 5,
    color: 'white',
    image: `${imageBasePath}orbiter.png`,
    name: 'Orbiter'
  },
  orbiter_bridge_v2: {
    averageTime: 5,
    color: 'white',
    image: `${imageBasePath}orbiter.png`,
    name: 'Orbiter V2'
  },
  osmosis: {
    averageTime: 5,
    color: '#5E12A0',
    image: `${imageBasePath}osmosis.svg`,
    name: 'Osmosis Bridge'
  },
  owl_to_bridge: {
    averageTime: 5,
    color: 'white',
    image: `${imageBasePath}owlto.svg`,
    name: 'Owlto'
  },
  //PPPPPPPPPPPPPPP
  pact_swap: {
    averageTime: 5,
    color: '#fff',
    image: `${imageBasePath}pactswap.svg`,
    name: 'PactSwap'
  },
  polygon: {
    averageTime: 5,
    color: '#5d25ba',
    image: `${imageBasePath}polygon-bridge.png`,
    name: 'Polygon Bridge'
  },
  pulsechain_bridge: {
    averageTime: 5,
    color: '#fff',
    image: `assets/images/icons/coins/pulsechain.svg`,
    name: 'Pulsechain bridge'
  },
  //QQQQQQQQQQQQQQQQQQQQ
  quickex: {
    averageTime: 5,
    color: '#fff',
    image: `${imageBasePath}quickex.svg`,
    name: 'Quickex'
  },
  //RRRRRRRRRRRRRRRRRRRR
  rainbow: {
    averageTime: 5,
    color: 'white',
    image: `${imageBasePath}rainbow.svg`,
    name: 'Rainbow Bridge'
  },
  rango: {
    averageTime: 5,
    color: 'blue',
    image: `${imageBasePath}rango.png`,
    name: 'Rango'
  },
  refuel: {
    averageTime: 5,
    color: '#FEA700',
    image: `${imageBasePath}refuel.png`,
    name: 'Refuel'
  },
  relay: {
    averageTime: 5,
    color: '#1F6BFF',
    image: `${imageBasePath}relay.svg`,
    name: 'Relay'
  },
  retro_bridge: {
    averageTime: 5,
    color: '#000000',
    image: `${imageBasePath}retro-bridge.svg`,
    name: 'Retro Bridge'
  },
  rocketx_bridge: {
    averageTime: 5,
    color: '#fff',
    image: `${privateTradeImageBasePath}rocketx.png`,
    name: 'RocketX'
  },
  router: {
    averageTime: 5,
    color: '#000000',
    image: `${imageBasePath}router.svg`,
    name: 'Router'
  },
  rubic_stellar_api: {
    color: '#00ff73',
    image: 'assets/images/icons/providers/on-chain/rubic-stellar-api.svg',
    name: `Rubic's Stellar API`
  },
  //SSSSSSSSSSSSSSSSSSS
  satellite: {
    averageTime: 5,
    color: '#3C82F9',
    image: `${imageBasePath}satellite.svg`,
    name: 'Satellite'
  },
  scroll_bridge: {
    averageTime: 5,
    color: '#fff0de',
    image: `${imageBasePath}scroll.svg`,
    name: 'Scroll bridge'
  },
  simple_swap: {
    averageTime: 5,
    color: '#3C82F9',
    image: `${imageBasePath}simpleswap.png`,
    name: 'SimpleSwap'
  },
  squidrouter: {
    averageTime: 5,
    color: '#e6f936',
    image: `${imageBasePath}squidrouter.svg`,
    name: 'Squid Router'
  },
  stargate: {
    averageTime: 5,
    color: '#999999',
    image: `${imageBasePath}stargate.svg`,
    name: 'Stargate'
  },
  stargate_v2: {
    averageTime: 5,
    color: '#999999',
    image: `${imageBasePath}stargate.svg`,
    name: 'Stargate V2'
  },
  stealthex: {
    averageTime: 5,
    color: '#yellow',
    image: `${imageBasePath}stealthex.png`,
    name: 'Stealthex'
  },
  swapkit_bridge: {
    averageTime: 10,
    color: '#FFFFFF',
    image: `${commonImageBasePath}swapkit.svg`,
    name: 'SwapKit'
  },
  swapkit_deposit: {
    averageTime: 10,
    color: '#FFFFFF',
    image: `${commonImageBasePath}swapkit.svg`,
    name: 'SwapKit'
  },
  swapspace: {
    averageTime: 5,
    color: '#FBFF2D',
    image: `${imageBasePath}spaceswap.ico`,
    name: 'SwapSpace'
  },
  symbiosis: {
    averageTime: 5,
    color: '#0dc449',
    image: `${imageBasePath}symbiosis.png`,
    name: 'Symbiosis'
  },
  synapse: {
    averageTime: 5,
    color: '#b90aba',
    image: `${imageBasePath}synapse.svg`,
    name: 'Synapse'
  },
  //TTTTTTTTTTTTTTTTT
  taiko_bridge: {
    averageTime: 5,
    color: '#e81899',
    image: `${imageBasePath}taiko.svg`,
    name: 'Taiko Bridge'
  },
  tele_swap: {
    averageTime: 5,
    color: '#78FF39',
    image: `${imageBasePath}teleswap.svg`,
    name: 'TeleSwap'
  },
  the_change: {
    averageTime: 5,
    color: '#2563EB',
    image: `${imageBasePath}the_change.svg`,
    name: 'The Change'
  },
  thorchain: {
    averageTime: 5,
    color: '#33FF99',
    image: `${imageBasePath}thorchain.svg`,
    name: 'Thorchain'
  },
  //UUUUUUUUUUUUUUUUUUUUU
  unizen: {
    averageTime: 5,
    color: '#33FF99',
    image: `${imageBasePath}unizen.png`,
    name: 'Unizen'
  },
  usdt_zero_bridge: {
    averageTime: 5,
    color: '#33FF99',
    image: `${imageBasePath}usdt_zero_bridge.svg`,
    name: 'USDT0 Bridge'
  },
  //VVVVVVVVVVVVVVVVVVVVV
  voyager: {
    averageTime: 5,
    color: 'white',
    image: `assets/images/icons/unknown.svg`,
    name: 'Voyager'
  },
  //WWWWWWWWWWWWWWWWWWWW
  wanchain_bridge: {
    averageTime: 5,
    color: '#2a74db',
    image: 'assets/images/icons/coins/wanchain.svg',
    name: 'Wanchain Bridge'
  },
  whitebit_via_bitxchange: {
    averageTime: 5,
    color: 'white',
    image: `${imageBasePath}whitebit.png`,
    name: 'WhiteBIT via BitXchange'
  },
  wormhole: {
    averageTime: 5,
    color: 'white',
    image: `${imageBasePath}wormhole.svg`,
    name: 'Wormhole Mayan'
  },
  //XXXXXXXXXXXXXXXXXX
  xflows: {
    averageTime: 5,
    color: '#1687ee',
    image: `${imageBasePath}xflows.svg`,
    name: 'Xflows'
  },
  xgram: {
    averageTime: 5,
    color: '#FFFFFF',
    image: `${imageBasePath}xgram.svg`,
    name: 'Xgram'
  },
  xy: {
    averageTime: 5,
    color: '#1687ee',
    image: `${imageBasePath}xy.svg`,
    name: 'XY'
  },
  //YYYYYYYYYYYYYYYYYYY
  ypool: {
    averageTime: 5,
    color: '#15D9E1',
    image: `${imageBasePath}ypool.svg`,
    name: 'YPool'
  }
};
