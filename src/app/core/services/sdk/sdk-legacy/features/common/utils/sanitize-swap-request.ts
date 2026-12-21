import { SwapPrivateRequestInterface, SwapRequestInterface } from '@cryptorubic/core';
import { TransferSwapRequestInterface } from '../../ws-api/chains/transfer-trade/models/transfer-swap-request-interface';

const dummySwapReqBody: SwapRequestInterface = {
  dstTokenAddress: '',
  dstTokenBlockchain: 'AION',
  fromAddress: '',
  id: '',
  receiver: '',
  srcTokenAddress: '',
  srcTokenAmount: '',
  srcTokenBlockchain: 'AION',
  enableChecks: true,
  enableTestnets: true,
  foreignBlacklist: { lifi: [], rango: [] },
  integratorAddress: '',
  nativeBlacklist: ['10K_SWAP'],
  preferredProvider: 'AERODROME',
  providerTags: ['notPrivate'],
  publicKey: '',
  refundAddress: '',
  showDangerousRoutes: true,
  showFailedRoutes: true,
  signature: '',
  slippage: 1,
  referrer: '',
  skipFeeProviders: false,
  timeout: 10
};

const dummyTransferReqBody: TransferSwapRequestInterface = {
  ...dummySwapReqBody
};

const dummyPrivateSwapReqBody: SwapPrivateRequestInterface = {
  dstTokenAddress: '',
  dstTokenBlockchain: 'AION',
  id: '',
  receiver: '',
  refundAddress: '',
  srcTokenAddress: '',
  srcTokenAmount: '',
  srcTokenBlockchain: 'AION',
  enableChecks: true,
  integratorAddress: '',
  referrer: '',
  showDangerousRoutes: true,
  showFailedRoutes: true,
  timeout: 10
};

export function sanitizeSwapBody(
  body: object
): SwapRequestInterface | TransferSwapRequestInterface {
  const cleanBody = {} as SwapRequestInterface | TransferSwapRequestInterface;
  const allowedSwapReqKeys = Object.keys(dummySwapReqBody);
  const allowedTransferReqKeys = Object.keys(dummyTransferReqBody);
  const allowedReqKeys = [...allowedSwapReqKeys, ...allowedTransferReqKeys];

  for (const key in body) {
    if (allowedReqKeys.some(allowedKey => allowedKey === key)) {
      cleanBody[key as keyof typeof cleanBody] = body[key as keyof typeof body];
    }
  }
  return cleanBody;
}

export function sanitizePrivateSwapBody(body: object): SwapPrivateRequestInterface {
  const cleanBody = {} as SwapPrivateRequestInterface;
  const allowedPrivateSwapReqKeys = Object.keys(dummyPrivateSwapReqBody);

  for (const key in body) {
    if (allowedPrivateSwapReqKeys.some(allowedKey => allowedKey === key)) {
      cleanBody[key as keyof typeof cleanBody] = body[key as keyof typeof body];
    }
  }
  return cleanBody;
}
