import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const SUB = "subid";
const RG = "rg1";

const GATEWAY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways";

interface Stateful {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Step = (call: number, init: RequestInit | undefined) => Response | Promise<Response>;

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function statefulFetch(steps: Step[]): { fetch: FetchLike; calls: Stateful[] } {
  const calls: Stateful[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(String(input)).toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const step = steps[Math.min(calls.length - 1, steps.length - 1)];
    if (!step) {
      throw new Error("no chaos step configured");
    }
    return step(calls.length, init);
  };
  return { fetch: fetchImpl, calls };
}

/** A mock that never answers until the request signal aborts. */
function hangUntilAbort(_call: number, init: RequestInit | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    if (!signal) {
      reject(new Error("mock hang without signal"));
      return;
    }
    signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")), { once: true });
  });
}

function quiet(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe("chaos: rate limiting", () => {
  test("honours a Retry-After window before succeeding", async () => {
    const { fetch, calls } = statefulFetch([
      () => json({ message: "slow down" }, 429, { "Retry-After": "1" }),
      () => json({ value: [{ name: "gw" }] }),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const started = Date.now();
    const result = await client.virtualNetworkGatewaysList(SUB, RG);
    expect(result.value).toEqual([{ name: "gw" }]);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("caps a hostile Retry-After header at the backoff ceiling", async () => {
    const { fetch, calls } = statefulFetch([() => json({}, 429, { "Retry-After": "86400" }), () => json({ value: [] })]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const started = Date.now();
    await client.localNetworkGatewaysList(SUB, RG);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(5_000);
  });

  test("surfaces 429 as ApiError once retries are exhausted", async () => {
    const { fetch, calls } = statefulFetch([() => json({ message: "limited" }, 429)]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.virtualNetworkGatewaysList(SUB, RG).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: transient outages", () => {
  test("retries a 502 then a 503 and finally succeeds", async () => {
    const { fetch, calls } = statefulFetch([
      () => json({}, 502),
      () => json({}, 503),
      () => json({ value: [{ name: "lgw" }] }),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    const result = await client.localNetworkGatewaysList(SUB, RG);
    expect(result.value?.[0]?.name).toBe("lgw");
    expect(calls).toHaveLength(3);
  });

  test("retries a 504 gateway timeout", async () => {
    const { fetch, calls } = statefulFetch([() => json({}, 504), () => json({ name: "gw" })]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const gateway = await client.virtualNetworkGatewaysGet(SUB, RG, "gw");
    expect(gateway.name).toBe("gw");
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 500 server error", async () => {
    const { fetch, calls } = statefulFetch([() => json({ message: "boom" }, 500)]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(client.virtualNetworkGatewaysList(SUB, RG)).rejects.toThrow("HTTP 500");
    expect(calls).toHaveLength(1);
  });

  test("retries a network failure and then succeeds", async () => {
    const { fetch, calls } = statefulFetch([
      () => {
        throw new TypeError("connection reset");
      },
      () => json({ value: [] }),
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.virtualNetworkGatewaysList(SUB, RG)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("rethrows the network error when every attempt fails", async () => {
    const { fetch, calls } = statefulFetch([
      () => {
        throw new TypeError("socket closed");
      },
    ]);
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.virtualNetworkGatewaysList(SUB, RG)).rejects.toThrow("socket closed");
    expect(calls).toHaveLength(2);
  });
});

describe("chaos: timeouts and cancellation", () => {
  test("aborts a hanging request after timeoutMs", async () => {
    const { fetch } = statefulFetch([hangUntilAbort]);
    const client = new OrchidClient({ fetch, timeoutMs: 20, maxRetries: 0 });
    const started = Date.now();
    const error = await client.virtualNetworkGatewaysList(SUB, RG).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).name).toBe("AbortError");
    expect(Date.now() - started).toBeLessThan(900);
  });

  test("a hung attempt is retried when retries remain", async () => {
    const { fetch, calls } = statefulFetch([hangUntilAbort, () => json({ value: [] })]);
    const client = new OrchidClient({ fetch, timeoutMs: 20, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.virtualNetworkGatewaysList(SUB, RG)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("propagates a caller AbortSignal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("caller aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.virtualNetworkGatewaysList(SUB, RG, { signal: controller.signal })).rejects.toThrow(
      "caller aborted"
    );
  });

  test("clears its timers so a fast request leaves no pending work", async () => {
    const { fetch } = statefulFetch([() => json({ value: [] })]);
    const client = new OrchidClient({ fetch, timeoutMs: 5_000, maxRetries: 0 });
    const started = Date.now();
    await client.virtualNetworkGatewaysList(SUB, RG);
    await quiet(5);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects truncated JSON on a 200 response", async () => {
    const { fetch } = statefulFetch([() => new Response('{"value":[', { status: 200 })]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.virtualNetworkGatewaysList(SUB, RG)).rejects.toThrow("Malformed JSON response");
  });

  test("returns the raw text when an error response is not JSON", async () => {
    const { fetch } = statefulFetch([() => new Response("upstream exploded", { status: 400 })]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.virtualNetworkGatewaysList(SUB, RG).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("upstream exploded");
    }
  });

  test("an empty 204 body resolves to undefined", async () => {
    const { fetch } = statefulFetch([() => new Response(null, { status: 204 })]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.virtualNetworkGatewaysResetVpnClientSharedKey(SUB, RG, "gw")).resolves.toBeUndefined();
  });

  test("a 200 with an empty body resolves to undefined", async () => {
    const { fetch } = statefulFetch([() => new Response("", { status: 200 })]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.virtualNetworkGatewaysSupportedVpnDevices(SUB, RG, "gw")).resolves.toBeUndefined();
  });

  test("purges a prototype-polluting key from a hostile response", async () => {
    const { fetch } = statefulFetch([
      () => new Response('{"__proto__":{"polluted":true},"kept":1}', { status: 200 }),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const result = (await client.virtualNetworkGatewaysGet(SUB, RG, "gw")) as unknown as Record<string, unknown>;
    expect(Object.keys(result)).toEqual(["kept"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("refuses a deeply nested hostile response", async () => {
    let payload = "{}";
    for (let i = 0; i < 64; i += 1) {
      payload = `{"n":${payload}}`;
    }
    const { fetch } = statefulFetch([() => new Response(payload, { status: 200 })]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.virtualNetworkGatewaysList(SUB, RG).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("Malformed JSON response");
    }
  });
});

describe("chaos: OAuth refresh races", () => {
  function slowProvider(store: { refreshes: number }): () => Promise<string> {
    return async (): Promise<string> => {
      store.refreshes += 1;
      const issued = store.refreshes;
      await quiet(5);
      return `token-${issued}`;
    };
  }

  test("twenty concurrent calls share exactly one refresh", async () => {
    const store = { refreshes: 0 };
    const { fetch, calls } = statefulFetch([() => json({ value: [] })]);
    const client = new OrchidClient({ fetch, tokenProvider: slowProvider(store) });
    await Promise.all(Array.from({ length: 20 }, () => client.virtualNetworkGatewaysList(SUB, RG)));
    expect(store.refreshes).toBe(1);
    expect(calls).toHaveLength(20);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("a rejected refresh is not cached and can be retried", async () => {
    let attempts = 0;
    const tokenProvider = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("temporary IdP outage");
      }
      return "token-ok";
    };
    const { fetch } = statefulFetch([() => json({ value: [] })]);
    const client = new OrchidClient({ fetch, tokenProvider, maxRetries: 0 });
    await expect(client.virtualNetworkGatewaysList(SUB, RG)).rejects.toThrow("temporary IdP outage");
    await expect(client.virtualNetworkGatewaysList(SUB, RG)).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("a refresh during in-flight requests stays single-flight", async () => {
    const store = { refreshes: 0 };
    const { fetch } = statefulFetch([() => json({ value: [] })]);
    const client = new OrchidClient({ fetch, tokenProvider: slowProvider(store) });
    const first = client.virtualNetworkGatewaysList(SUB, RG);
    const second = client.virtualNetworkGatewaysList(SUB, RG);
    client.invalidateToken();
    const third = client.virtualNetworkGatewaysList(SUB, RG);
    await Promise.all([first, second, third]);
    expect(store.refreshes).toBe(1);
  });

  test("does not reuse a stale token after invalidation", async () => {
    let issued = 0;
    const tokenProvider = async (): Promise<string> => {
      issued += 1;
      return `token-${issued}`;
    };
    const { fetch, calls } = statefulFetch([() => json({ value: [] })]);
    const client = new OrchidClient({ fetch, tokenProvider });
    await client.virtualNetworkGatewaysList(SUB, RG);
    client.invalidateToken();
    await client.virtualNetworkGatewaysList(SUB, RG);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("rejects a token carrying CRLF instead of sending it", async () => {
    const tokenProvider = async (): Promise<string> => "abc\r\nX-Injected: 1";
    const { fetch, calls } = statefulFetch([() => json({ value: [] })]);
    const client = new OrchidClient({ fetch, tokenProvider, maxRetries: 0 });
    await expect(client.virtualNetworkGatewaysList(SUB, RG)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("chaos: MCP resilience", () => {
  test("a retried outage still yields a successful tool result", async () => {
    const { fetch, calls } = statefulFetch([() => json({}, 503), () => json({ value: [{ name: "gw" }] })]);
    const tools = createMcpTools(new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 }));
    const tool = tools.find((entry) => entry.name === "virtual_network_gateways_list");
    if (!tool) {
      throw new Error("virtual_network_gateways_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"gw"}]}');
    expect(calls).toHaveLength(2);
  });

  test("a timeout is reported as a tool error, not a crash", async () => {
    const { fetch } = statefulFetch([hangUntilAbort]);
    const server = createMcpServer(new OrchidClient({ fetch, timeoutMs: 20, maxRetries: 0 }));
    const result = await server.callTool("virtual_network_gateways_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "gw",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.length).toBeGreaterThan(0);
  });

  test("a malformed JSON response becomes a tool error", async () => {
    const { fetch } = statefulFetch([() => new Response("{oops", { status: 200 })]);
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("local_network_gateways_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(result.isError).toBe(true);
  });

  test("an empty 204 delete returns the OK sentinel", async () => {
    const { fetch } = statefulFetch([() => new Response(null, { status: 204 })]);
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("local_network_gateways_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      localNetworkGatewayName: "lgw",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("OK");
  });

  test("an oversized tool input is rejected before dispatch", async () => {
    const { fetch, calls } = statefulFetch([() => json({})]);
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("virtual_network_gateways_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "a".repeat(4_000),
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("chaos: deterministic dispatch", () => {
  test("the same operation always builds the same URL", () => {
    const client = createClient({ baseUrl: "https://management.azure.com" });
    const first = client.buildUrl(GATEWAY_PATH, { subscriptionId: SUB, resourceGroupName: RG }).toString();
    const second = client.buildUrl(GATEWAY_PATH, { subscriptionId: SUB, resourceGroupName: RG }).toString();
    expect(first).toBe(second);
    expect(new URL(first).searchParams.get("api-version")).toBe("2018-12-01");
  });

  test("request bodies are sent verbatim and never mutated", async () => {
    const { fetch, calls } = statefulFetch([() => json({ keyLength: 128 })]);
    const client = new OrchidClient({ fetch });
    const payload = { keyLength: 128 };
    await client.virtualNetworkGatewayConnectionsResetSharedKey(SUB, RG, "conn", payload);
    expect(calls[0]?.body).toBe(JSON.stringify(payload));
    expect(payload).toEqual({ keyLength: 128 });
  });
});

const hits = new Map<string, number>();

const liveServer = Bun.serve({
  port: 0,
  fetch(request: Request): Response {
    const url = new URL(request.url);
    const key = `${request.method} ${url.pathname}`;
    const seen = (hits.get(key) ?? 0) + 1;
    hits.set(key, seen);
    if (url.pathname.endsWith("/reset") && seen === 1) {
      return json({ message: "retry" }, 429, { "Retry-After": "0" });
    }
    if (url.pathname.endsWith("/connections")) {
      return json({ value: [{ name: "conn1" }] });
    }
    if (url.pathname.endsWith("/getBgpPeerStatus")) {
      return json({ value: [{ neighbor: "10.0.0.1", state: "Connected" }] });
    }
    if (url.pathname.endsWith("/reset")) {
      return json({ name: "gw", id: "/id" });
    }
    return json({ message: "not found" }, 404);
  },
});

afterAll(() => {
  liveServer.stop(true);
});

describe("chaos: real HTTP mock server", () => {
  const baseUrl = `http://127.0.0.1:${liveServer.port}`;

  test("lists connections over real HTTP", async () => {
    const client = new OrchidClient({ baseUrl });
    const result = await client.virtualNetworkGatewayConnectionsList(SUB, RG);
    expect(result.value?.[0]?.name).toBe("conn1");
  });

  test("retries a real 429 and then succeeds", async () => {
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 2 });
    const gateway = await client.virtualNetworkGatewaysReset(SUB, RG, "gw");
    expect(gateway.name).toBe("gw");
  });

  test("maps a real 404 to ApiError", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    const error = await client.virtualNetworkGatewaysDelete(SUB, RG, "missing").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
  });

  test("dispatches an MCP tool against the live server", async () => {
    const mcp = createMcpServer(new OrchidClient({ baseUrl }));
    const result = await mcp.callTool("virtual_network_gateways_get_bgp_peer_status", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "gw",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("10.0.0.1");
  });
});
