import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, PeeringClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

/**
 * Stateful chaos mock HTTP server. Each request advances a scripted list of
 * behaviours, so a single endpoint can rate-limit, fail transiently, hang,
 * truncate, or return malformed payloads across successive attempts.
 */
export type ChaosStep =
  | { kind: "json"; status?: number; body: unknown; headers?: Record<string, string> }
  | { kind: "text"; status?: number; body: string; headers?: Record<string, string> }
  | { kind: "empty"; status: number; headers?: Record<string, string> }
  | { kind: "hang"; ms?: number }
  | { kind: "truncate"; body: string };

export interface ChaosHit {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly authorization: string | null;
  readonly apiVersion: string | null;
}

export interface ChaosServer {
  readonly baseUrl: string;
  readonly hits: ChaosHit[];
  /** Replace the remaining script (already-consumed steps are kept for history). */
  script(steps: ChaosStep[]): void;
  stop(): void;
}

const DEFAULT_LATENCY_MS = 5;

/** Start a stateful mock server; once the script is exhausted it answers 200 `{}`. */
export function startChaos(steps: ChaosStep[] = [], latencyMs = DEFAULT_LATENCY_MS): ChaosServer {
  let queue: ChaosStep[] = [...steps];
  const hits: ChaosHit[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      hits.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("authorization"),
        apiVersion: url.searchParams.get("api-version"),
      });
      const step = queue.shift();
      if (latencyMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, latencyMs));
      }
      if (step === undefined) {
        return Response.json({});
      }
      switch (step.kind) {
        case "hang": {
          await new Promise((resolve) => setTimeout(resolve, step.ms ?? 400));
          return Response.json({});
        }
        case "empty":
          return new Response(null, { status: step.status, headers: step.headers });
        case "truncate":
          return new Response(step.body, {
            status: 200,
            headers: { "Content-Type": "application/json", "Content-Length": String(step.body.length + 64) },
          });
        case "text":
          return new Response(step.body, {
            status: step.status ?? 200,
            headers: { "Content-Type": "application/json", ...step.headers },
          });
        default:
          return new Response(JSON.stringify(step.body), {
            status: step.status ?? 200,
            headers: { "Content-Type": "application/json", ...step.headers },
          });
      }
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    hits,
    script(next: ChaosStep[]): void {
      queue = [...next];
    },
    stop(): void {
      server.stop(true);
    },
  };
}

/** Fast deterministic fetch that counts calls and can fail on demand. */
export function countingFetch(
  handler: (call: number, url: URL) => Response | Promise<Response>
): { fetch: FetchLike; count: () => number } {
  let calls = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls += 1;
    const url = new URL(input instanceof Request ? input.url : String(input));
    void init;
    return handler(calls, url);
  };
  return { fetch: fetchImpl, count: () => calls };
}

export const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
export const RESOURCE_GROUP = "MyResourceGroup";

describe("chaos mock HTTP transport", () => {
  let chaos: ChaosServer;

  beforeAll(() => {
    chaos = startChaos();
  });

  afterAll(() => {
    chaos.stop();
  });

  test("retries 429 honouring Retry-After and then succeeds against the live mock", async () => {
    chaos.script([
      { kind: "json", status: 429, body: { message: "slow down" }, headers: { "Retry-After": "1" } },
      { kind: "json", body: { value: [{ name: "operations" }] } },
    ]);
    const client = new PeeringClient({ baseUrl: chaos.baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const started = Date.now();
    const result = await client.listOperations();
    const elapsed = Date.now() - started;
    expect(result).toEqual({ value: [{ name: "operations" }] });
    expect(chaos.hits.length).toBeGreaterThanOrEqual(2);
    expect(elapsed).toBeGreaterThanOrEqual(900);
    expect(chaos.hits[0]?.apiVersion).toBe("2019-09-01-preview");
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    chaos.script([
      { kind: "json", status: 503, body: { message: "down" } },
      { kind: "json", status: 503, body: { message: "down" } },
    ]);
    const client = new PeeringClient({ baseUrl: chaos.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.listPeeringServiceLocations(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
  });

  test("recovers from a 502 then a 504 transient outage", async () => {
    chaos.script([
      { kind: "json", status: 502, body: { message: "bad gateway" } },
      { kind: "json", status: 504, body: { message: "gateway timeout" } },
      { kind: "json", body: { value: [] } },
    ]);
    const client = createClient({ baseUrl: chaos.baseUrl, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.listPeeringServiceProviders(SUBSCRIPTION)).resolves.toEqual({ value: [] });
  });

  test("aborts a hanging request through the per-attempt timeout", async () => {
    chaos.script([{ kind: "hang", ms: 500 }]);
    const client = new PeeringClient({ baseUrl: chaos.baseUrl, timeoutMs: 40, maxRetries: 0 });
    await expect(client.listPeeringsBySubscription(SUBSCRIPTION)).rejects.toThrow("Request timed out after 40ms");
  });

  test("retries a timed-out attempt and then succeeds", async () => {
    chaos.script([{ kind: "hang", ms: 400 }, { kind: "json", body: { value: [{ name: "p" }] } }]);
    const client = new PeeringClient({ baseUrl: chaos.baseUrl, timeoutMs: 60, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.listPeeringsBySubscription(SUBSCRIPTION)).resolves.toEqual({ value: [{ name: "p" }] });
  });

  test("rejects malformed JSON on a 200 response", async () => {
    chaos.script([{ kind: "text", body: "{not-json" }]);
    const client = new PeeringClient({ baseUrl: chaos.baseUrl, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("keeps a malformed error body as text on a non-2xx response", async () => {
    chaos.script([{ kind: "text", status: 400, body: "bad<xml" }]);
    const client = new PeeringClient({ baseUrl: chaos.baseUrl, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("bad<xml");
    }
  });

  test("resolves void deletes on an empty 204 response", async () => {
    chaos.script([{ kind: "empty", status: 204 }]);
    const client = new PeeringClient({ baseUrl: chaos.baseUrl });
    await expect(client.deletePeering(SUBSCRIPTION, RESOURCE_GROUP, "MyPeering")).resolves.toBeUndefined();
    expect(chaos.hits[chaos.hits.length - 1]?.method).toBe("DELETE");
  });

  test("settles a truncated ReadableStream body without hanging", async () => {
    chaos.script([{ kind: "truncate", body: '{"value":[{"name":"op"}' }]);
    const client = new PeeringClient({ baseUrl: chaos.baseUrl, maxRetries: 0 });
    const outcome = await client.listOperations().then(
      (value) => value,
      (error: unknown) => error
    );
    expect(outcome).toBeDefined();
    if (!(outcome instanceof ApiError)) {
      expect(outcome instanceof Error).toBe(true);
    }
  });

  test("honours an HTTP-date Retry-After header", async () => {
    const at = new Date(Date.now() + 1000).toUTCString();
    chaos.script([
      { kind: "json", status: 429, body: { message: "later" }, headers: { "Retry-After": at } },
      { kind: "json", body: { value: [] } },
    ]);
    const client = new PeeringClient({ baseUrl: chaos.baseUrl, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
  });

  test("propagates MCP tool errors for a persistent 503 with a bounded message", async () => {
    chaos.script([{ kind: "json", status: 503, body: { message: "unavailable" } }]);
    const server = createMcpServer(new PeeringClient({ baseUrl: chaos.baseUrl, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect((result.content[0]?.text ?? "").length).toBeLessThan(600);
  });
});
