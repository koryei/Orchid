/**
 * Limits and rules shared by the Azure Data Share SDK and its MCP server.
 *
 * The enforcement code lives in each package (URL resolution, path encoding,
 * payload bounding); this module holds the single source of truth for the
 * numbers and denial lists so the client, the schema layer and the tests can
 * never drift apart.
 */

/** Maximum nesting depth accepted for a request body or tool input. */
export const DATASHARE_MAX_JSON_DEPTH = 10;

/** Maximum number of nodes accepted for a request body or tool input. */
export const DATASHARE_MAX_JSON_NODES = 5000;

/** Maximum length accepted for a single path parameter. */
export const DATASHARE_MAX_PATH_PARAM_LENGTH = 512;

/** Maximum length accepted for a single query parameter value. */
export const DATASHARE_MAX_QUERY_VALUE = 2048;

/** Maximum number of decode rounds applied before a path value is judged. */
export const DATASHARE_DECODE_ROUNDS = 3;

/** Object keys that would rewrite a prototype if they were merged. */
export const DATASHARE_FORBIDDEN_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

/** Connection-level headers a caller may never set. */
export const DATASHARE_FORBIDDEN_HEADERS: readonly string[] = [
  "host",
  "content-length",
  "connection",
  "transfer-encoding",
];

/** API root of the Azure Data Share resource provider. */
export const DATASHARE_DEFAULT_BASE_URL = "https://management.azure.com";

/** API version of the `2019-11-01` Data Share preview. */
export const DATASHARE_DEFAULT_API_VERSION = "2019-11-01";

/** Statuses worth retrying: throttling plus transient gateway failures. */
export const DATASHARE_RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];
