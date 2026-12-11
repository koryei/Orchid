import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  parseRetryAfter,
  type ClientOptions,
  type ManagedCluster,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

const CLUSTER: ManagedCluster = {
  id: "/subscriptions/subid1/resourcegroups/rg1/providers/Microsoft.ContainerService/managedClusters/clustername1",
  location: "location1",
  name: "clustername1",
  properties: { kubernetesVersion: "1.9.6", provisioningState: "Succeeded" },
};

const CLUSTER_BASE = { subscriptionId: "subid1", resourceGroupName: "rg1" };

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Behaviour switches on the last path segment, so one server can play every scenario. */
type Scenario =
  | "ok"
  | "ratelimit"
  | "retry-date"
  | "retry-seconds"
  | "outage"
  | "down"
  | "hang"
  | "badjson"
  | "empty"
  | "text-error";

const hits = new Map<string, number>();

function bump(key: string): number {
  const next = (hits.get(key) ?? 0) + 1;
  hits.set(key, next);
  return next;
}

function hitsFor(scenario: Scenario): number {
  return hits.get(`${scenario}:GET`) ?? 0;
}

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const segments = url.pathname.split("/");
      const scenario = (segments[segments.length - 1] ?? "ok") as Scenario;
      const attempt = bump(`${scenario}:${request.method}`);
      switch (scenario) {
        case "ratelimit":
          return attempt < 3 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CLUSTER);
        case "retry-date":
          return attempt < 2
            ? json({ message: "slow down" }, 429, {
                "Retry-After": new Date(Date.now() - 60_000).toUTCString(),
              })
            : json(CLUSTER);
        case "retry-seconds":
          return attempt < 2 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(CLUSTER);
        case "outage":
          if (attempt === 1) return json({ code: "503", message: "unavailable" }, 503);
          if (attempt === 2) return json({ code: "502", message: "bad gateway" }, 502);
          if (attempt === 3) return json({ code: "504", message: "gateway timeout" }, 504);
          return json(CLUSTER);
        case "down":
          return json({ code: "503", message: "unavailable" }, 503);
        case "hang":
          return new Promise<Response>(() => {});
        case "badjson":
          return new Response("{not-json", { status: 200 });
        case "empty":
          return new Response(null, { status: 204 });
        case "text-error":
          return new Response("upstream exploded", { status: 500 });
        default:
          return json(CLUSTER);
      }
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(extra: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({ baseUrl, maxRetries: 2, baseDelayMs: 1, timeoutMs: 200, ...extra });
}

describe("chaos: rate limiting and transient outages", () => {
  test("429 retries honour Retry-After: 0 until the mock succeeds", async () => {
    const result = await client().managedClustersGet({ ...CLUSTER_BASE, resourceName: "ratelimit" });
    expect(result.name).toBe("clustername1");
    expect(hitsFor("ratelimit")).toBe(3);
  });

  test("429 retries accept an HTTP-date Retry-After in the past", async () => {
    const started = Date.now();
    const result = await client().managedClustersGet({ ...CLUSTER_BASE, resourceName: "retry-date" });
    expect(result.name).toBe("clustername1");
    expect(hitsFor("retry-date")).toBe(2);
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("429 retries wait for Retry-After: 1 second", async () => {
    const started = Date.now();
    const result = await client().managedClustersGet({ ...CLUSTER_BASE, resourceName: "retry-seconds" });
    expect(result.name).toBe("clustername1");
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("502, 503 and 504 are retried in sequence", async () => {
    const result = await client({ maxRetries: 3 }).managedClustersGet({
      ...CLUSTER_BASE,
      resourceName: "outage",
    });
    expect(result.name).toBe("clustername1");
    expect(hitsFor("outage")).toBe(4);
  });

  test("exhausted retries surface an ApiError with the server body", async () => {
    const error: unknown = await client({ maxRetries: 1 })
      .managedClustersGet({ ...CLUSTER_BASE, resourceName: "down" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "unavailable" });
    }
    expect(hitsFor("down")).toBe(2);
  });

  test("non-retryable 500 is attempted exactly once", async () => {
    const error: unknown = await client({ maxRetries: 3 })
      .managedClustersGet({ ...CLUSTER_BASE, resourceName: "text-error" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream exploded");
    }
    expect(hitsFor("text-error")).toBe(1);
  });

  test("a hanging server trips the AbortController timeout and is retried", async () => {
    const error: unknown = await client({ maxRetries: 1, timeoutMs: 40 })
      .managedClustersGet({ ...CLUSTER_BASE, resourceName: "hang" })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(hitsFor("hang")).toBe(2);
  });

  test("a caller abort stops retrying immediately", async () => {
    const before = hitsFor("hang");
    const controller = new AbortController();
    const running = client({ maxRetries: 5, timeoutMs: 5_000 })
      .managedClustersGet({ ...CLUSTER_BASE, resourceName: "hang" }, { signal: controller.signal })
      .catch((err: unknown) => err);
    setTimeout(() => controller.abort(), 20);
    const error: unknown = await running;
    expect(error instanceof Error).toBe(true);
    expect(hitsFor("hang")).toBe(before + 1);
  });

  test("an already-aborted signal never reaches the network", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      client().managedClustersGet({ ...CLUSTER_BASE, resourceName: "ok" }, { signal: controller.signal })
    ).rejects.toThrow("Request aborted by the caller");
  });

  test("malformed JSON on a 200 response is rejected", async () => {
    await expect(
      client().managedClustersGet({ ...CLUSTER_BASE, resourceName: "badjson" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("an empty 204 body resolves to undefined", async () => {
    const result = await client().managedClustersDelete({ ...CLUSTER_BASE, resourceName: "empty" });
    expect(result).toBeUndefined();
  });

  test("parseRetryAfter handles seconds, dates, clamping and garbage", () => {
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("")).toBeNull();
    expect(parseRetryAfter("garbage")).toBeNull();
    expect(parseRetryAfter("0")).toBe(0);
    expect(parseRetryAfter("1")).toBe(1_000);
    expect(parseRetryAfter("120")).toBe(2_000);
    expect(parseRetryAfter(new Date(Date.now() - 1_000).toUTCString())).toBe(0);
    expect(parseRetryAfter(new Date(Date.now() + 60_000).toUTCString())).toBe(2_000);
  });
});

describe("chaos: MCP dispatch over a flaky transport", () => {
  test("MCP tool reports the exhausted retry as an error result", async () => {
    const mcp = createMcpServer(client({ maxRetries: 0 }));
    const result = await mcp.callTool("managed_clusters_get", { ...CLUSTER_BASE, resourceName: "down" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("MCP tool survives a retried outage and serializes the payload", async () => {
    const mcp = createMcpServer(client({ maxRetries: 3 }));
    const result = await mcp.callTool("managed_clusters_get", { ...CLUSTER_BASE, resourceName: "outage" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(CLUSTER);
  });

  test("MCP tool surfaces a malformed JSON payload as an error result", async () => {
    const mcp = createMcpServer(client({ maxRetries: 0 }));
    const result = await mcp.callTool("managed_clusters_get", { ...CLUSTER_BASE, resourceName: "badjson" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("createClient honours a custom base URL", () => {
    const direct = createClient({ baseUrl });
    expect(direct.baseUrl).toBe(baseUrl);
  });
});
