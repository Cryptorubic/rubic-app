import { BLOCKCHAIN_NAME, BlockchainName } from '@cryptorubic/core';

/**
 * Tokens that are completely forbidden in the app.
 * They must not appear in lists, search, query params, favorites, balances or swap form.
 */
export const BLOCKED_TOKENS: Partial<Record<BlockchainName, string[]>> = {
  [BLOCKCHAIN_NAME.ETHEREUM]: [
    '0x6fA0BE17e4beA2fCfA22ef89BF8ac9aab0AB0fc9', // A7A5
    '0xF442fF10b8deF89514560A66C0AD28777094636a', // wA7A5 (Wrapped A7A5 1.0), actual
    '0x0D57436F2d39c0664C6f0f2E349229483f87EA38' // wA7A5 (Wrapped A7A5 1.0), old
  ],
  [BLOCKCHAIN_NAME.TRON]: [
    'TLeVfrdym8RoJreJ23dAGyfJDygRtiWKBZ', // A7A5
    'TQRkaeX4AkdWZBQLivcnwFwjZd7dKehUBH' // RUBx
  ]
};
