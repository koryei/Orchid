/**
 * Stateful chaos harness for the Storage Sync SDK test suite.
 *
 * `createChaosFetch` scripts a per-request behaviour sequence (429 with
 * Retry-After, 502/503/504 outages, hangs, malformed JSON, empty 204 ...) and
 * records every request the SDK makes. `startChaosServer` exposes the same
 * scripted behaviour over a real local `Bun.serve` HTTP port for end-to-end
 * tests that must go through the Web `fetch` stack.
 */
import type { FetchLike } from "../src/client";
import type { ChaosServerStep, ChaosStep } from "./chaos-step";

export type { ChaosServerStep, ChaosStep } from "./chaos-step";

/** Recorded request, rebuilt from the init the SDK passed to fetch. */
export interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
  readonly at: number;
}

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}): ChaosStep => ({
  kind: "json",
  status,
  body,
  headers,
});

export const empty = (status = 204, headers: Record<string, string> = {}): ChaosStep => ({
  kind: "empty",
  status,
  headers,
});

export const malformed = (body = "{not-json", status = 200): ChaosStep => ({ kind: "malformed", body, status });

export const hang = (): ChaosStep => ({ kind: "hang" });

export const networkError = (message = "socket hang up"): ChaosStep => ({ kind: "network-error", message });

/** Build a Response (or reject/hang) for one step. */
function respond(step: ChaosStep, signal: AbortSignal | null | undefined): Promise<Response> {
  switch (step.kind) {
    case "json":
      return Promise.resolve(
        new Response(JSON.stringify(step.body), {
          status: step.status ?? 200,
          headers: { "Content-Type": "application/json", ...step.headers },
        })
      );
    case "empty":
      return Promise.resolve(new Response(null, { status: step.status, headers: step.headers }));
    case "malformed":
      return Promise.resolve(
        new Response(step.body, {
          status: step.status ?? 200,
          headers: { "Content-Type": "application/json", ...step.headers },
        })
      );
    case "network-error":
      return Promise.reject(new Error(step.message));
    case "hang":
      return new Promise<Response>((_resolve, reject) => {
        signal?.addEventListener("abort", () => reject(new Error("The operation was aborted")), { once: true });
      });
  }
}

export interface ChaosFetch {
  readonly fetch: FetchLike;
  readonly calls: RecordedCall[];
}

/**
 * Scripted fetch. Entry `n` (1-based) is used for the n-th request; once the
 * script is exhausted `fallback` (default: a 200 JSON `{}`) is used.
 */
export function createChaosFetch(steps: readonly ChaosStep[], fallback: ChaosStep = json({})): ChaosFetch {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      at: Date.now(),
    });
    const step = steps[calls.length - 1] ?? fallback;
    return respond(step, init?.signal);
  };
  return { fetch: fetchImpl, calls };
}

/** Scripted responses served by a real local HTTP server. */
export interface ChaosServer {
  readonly baseUrl: string;
  readonly hits: { count: number };
  stop(): void;
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Real `Bun.serve` mock whose behaviour changes per request. Entries may carry
 * a `delayMs` so the client-side AbortController timeout can be exercised.
 */
export function startChaosServer(
  steps: readonly ChaosServerStep[],
  fallback: ChaosStep = json({ value: [] })
): ChaosServer {
  const hits = { count: 0 };
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      hits.count += 1;
      const entry = steps[hits.count - 1];
      const step = entry?.step ?? fallback;
      if (entry?.delayMs !== undefined && entry.delayMs > 0) {
        await sleep(entry.delayMs);
      }
      return respond(step, request.signal);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    hits,
    stop: () => {
      server.stop(true);
    },
  };
}
