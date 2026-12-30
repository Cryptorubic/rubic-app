import { BehaviorSubject } from 'rxjs';
import { AssetListType } from '@features/trade/models/asset';
import { debounceTime } from 'rxjs/operators';
import { BlockchainsInfo } from '@cryptorubic/core';
import { inject, Injectable } from '@angular/core';
import { NewTokensStoreService } from '@core/services/tokens/new-tokens-store.service';
import { TokensCollectionsFacadeService } from '@core/services/tokens/tokens-collections-facade.service';
import { FormsTogglerService } from '@features/trade/services/forms-toggler/forms-toggler.service';
import { SearchQueryHooks } from './models/tokens-query-models';

@Injectable({
  providedIn: 'root'
})
export class TokensQueryService {
  private readonly tokensStore = inject(NewTokensStoreService);

  private readonly tokensCollections = inject(TokensCollectionsFacadeService);

  private readonly formsTogglerService = inject(FormsTogglerService);

  private readonly _tokenQuery$ = new BehaviorSubject<{
    listType: AssetListType;
    query: string;
  } | null>(null);

  public readonly tokenQuery$ = this._tokenQuery$.asObservable().pipe(debounceTime(300));

  public buildSearchedList(query: string, assetListType: AssetListType): void {
    this._tokenQuery$.next({ listType: assetListType, query });
  }

  public subscribeOnQuery(hooks: SearchQueryHooks): void {
    this.tokenQuery$.subscribe(object => {
      if (!object) {
        return;
      }
      const { listType, query } = object;

      if (BlockchainsInfo.isBlockchainName(listType)) {
        if (this.formsTogglerService.isTransferMode) {
          this.tokensStore.setQuery(listType, query);
        } else {
          this.tokensStore.setQueryAndFetch(listType, query, hooks);
        }
      } else {
        switch (listType) {
          case 'allChains':
            this.tokensCollections.allTokens.setQueryAndFetch(query, hooks);
            break;
          case 'favorite':
            this.tokensCollections.favorite.setQuery(query);
            break;
        }
      }
    });
  }
}
