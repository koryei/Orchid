/**
 * Resilient SDK client: an {@link OrchidClient} whose async OAuth token
 * provider is wrapped in a single-flight {@link TokenRefresher}, so concurrent
 * requests never race duplicate token refreshes.
 */
import { OrchidClient, type ClientOptions } from "./client";
import { TokenRefresher } from "./retry";

export { retryDelayFor } from "./retry-policy";

export {
  DEFAULT_MAX_RETRY_DELAY_MS,
  TokenRefresher,
  computeBackoff,
  parseRetryAfter,
} from "./retry";

/**
 * {@link OrchidClient} that shares one in-flight OAuth refresh across all
 * concurrent requests. A string token is passed through unchanged.
 */
export class ResilientOrchidClient extends OrchidClient {
  /** Single-flight refresher, or `undefined` when a static token is used. */
  readonly refresher: TokenRefresher | undefined;

  constructor(options: ClientOptions = {}) {
    const provider = options.accessToken;
    if (typeof provider !== "function") {
      super(options);
      this.refresher = undefined;
      return;
    }
    const refresher = new TokenRefresher(provider);
    super({ ...options, accessToken: () => refresher.get() });
    this.refresher = refresher;
  }
}

/** Convenience factory for {@link ResilientOrchidClient}. */
export function createResilientClient(options: ClientOptions = {}): ResilientOrchidClient {
  return new ResilientOrchidClient(options);
}
