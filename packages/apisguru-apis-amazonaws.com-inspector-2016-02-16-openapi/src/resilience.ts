/**
 * Transport hardening for the Inspector SDK.
 *
 * The generated client owns the request shape; this module owns the messy
 * parts of talking to a real API over a lossy network:
 *
 * - `Retry-After` is parsed in both of its RFC 7231 forms (delta-seconds and
 *   HTTP-date) and normalised so the retry loop always sees plain seconds.
 * - Backoff is capped and jittered so a fleet of workers does not synchronise
 *   into a thundering herd after an outage.
 * - A deadline race guarantees a call settles even when the underlying
 *   `fetch` ignores its `AbortSignal` (a hung socket, a proxy that never
 *   answers), instead of hanging the caller forever.
 * - An already-aborted signal short-circuits before any network traffic.
 */
import type { TokenSource } from "./auth";

/** Upper bound applied to any single backoff sleep. */
export const MAX_BACKOFF_MS = 2000;

/** Thrown when a request outlives its deadline. */
export class DeadlineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DeadlineError";
  }
}

/** Error shaped like the platform AbortError without depending on DOMException. */
export function abortError(message = "The operation was aborted"): Error {
  const error = new Error(message);
  error.name = "AbortError";
  return error;
}

/** Parses a `Retry-After` header into milliseconds, or null when unusable. */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds < 0 ? null : Math.round(seconds * 1000);
  }
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) {
    return null;
  }
  return Math.max(0, at - now);
}

/** Jittered, capped exponential delay, honouring a server-provided hint. */
export function backoffDelay(
  attempt: number,
  baseMs: number,
  retryAfterMs: number | null,
  capMs: number = MAX_BACKOFF_MS,
  random: () => number = Math.random
): number {
  const ceiling = retryAfterMs === null ? baseMs * 2 ** attempt : retryAfterMs;
  const capped = Math.min(ceiling, capMs);
  if (capped <= 0) {
    return 0;
  }
  return Math.round(capped * (0.5 + random() * 0.5));
}

/**
 * Rewrites an HTTP-date `Retry-After` into delta-seconds so downstream retry
 * logic (which parses the header as a number) honours it. Returns the original
 * response untouched when the header is already numeric or absent.
 */
export function normalizeRetryAfter(response: Response, now: number = Date.now()): Response {
  const raw = response.headers.get("Retry-After");
  if (raw === null || Number.isFinite(Number(raw))) {
    return response;
  }
  const ms = parseRetryAfter(raw, now);
  if (ms === null) {
    return response;
  }
  const headers = new Headers(response.headers);
  headers.set("Retry-After", String(Math.ceil(ms / 1000)));
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/**
 * Settles with `work`, or rejects with {@link DeadlineError} after `ms`.
 * `onExpire` runs first so the caller can abort the underlying request.
 */
export function raceWithDeadline<T>(
  work: Promise<T>,
  ms: number,
  onExpire?: () => void
): Promise<T> {
  if (!Number.isFinite(ms) || ms <= 0) {
    return work;
  }
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) {
        return;
      }
      settled = true;
      if (onExpire) {
        onExpire();
      }
      reject(new DeadlineError(`Request exceeded its ${ms}ms deadline`));
    }, ms);
    work.then(
      (value) => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

/** Options accepted by {@link createResilientFetch}. */
export interface ResilientFetchOptions {
  /** Deadline for a single network round trip; 0 disables the extra race. */
  timeoutMs?: number;
  /** Bearer-token source refreshed single-flight on 401 responses. */
  tokenSource?: TokenSource;
  /** Clock override, used by tests. */
  now?: () => number;
  /** Randomness override for deterministic backoff in tests. */
  random?: () => number;
  /** Backoff cap. */
  capMs?: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Wraps a `fetch` implementation with deadline racing, `Retry-After`
 * normalisation and single-flight bearer-token refresh on 401.
 */
export function createResilientFetch(
  baseFetch: typeof globalThis.fetch,
  options: ResilientFetchOptions = {}
): typeof globalThis.fetch {
  const now = options.now ?? Date.now;
  const timeoutMs = options.timeoutMs ?? 0;
  const capMs = options.capMs ?? MAX_BACKOFF_MS;
  const tokenSource = options.tokenSource;

  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const external = init?.signal ?? null;
    if (external !== null && external.aborted) {
      throw abortError();
    }
    const send = async (): Promise<Response> => {
      const headers = new Headers(init?.headers);
      if (tokenSource !== undefined) {
        headers.set("Authorization", `Bearer ${await tokenSource.getToken()}`);
      }
      const controller = new AbortController();
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort, { once: true });
      try {
        const work = baseFetch(input, { ...init, headers, signal: controller.signal });
        const response = await raceWithDeadline(work, timeoutMs, () => controller.abort());
        return normalizeRetryAfter(response, now());
      } finally {
        external?.removeEventListener("abort", onAbort);
      }
    };

    let response = await send();
    if (response.status === 401 && tokenSource !== undefined) {
      tokenSource.invalidate();
      const retryAfterMs = parseRetryAfter(response.headers.get("Retry-After"), now());
      await sleep(backoffDelay(0, 20, retryAfterMs, capMs, options.random));
      response = await send();
    }
    return response;
  };

  return impl as typeof globalThis.fetch;
}
