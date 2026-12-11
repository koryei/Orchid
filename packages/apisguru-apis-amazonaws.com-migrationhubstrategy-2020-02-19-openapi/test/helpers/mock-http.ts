/**
 * Shared chaos harness: a stateful mock HTTP transport whose behaviour changes
 * per request (429 with Retry-After, 502/503/504 outages, hangs, malformed
 * JSON, empty 204 responses) plus single-flight OAuth token fakes.
 *
 * The mock mirrors real fetch semantics: a request whose signal is already
 * aborted rejects with an AbortError and is never recorded as sent.
 */
import { MigrationHubStrategyClient, withSingleFlightToken } from "../../src/client";

export const BASE = "https://migrationhub-strategy.us-east-1.amazonaws.com";

export interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

/** Reply recipe for one mock request. */
export interface Reply {
  status?: number;
  body?: string;
  headers?: Record<string, string>;
  /** Milliseconds to wait before answering (used for timeout tests). */
  delayMs?: number;
  /** When set, the mock never settles until this promise resolves. */
  gate?: Promise<void>;
}

export type Script = (call: RecordedCall, index: number) => Reply | Promise<Reply>;

export interface MockTransport {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
}

function abortError(): DOMException {
  return new DOMException("The operation was aborted.", "AbortError");
}

function waitAbortable(ms: number, signal: AbortSignal | null | undefined): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(abortError());
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort);
  });
}

/** Builds a fetch stand-in that replays `script` for every request. */
export function mockTransport(script: Script): MockTransport {
  const calls: RecordedCall[] = [];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (init?.signal?.aborted === true) {
      throw abortError();
    }
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    const index = calls.length;
    calls.push(call);
    const reply = await script(call, index);
    if (reply.gate !== undefined) {
      await reply.gate;
    }
    if (reply.delayMs !== undefined) {
      await waitAbortable(reply.delayMs, init?.signal);
    }
    const status = reply.status ?? 200;
    const body = reply.body ?? JSON.stringify({ ok: true });
    if (status === 204 || status === 205 || status === 304) {
      return new Response(null, { status, headers: reply.headers });
    }
    return new Response(body, { status, headers: reply.headers ?? {} });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

/** Client wired to a mock transport with retry-friendly defaults. */
export function chaosClient(
  transport: MockTransport,
  overrides: { timeoutMs?: number; maxRetries?: number } = {}
): MigrationHubStrategyClient {
  return new MigrationHubStrategyClient({
    fetch: transport.fetch,
    maxRetries: overrides.maxRetries ?? 2,
    timeoutMs: overrides.timeoutMs ?? 500,
  });
}

/** A deferred promise used to hold a mock reply open. */
export function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

/** Counting, concurrency-tracking token provider. */
export interface TokenHarness {
  provider: () => Promise<string | undefined>;
  calls: number;
  maxConcurrent: number;
}

/**
 * Provider that resolves after `delayMs`, tracking how many refreshes overlapped.
 * Every refresh returns a distinct token so leakage between requests is visible.
 */
export function tokenHarness(delayMs: number, ttlMs = 60_000): TokenHarness {
  const harness: TokenHarness = {
    provider: () => Promise.resolve(undefined),
    calls: 0,
    maxConcurrent: 0,
  };
  let current = 0;
  let expiresAt = 0;
  let active = 0;
  harness.provider = async (): Promise<string | undefined> => {
    if (expiresAt > Date.now()) {
      return `token-${current}`;
    }
    harness.calls += 1;
    active += 1;
    harness.maxConcurrent = Math.max(harness.maxConcurrent, active);
    await waitAbortable(delayMs, null);
    active -= 1;
    current += 1;
    expiresAt = Date.now() + ttlMs;
    return `token-${current}`;
  };
  return harness;
}

export { withSingleFlightToken };
