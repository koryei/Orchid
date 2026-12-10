/**
 * TypeScript types for the Slack AI Plugin (OpenAI) API.
 *
 * Derived from the OpenAPI 3.0.1 document served at `https://slack.com/api`
 * (`specs/valid/apisguru-apis-slack.com-openai-v1-openapi.json`).
 */

/** Free-form JSON object used where the specification keeps an open object. */
export type JsonObject = Record<string, unknown>;

/** Body for `POST /ai.alpha.search.messages` (`components.schemas.searchRequest`). */
export interface SearchRequest {
  /** Search query. */
  query: string;
}

/** A single search hit (`components.schemas.Result`). */
export interface SearchResult {
  /** Matching message text. */
  message?: string;
  /** Permalink to the matching message. */
  permalink?: string;
}

/** 200 response envelope of `POST /ai.alpha.search.messages`. */
export interface SearchResponse {
  /** Boolean indicating whether or not the request was successful. */
  ok: boolean;
  results?: SearchResult[];
}

/**
 * Slack error envelope. Slack answers many failures with HTTP 200 and
 * `{ "ok": false, "error": "<code>" }`, so the SDK surfaces it as an error.
 */
export interface SlackErrorBody {
  ok: false;
  /** Machine readable Slack error code, e.g. `ratelimited` or `invalid_auth`. */
  error?: string;
  warning?: string;
  response_metadata?: JsonObject;
}
