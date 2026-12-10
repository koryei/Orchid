import { describe, expect, test } from "bun:test";
import {
  ApiError,
  TimeoutError,
  createClient,
  type FetchLike,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
  signal: AbortSignal | undefined;
}

type Responder = (url: URL, call: number, init: RequestInit | undefined) => Response | Promise<Response>;

function mockFetch(handler: Responder): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      signal: init?.signal ?? undefined,
    });
    return handler(url, calls.length, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function empty(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

function raw(text: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(text, { status, headers: { "Content-Type": "application/json", ...headers } });
}

function hangingFetch(): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        reject(new DOMException("aborted", "AbortError"));
      });
    });
}

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg-eventhub";
const NS = "sdk-Namespace-5849";
const HUB = "sdk-EventHub-10";

describe("chaos: 429 rate limiting and Retry-After", () => {
  test("retries a 429 with a numeric Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = createClient({ fetch, baseDelayMs: 1 });
    await expect(client.listNamespaces(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("honours an HTTP-date Retry-After header without sleeping past the cap", async () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({}, 429, { "Retry-After": past }) : json({ value: [{ name: "ns" }] })
    );
    const client = createClient({ fetch, baseDelayMs: 1, maxDelayMs: 5 });
    const result = await client.listNamespacesByResourceGroup(SUB, RG);
    expect(result).toEqual({ value: [{ name: "ns" }] });
    expect(calls).toHaveLength(2);
  });

  test("caps a hostile Retry-After value at maxDelayMs", async () => {
    const started = performance.now();
    const { fetch } = mockFetch((_url, call) =>
      call === 1 ? json({}, 429, { "Retry-After": "100000" }) : json({ value: [] })
    );
    const client = createClient({ fetch, baseDelayMs: 1, maxDelayMs: 10 });
    await client.listNamespaces(SUB);
    expect(performance.now() - started).toBeLessThan(2_000);
  });

  test("surfaces the final 429 as an ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "TooManyRequests" }, 429));
    const client = createClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const error = await client.listNamespaces(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(calls).toHaveLength(3);
  });

  test("uses exponential backoff when a 429 carries no Retry-After", async () => {
    const stamps: number[] = [];
    const { fetch } = mockFetch((_url, call) => {
      stamps.push(performance.now());
      return call <= 2 ? json({}, 429) : json({ ok: true });
    });
    const client = createClient({ fetch, baseDelayMs: 20, maxRetries: 3 });
    await client.listOperations();
    expect(stamps).toHaveLength(3);
    const firstGap = (stamps[1] ?? 0) - (stamps[0] ?? 0);
    const secondGap = (stamps[2] ?? 0) - (stamps[1] ?? 0);
    expect(firstGap).toBeGreaterThanOrEqual(18);
    expect(secondGap).toBeGreaterThanOrEqual(firstGap);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("retries 502 then 503 then succeeds on 200", async () => {
    const { fetch, calls } = mockFetch((_url, call) => {
      if (call === 1) {
        return json({ message: "bad gateway" }, 502);
      }
      if (call === 2) {
        return json({ message: "unavailable" }, 503);
      }
      return json({ value: [{ name: "hub" }] });
    });
    const client = createClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.listEventHubs(SUB, RG, NS)).resolves.toEqual({ value: [{ name: "hub" }] });
    expect(calls).toHaveLength(3);
  });

  test("retries a 504 gateway timeout and reports the recovered payload", async () => {
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ message: "gateway timeout" }, 504) : json({ name: HUB, properties: {} })
    );
    const client = createClient({ fetch, baseDelayMs: 1 });
    await expect(client.getEventHub(SUB, RG, NS, HUB)).resolves.toEqual({ name: HUB, properties: {} });
    expect(calls).toHaveLength(2);
  });

  test("does not retry a non-retryable 400 and keeps the parsed error body", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "invalid" }, 400));
    const client = createClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const error = await client.getEventHub(SUB, RG, NS, HUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toEqual({ code: "BadRequest", message: "invalid" });
    }
    expect(calls).toHaveLength(1);
  });

  test("retries a transport failure (fetch rejects) and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, call) => {
      if (call === 1) {
        throw new TypeError("connection reset");
      }
      return json({ value: [] });
    });
    const client = createClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listConsumerGroups(SUB, RG, NS, HUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: AbortController timeouts and caller aborts", () => {
  test("aborts a hung request with TimeoutError after timeoutMs", async () => {
    const client = createClient({ fetch: hangingFetch(), timeoutMs: 20, baseDelayMs: 1, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
  });

  test("a caller AbortSignal cancels the request and propagates the reason", async () => {
    const controller = new AbortController();
    const client = createClient({ fetch: hangingFetch(), timeoutMs: 5_000, maxRetries: 2 });
    const pending = client.listNamespaces(SUB, { signal: controller.signal });
    controller.abort(new Error("caller cancelled"));
    await expect(pending).rejects.toThrow("caller cancelled");
  });

  test("refuses to dispatch when the signal is already aborted", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const controller = new AbortController();
    controller.abort();
    const client = createClient({ fetch });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow(
      "Request aborted before send"
    );
    expect(calls).toHaveLength(0);
  });

  test("a timeout is retried and can still succeed on a later attempt", async () => {
    const { fetch, calls } = mockFetch(
      (_url, call, init) =>
        new Promise<Response>((resolve, reject) => {
          if (call === 1) {
            init?.signal?.addEventListener("abort", () => {
              reject(new DOMException("aborted", "AbortError"));
            });
            return;
          }
          resolve(json({ value: [{ name: "recovered" }] }));
        })
    );
    const client = createClient({ fetch, timeoutMs: 20, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listNamespaces(SUB)).resolves.toEqual({ value: [{ name: "recovered" }] });
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: malformed and empty bodies", () => {
  test("rejects truncated JSON from a 200 response", async () => {
    const { fetch } = mockFetch(() => raw('{"value": [{"name": "trunc'));
    const client = createClient({ fetch, maxRetries: 0 });
    await expect(client.listNamespaces(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("keeps a non-JSON error body as text on the ApiError", async () => {
    const { fetch } = mockFetch(() => raw("upstream exploded", 500));
    const client = createClient({ fetch, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("upstream exploded");
    }
  });

  test("treats an empty body on a 200 as undefined data", async () => {
    const { fetch } = mockFetch(() => empty(200));
    const client = createClient({ fetch });
    await expect(client.getNetworkRuleSet(SUB, RG, NS)).resolves.toBeUndefined();
  });

  test("resolves delete operations that answer 204 with no body", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = createClient({ fetch });
    await expect(client.deleteConsumerGroup(SUB, RG, NS, HUB, "$Default")).resolves.toBeUndefined();
    await expect(client.deleteDisasterRecoveryConfig(SUB, RG, NS, "alias1")).resolves.toBeUndefined();
    await expect(client.breakPairing(SUB, RG, NS, "alias1")).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE", "POST"]);
  });

  test("whitespace-only bodies are treated as empty rather than malformed", async () => {
    const { fetch } = mockFetch(() => new Response("   \n\t ", { status: 200 }));
    const client = createClient({ fetch });
    await expect(client.listOperations()).resolves.toBeUndefined();
  });
});

describe("chaos: single-flight OAuth refresh races", () => {
  test("twenty concurrent calls trigger exactly one refresh", async () => {
    let refreshes = 0;
    const provider = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    };
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, token: provider });
    await Promise.all(Array.from({ length: 20 }, () => client.listNamespaces(SUB)));
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(20);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a 401 invalidates the cached token so the next call refreshes exactly once", async () => {
    let refreshes = 0;
    const provider = async (): Promise<string> => {
      refreshes += 1;
      return `token-${refreshes}`;
    };
    const { fetch, calls } = mockFetch((_url, call) =>
      call === 1 ? json({ message: "expired" }, 401) : json({ value: [] })
    );
    const client = createClient({ fetch, token: provider, maxRetries: 0 });
    await expect(client.listNamespaces(SUB)).rejects.toThrow("401");
    await client.listNamespaces(SUB);
    await client.listNamespaces(SUB);
    expect(refreshes).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
    expect(calls[2]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("a rejected refresh is not cached and later calls retry cleanly", async () => {
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "fresh-token";
    };
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, token: provider, maxRetries: 0 });
    await expect(client.listNamespaces(SUB)).rejects.toThrow("refresh failed");
    await client.listNamespaces(SUB);
    expect(attempts).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer fresh-token");
  });

  test("concurrent callers during a refresh failure all see the error and none hang", async () => {
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      await new Promise((resolve) => setTimeout(resolve, 2));
      if (attempts === 1) {
        throw new Error("idp down");
      }
      return "recovered";
    };
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, token: provider, maxRetries: 0 });
    const results = await Promise.allSettled([
      client.listNamespaces(SUB),
      client.listNamespaces(SUB),
      client.listNamespaces(SUB),
    ]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    await expect(client.listNamespaces(SUB)).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("a refresh returning a CRLF token is rejected before it reaches a header", async () => {
    const provider = async (): Promise<string> => "bad\r\nX-Injected: 1";
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, token: provider, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("tool handlers surface retried outages as structured errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "down" }, 503));
    const server = createMcpServer(createClient({ fetch, baseDelayMs: 1, maxRetries: 1 }));
    const result = await server.callTool("namespaces_list", { subscriptionId: SUB });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
  });

  test("tool handlers recover when a retry succeeds", async () => {
    const { fetch } = mockFetch((_url, call) =>
      call === 1 ? json({}, 429, { "Retry-After": "0" }) : json({ value: [{ name: "ns" }] })
    );
    const tools = createMcpTools(createClient({ fetch, baseDelayMs: 1 }));
    const tool = tools.find((entry) => entry.name === "namespaces_list");
    if (!tool) {
      throw new Error("namespaces_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"ns"}]}');
  });

  test("a 204 delete tool returns a null text payload", async () => {
    const { fetch } = mockFetch(() => empty(204));
    const server = createMcpServer(createClient({ fetch }));
    const result = await server.callTool("event_hubs_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      namespaceName: NS,
      eventHubName: HUB,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("a timeout inside an MCP tool is reported, not thrown", async () => {
    const server = createMcpServer(createClient({ fetch: hangingFetch(), timeoutMs: 10, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("timed out");
  });

  test("malformed JSON from the API becomes a tool error instead of a crash", async () => {
    const { fetch } = mockFetch(() => raw("{not json"));
    const server = createMcpServer(createClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("namespaces_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      namespaceName: NS,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });
});

describe("chaos: stateful mock sequences", () => {
  test("a stateful store survives create, read and delete over one mock", async () => {
    const store = new Map<string, { name: string; properties: { partitionCount: number } }>();
    const { fetch, calls } = mockFetch((url, _call, init) => {
      const name = url.pathname.split("/").pop() ?? "";
      if (init?.method === "PUT") {
        const body = JSON.parse(String(init.body)) as { properties: { partitionCount: number } };
        store.set(name, { name, properties: body.properties });
        return json(store.get(name));
      }
      if (init?.method === "DELETE") {
        store.delete(name);
        return empty(204);
      }
      const found = store.get(name);
      return found === undefined ? json({ message: "not found" }, 404) : json(found);
    });
    const client = createClient({ fetch });
    await client.createOrUpdateEventHub(SUB, RG, NS, HUB, { properties: { partitionCount: 4 } });
    await expect(client.getEventHub(SUB, RG, NS, HUB)).resolves.toEqual({
      name: HUB,
      properties: { partitionCount: 4 },
    });
    await client.deleteEventHub(SUB, RG, NS, HUB);
    const missing = await client.getEventHub(SUB, RG, NS, HUB).catch((err: unknown) => err);
    expect(missing instanceof ApiError).toBe(true);
    if (missing instanceof ApiError) {
      expect(missing.status).toBe(404);
    }
    expect(store.size).toBe(0);
    expect(calls).toHaveLength(4);
  });

  test("paths and api-version stay stable across a mixed workload", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listOperations();
    await client.listDisasterRecoveryConfigs(SUB, RG, NS);
    await client.getMessagingPlan(SUB, RG, NS);
    for (const call of calls) {
      const url = new URL(call.url);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.searchParams.get("api-version")).toBe("2017-04-01");
    }
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/providers/Microsoft.EventHub/operations",
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.EventHub/namespaces/${NS}/disasterRecoveryConfigs`,
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.EventHub/namespaces/${NS}/messagingplan`,
    ]);
  });
});
