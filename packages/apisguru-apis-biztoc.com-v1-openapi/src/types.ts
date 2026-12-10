/**
 * Data model for the BizToc news API v1.
 *
 * The published OpenAPI document declares no response schemas (the `200`
 * response is documented as `OK`), so the model exposes the well-known fields
 * with useful types while remaining open to additional provider fields via an
 * index signature.
 */

/** A single business news article returned by BizToc. */
export interface NewsArticle {
  /** Stable article identifier, when provided by the provider. */
  readonly id?: string;
  /** Headline of the article. */
  readonly title?: string;
  /** Plain-text or HTML body of the article. */
  readonly body?: string;
  /** Canonical link to the article. */
  readonly url?: string;
  /** Publisher or feed the article originated from. */
  readonly source?: string;
  /** ISO-8601 publication timestamp. */
  readonly publishedAt?: string;
  /** Any additional field returned by the provider. */
  readonly [key: string]: unknown;
}

/** Response envelope of `GET /ai/news`. */
export interface NewsFeed {
  /** The query string that produced this feed, echoed back by the API. */
  readonly query?: string;
  /** Articles matching the query, newest first. */
  readonly articles?: readonly NewsArticle[];
  /** Any additional field returned by the provider. */
  readonly [key: string]: unknown;
}

/** Query filters accepted by `GET /ai/news`. */
export interface NewsQuery {
  /**
   * Filters articles on their title and body. For example `apple` returns
   * stories that mention "apple" in the title or body.
   */
  readonly query?: string;
}
