/**
 * Composition layer that pairs {@link InspectorClient} with the hardened
 * transport in `resilience.ts` and the single-flight token source in `auth.ts`.
 *
 * The generated client stays a thin typed wrapper; everything that makes it
 * survive a flaky network (deadline races, `Retry-After` normalisation,
 * de-duplicated credential refresh) is injected through its `fetch` hook.
 */
import { InspectorClient, type InspectorClientConfig } from "./client";
import { SingleFlightTokenSource, type TokenRefresher } from "./auth";
import { createResilientFetch } from "./resilience";

/** Configuration for {@link createChaosClient}. */
export interface ChaosClientOptions extends InspectorClientConfig {
  /** Refreshes the bearer token; concurrent callers share one refresh. */
  tokenRefresher?: TokenRefresher;
  /** Backoff ceiling in milliseconds. */
  capMs?: number;
  /** Clock override, used by tests to travel in time. */
  now?: () => number;
  /** Randomness override for deterministic backoff in tests. */
  random?: () => number;
}

/** A client plus the token source it refreshes through. */
export interface ChaosClient {
  readonly client: InspectorClient;
  readonly tokenSource: SingleFlightTokenSource | undefined;
}

/**
 * Builds an Inspector client whose transport races every request against a
 * deadline, normalises `Retry-After`, and refreshes credentials single-flight.
 */
export function createChaosClient(options: ChaosClientOptions = {}): ChaosClient {
  const {
    tokenRefresher,
    capMs,
    now,
    random,
    fetch: baseFetch,
    timeoutMs,
    ...clientConfig
  } = options;

  const tokenSource =
    tokenRefresher === undefined
      ? undefined
      : new SingleFlightTokenSource(tokenRefresher, { now });

  const fetchImpl = createResilientFetch(baseFetch ?? globalThis.fetch, {
    timeoutMs: timeoutMs ?? 15_000,
    tokenSource,
    now,
    random,
    capMs,
  });

  return {
    client: new InspectorClient({ ...clientConfig, timeoutMs, fetch: fetchImpl }),
    tokenSource,
  };
}
