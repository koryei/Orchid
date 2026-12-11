import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  type FetchLike,
  type RouteFilter,
  type RouteFilterListResult,
} from "../src/client";
import { createMcpServer } from "../src/mcp";
import { isSafeJson } from "../src/guard";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const SUBSCRIPTION_ID = "subid";
const RESOURCE_GROUP = "rg1";
const FILTER_NAME = "filterName";
const SECRET = "supersecrettokenvalue123";

const FILTER: RouteFilter = {
  id: `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeFilters/${FILTER_NAME}`,
  location: "West US",
  name: FILTER_NAME,
};

const FILTER_LIST: RouteFilterListResult = { value: [FILTER] };

function scopedClient(fetch: FetchLike, token?: string): OrchidClient {
  return new OrchidClient({
    fetch,
    subscriptionId: SUBSCRIPTION_ID,
    accessToken: token,
    baseDelayMs: 1,
    maxDelayMs: 1,
    maxRetries: 0,
    pollIntervalMs: 1,
  });
}

describe("redteam: SSRF and origin override", () => {
  test("rejects protocol-relative and non-http targets", () => {
    const client = createClient();
    expect(() => client.buildUrl("//attacker.example/steal")).toThrow("SSRF blocked");
    expect(() => createClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/routeFilters")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      createClient({ baseUrl: "http://169.254.169.254" }).buildUrl("/routeFilters")
    ).not.toThrow();
  });

  test("blocks polling an off-origin long-running operation URL", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response(null, {
          status: 202,
          headers: { Location: "http://169.254.169.254/latest/meta-data" },
        })
    );
    const client = scopedClient(fetch);
    await expect(
      client.deleteRouteFilter({
        resourceGroupName: RESOURCE_GROUP,
        routeFilterName: FILTER_NAME,
        waitForCompletion: true,
      })
    ).rejects.toThrow("SSRF blocked");
  });
});

describe("redteam: path traversal", () => {
  test("rejects encoded dot-dot and encoded slashes in path parameters", () => {
    const client = createClient();
    const path = "/subscriptions/{subscriptionId}/routeFilters/{routeFilterName}";
    for (const hostile of ["%2e%2e%2fadmin", "..%5cadmin", "%2e%2e/admin", "a%00b"]) {
      expect(() =>
        client.buildUrl(path, { subscriptionId: "s", routeFilterName: hostile })
      ).toThrow("Invalid path parameter");
    }
    expect(() => client.buildUrl(path, { subscriptionId: "s", routeFilterName: ".." })).toThrow(
      "Invalid path parameter"
    );
  });

  test("keeps legitimate names encoded instead of normalised away", () => {
    const client = createClient();
    const url = client.buildUrl("/routeFilters/{routeFilterName}", {
      routeFilterName: "filter/one",
    });
    expect(url.pathname).toBe("/routeFilters/filter%2Fone");
    expect(url.pathname.includes("..")).toBe(false);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor keys in request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER, 201));
    const client = scopedClient(fetch);
    const polluted = JSON.parse('{"location":"West US","__proto__":{"polluted":true}}') as unknown;
    await expect(
      client.createOrUpdateRouteFilter({
        resourceGroupName: RESOURCE_GROUP,
        routeFilterName: FILTER_NAME,
        body: polluted as RouteFilter,
      })
    ).rejects.toThrow("Prototype pollution key rejected");
    expect(calls).toHaveLength(0);
    const nested = JSON.parse('{"location":"West US","tags":{"constructor":{"x":1}}}') as unknown;
    await expect(
      client.createOrUpdateRouteFilter({
        resourceGroupName: RESOURCE_GROUP,
        routeFilterName: FILTER_NAME,
        body: nested as RouteFilter,
      })
    ).rejects.toThrow("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("rejects prototype keys in query parameters and header maps", () => {
    const client = createClient();
    const query = JSON.parse('{"__proto__":"polluted"}') as Record<string, string>;
    expect(() => client.buildUrl("/routeFilters", {}, query)).toThrow(
      "Prototype pollution key rejected"
    );
    const headers = JSON.parse('{"__proto__":"polluted"}') as Record<string, string>;
    const guarded = createClient({ headers });
    expect(Object.keys(guarded).length).toBeGreaterThan(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });
});

describe("redteam: header and auth injection", () => {
  test("rejects CRLF in custom headers and in the access token", async () => {
    const { fetch, calls } = mockFetch(() => json(FILTER_LIST));
    const headerClient = new OrchidClient({
      fetch,
      subscriptionId: SUBSCRIPTION_ID,
      headers: { "x-test": "a\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(headerClient.listRouteFilters()).rejects.toThrow("Invalid CRLF sequence");
    const tokenClient = new OrchidClient({
      fetch,
      subscriptionId: SUBSCRIPTION_ID,
      accessToken: "abc\r\nX-Evil: 1",
      maxRetries: 0,
    });
    await expect(tokenClient.listRouteFilters()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("never leaks the token in error messages", async () => {
    const { fetch } = mockFetch(() =>
      json({ code: "Unauthorized", message: `bad credential ${SECRET} rejected` }, 401)
    );
    const client = scopedClient(fetch, SECRET);
    const error = await client.listRouteFilters().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message.includes(SECRET)).toBe(false);
      expect(error.message).toContain("[redacted]");
    }
  });

  test("coalesces concurrent token refreshes into a single provider call", async () => {
    const { fetch } = mockFetch(() => json(FILTER_LIST));
    let calls = 0;
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUBSCRIPTION_ID,
      maxRetries: 0,
      accessToken: async () => {
        calls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return SECRET;
      },
    });
    await Promise.all([client.listRouteFilters(), client.listRouteFilters()]);
    expect(calls).toBe(1);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("rejects deeply nested, cyclic and oversized payloads", async () => {
    const { fetch } = mockFetch(() => json(FILTER_LIST));
    const server = createMcpServer(scopedClient(fetch));
    const deep = JSON.parse(`${'{"a":'.repeat(40)}1${"}".repeat(40)}`) as unknown;
    expect(isSafeJson(deep)).toBe(false);
    const cyclic: Record<string, unknown> = {};
    cyclic["self"] = cyclic;
    expect(isSafeJson(cyclic)).toBe(false);
    const cyclicResult = await server.callTool("route_filters_list", cyclic);
    expect(cyclicResult.isError).toBe(true);
    expect(cyclicResult.content[0]?.text).toContain("unsafe nested payload");
    const huge = await server.callTool("route_filters_create_or_update", {
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER_NAME,
      body: { location: "x".repeat(100_000) },
    });
    expect(huge.isError).toBe(true);
    expect(huge.content[0]?.text.startsWith("Invalid input")).toBe(true);
    expect(isSafeJson({ value: new Array(4000).fill("a") })).toBe(false);
  });

  test("MCP schemas reject traversal names and polluted bodies", async () => {
    const { fetch } = mockFetch(() => json(FILTER, 201));
    const server = createMcpServer(scopedClient(fetch));
    const traversal = await server.callTool("route_filters_get", {
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: "../../etc/passwd",
    });
    expect(traversal.isError).toBe(true);
    const polluted = await server.callTool("route_filters_create_or_update", {
      resourceGroupName: RESOURCE_GROUP,
      routeFilterName: FILTER_NAME,
      body: JSON.parse('{"location":"West US","__proto__":{"polluted":true}}'),
    });
    expect(polluted.isError).toBe(true);
    expect(polluted.content[0]?.text).toContain("Invalid input");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });
});
