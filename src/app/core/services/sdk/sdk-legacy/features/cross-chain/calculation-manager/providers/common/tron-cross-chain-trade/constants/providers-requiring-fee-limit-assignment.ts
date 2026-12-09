import { ON_CHAIN_TRADE_TYPE, OnChainTradeType } from '@cryptorubic/core';
import {
  CROSS_CHAIN_TRADE_TYPE,
  CrossChainTradeType
} from '../../../../models/cross-chain-trade-type';

export const PROVIDERS_FORCE_FEE_LIMIT_ESTIMATION: (CrossChainTradeType | OnChainTradeType)[] = [
  CROSS_CHAIN_TRADE_TYPE.RANGO,
  ON_CHAIN_TRADE_TYPE.RANGO
];
