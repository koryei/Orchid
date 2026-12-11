import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ClientOptions } from "../src/client";
import { createMcpServer } from "../src/mcp";

/**
 * Stateful chaos mock: a real Bun.serve HTTP server whose answer depends on
 * how many times a path was hit, so retries, backoff and timeouts are
 * exercised over the wire instead of through a hand-rolled stub.
 */
type Mode = "ok" | "flaky429" | "always429" | "outage502" | "outage503" | "outage504" | "hang" | "malformed" | "empty204" | "gone410";

interface Hit {
  method: string;
  path: string;
  authorization: string | null;
  apiVersion: string | null;
  peer: string | null;
  body: string;
}

const hits: Hit[] = [];
const modes = new Map<string, Mode>();
let server: ReturnType<typeof Bun.serve> | undefined;
let baseUrl = "";

function modeFor(path: string): Mode {
  for (const [tag, mode] of modes) {
    if (path.includes(tag)) {
      return mode;
    }
  }
  return "ok";
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = await request.text();
      hits.push({
        method: request.method,
        path: url.pathname,
        authorization: request.headers.get("authorization"),
        apiVersion: url.searchParams.get("api-version"),
        peer: url.searchParams.get("peer"),
        body,
      });
      const attempts = hits.filter((hit) => hit.path === url.pathname).length;
      const mode = modeFor(url.pathname);
      if (mode === "hang") {
        await new Promise((resolve) => setTimeout(resolve, 300));
        return Response.json({ message: "late" });
      }
      if (mode === "always429") {
        return Response.json({ message: "slow down" }, { status: 429, headers: { "Retry-After": "1" } });
      }
      if (mode === "flaky429" && attempts === 1) {
        return Response.json({ message: "slow down" }, { status: 429, headers: { "Retry-After": "1" } });
      }
      if (mode === "outage502" && attempts <= 2) {
        return Response.json({ message: "bad gateway" }, { status: 502 });
      }
      if (mode === "outage503" && attempts === 1) {
        return Response.json({ message: "unavailable" }, { status: 503 });
      }
      if (mode === "outage504" && attempts === 1) {
        return Response.json({ message: "gateway timeout" }, { status: 504 });
      }
      if (mode === "malformed") {
        return new Response('{"value": [1, 2', { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (mode === "empty204") {
        return new Response(null, { status: 204 });
      }
      if (mode === "gone410") {
        return Response.json({ message: "gone" }, { status: 410 });
      }
      return Response.json({ value: [{ name: "vpngw", id: url.pathname }] });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

/** Register a chaos mode for one path tag and forget earlier hits of it. */
function arm(tag: string, mode: Mode): void {
  modes.set(tag, mode);
  for (let index = hits.length - 1; index >= 0; index -= 1) {
    const hit = hits[index];
    if (hit && hit.path.includes(tag)) {
      hits.splice(index, 1);
    }
  }
}

function hitsFor(tag: string): Hit[] {
  return hits.filter((hit) => hit.path.includes(tag));
}

const PARAMS = { subscriptionId: "sub", resourceGroupName: "rg1", virtualNetworkGatewayName: "vpngw" };

function client(overrides: ClientOptions = {}): OrchidClient {
  return new OrchidClient({ baseUrl, maxRetries: 2, baseDelayMs: 1, timeoutMs: 2_000, ...overrides });
}

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After and succeeds on the second attempt", async () => {
    arm("retry429", "flaky429");
    const started = Date.now();
    const result = await client().call<{ value: unknown[] }>("VirtualNetworkGateways_List", {
      params: { ...PARAMS, resourceGroupName: "retry429" },
    });
    const elapsed = Date.now() - started;
    expect(Array.isArray(result.value)).toBe(true);
    expect(hitsFor("retry429")).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(900);
  });

  test("surfaces ApiError with status 429 when rate limiting persists", async () => {
    arm("always429", "always429");
    const error = await client({ maxRetries: 1, baseDelayMs: 1 })
      .call("VirtualNetworkGateways_List", { params: { ...PARAMS, resourceGroupName: "always429" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "slow down" });
    }
    expect(hitsFor("always429")).toHaveLength(2);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries 502 twice and then succeeds", async () => {
    arm("retry502", "outage502");
    await expect(
      client().call("LocalNetworkGateways_List", { params: { ...PARAMS, resourceGroupName: "retry502" } })
    ).resolves.toBeDefined();
    expect(hitsFor("retry502")).toHaveLength(3);
  });

  test("retries 503 once and then succeeds", async () => {
    arm("retry503", "outage503");
    await expect(
      client().call("LocalNetworkGateways_List", { params: { ...PARAMS, resourceGroupName: "retry503" } })
    ).resolves.toBeDefined();
    expect(hitsFor("retry503")).toHaveLength(2);
  });

  test("retries 504 once and then succeeds", async () => {
    arm("retry504", "outage504");
    await expect(
      client().call("LocalNetworkGateways_List", { params: { ...PARAMS, resourceGroupName: "retry504" } })
    ).resolves.toBeDefined();
    expect(hitsFor("retry504")).toHaveLength(2);
  });

  test("exhausted 502 retries throw ApiError with status 502", async () => {
    arm("dead502", "outage502");
    const error = await client({ maxRetries: 1 })
      .call("LocalNetworkGateways_List", { params: { ...PARAMS, resourceGroupName: "dead502" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toEqual({ message: "bad gateway" });
    }
    expect(hitsFor("dead502")).toHaveLength(2);
  });

  test("non-retryable 410 fails immediately", async () => {
    arm("gone410", "gone410");
    await expect(
      client().call("LocalNetworkGateways_List", { params: { ...PARAMS, resourceGroupName: "gone410" } })
    ).rejects.toThrow("HTTP 410");
    expect(hitsFor("gone410")).toHaveLength(1);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging server is cut off by the per-attempt timeout", async () => {
    arm("hang-timeout", "hang");
    const started = Date.now();
    const error = await client({ timeoutMs: 25, maxRetries: 0 })
      .call("VirtualNetworkGateways_List", { params: { ...PARAMS, resourceGroupName: "hang-timeout" } })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(Date.now() - started).toBeLessThan(250);
  });

  test("caller abort rejects promptly and stops further retries", async () => {
    arm("hang-abort", "hang");
    const controller = new AbortController();
    const pending = client({ maxRetries: 3, timeoutMs: 1_000 })
      .call("VirtualNetworkGateways_List", {
        params: { ...PARAMS, resourceGroupName: "hang-abort" },
        signal: controller.signal,
      })
      .catch((err: unknown) => err);
    setTimeout(() => controller.abort(), 20);
    const error = await pending;
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("Request aborted");
    }
    expect(hitsFor("hang-abort")).toHaveLength(1);
  });

  test("an already aborted signal never reaches the server", async () => {
    arm("never-sent", "ok");
    const controller = new AbortController();
    controller.abort();
    await expect(
      client().call("VirtualNetworkGateways_List", {
        params: { ...PARAMS, resourceGroupName: "never-sent" },
        signal: controller.signal,
      })
    ).rejects.toThrow("Request aborted");
    expect(hitsFor("never-sent")).toHaveLength(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("truncated JSON on a 200 is rejected as malformed", async () => {
    arm("malformed", "malformed");
    await expect(
      client({ maxRetries: 0 }).call("VirtualNetworkGateways_List", { params: { ...PARAMS, resourceGroupName: "malformed" } })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("an empty 204 resolves to undefined", async () => {
    arm("empty204", "empty204");
    const result = await client().call("VirtualNetworkGateways_Delete", {
      params: { ...PARAMS, virtualNetworkGatewayName: "empty204" },
    });
    expect(result).toBeUndefined();
    expect(hitsFor("empty204")[0]?.method).toBe("DELETE");
  });

  test("an empty 204 becomes a null MCP text block", async () => {
    arm("empty204", "empty204");
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("virtual_network_gateways_delete", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      virtualNetworkGatewayName: "empty204",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });
});

describe("chaos: request shape over the wire", () => {
  test("path, api-version, bearer token and body reach the server", async () => {
    arm("shape", "ok");
    await client({ accessToken: "wire-token" }).call("VirtualNetworkGateways_CreateOrUpdate", {
      params: { ...PARAMS, resourceGroupName: "shape" },
      body: { location: "centralus", properties: { vpnType: "RouteBased" } },
    });
    const [hit] = hitsFor("shape");
    expect(hit?.method).toBe("PUT");
    expect(hit?.authorization).toBe("Bearer wire-token");
    expect(hit?.apiVersion).toBe("2018-06-01");
    expect(JSON.parse(hit?.body ?? "{}")).toEqual({ location: "centralus", properties: { vpnType: "RouteBased" } });
  });

  test("query parameters are merged over api-version", async () => {
    arm("query", "ok");
    await client().call("VirtualNetworkGateways_GetAdvertisedRoutes", {
      params: { ...PARAMS, resourceGroupName: "query" },
      query: { peer: "10.0.0.1" },
    });
    expect(hitsFor("query")[0]?.peer).toBe("10.0.0.1");
    expect(hitsFor("query")[0]?.apiVersion).toBe("2018-06-01");
  });
});
