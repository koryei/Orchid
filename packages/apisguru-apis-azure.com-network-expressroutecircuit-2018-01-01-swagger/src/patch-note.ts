/**
 * Re-export of the hardened primitives for SDK consumers.
 *
 * `createSecureClient` builds the hardened client, `TokenProvider` is a
 * single-flight token cache and `hardenMcpTools` wraps an MCP catalogue.
 */
export {
  HardenedExpressRouteCircuitClient,
  TokenProvider,
  createSecureClient,
  hardenMcpTool,
  hardenMcpTools,
  type TokenProviderOptions,
} from "./secure";

export {
  MAX_COLLECTION_SIZE,
  MAX_PARAM_LENGTH,
  MAX_PAYLOAD_BYTES,
  MAX_PAYLOAD_DEPTH,
  assertBaseUrl,
  assertHeaderName,
  assertHeaderValue,
  assertPathSegment,
  assertQueryValue,
  assertSafeInput,
  redactSecret,
} from "./guards";
