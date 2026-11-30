import { WA_WINDOW } from '@ng-web-apis/common';
import { Inject, Injectable } from '@angular/core';
import { BROWSER } from '@shared/models/browser/browser';
import { RubicWindow } from '@shared/utils/rubic-window';
import { getWallets } from '@wallet-standard/app';

@Injectable({
  providedIn: 'root'
})
export class BrowserService {
  private readonly mobileBreakpoint = 768;

  public get currentBrowser(): BROWSER {
    /**
     * UPDATE THIS CHECK WHEN IMPLEMENT DEEP LINKING FOR NEW WALLET.
     * If you don't update - it will try to use connection deep link at wallet web view
     * instead of wallet connection request.
     */
    const isMobileBrowser = !this.window.ethereum && !this.window.BitcoinProvider;
    const isMobileApp = /Android|iPhone|iPad|iPod/i.test(this.window.navigator.userAgent);
    const isMetaMask = getWallets()
      .get()
      .find(wallet => wallet.name?.toLowerCase() === 'metamask');

    switch (true) {
      case this.window.innerWidth >= this.mobileBreakpoint:
        return BROWSER.DESKTOP;
      case isMobileBrowser:
        return BROWSER.MOBILE;
      case this.window.ethereum?.isWalletLink || this.window.ethereum?.isCoinbaseWallet:
        return BROWSER.COINBASE;
      default:
        if (isMetaMask && isMobileApp) {
          return BROWSER.METAMASK;
        }
        return BROWSER.DESKTOP;
    }
  }

  constructor(@Inject(WA_WINDOW) private window: RubicWindow) {}
}
