import { Token } from '@app/shared/models/tokens/token';

export interface SearchQueryHooks {
  onQueryTokensFetched?: (tokens: Token[]) => void;
}
