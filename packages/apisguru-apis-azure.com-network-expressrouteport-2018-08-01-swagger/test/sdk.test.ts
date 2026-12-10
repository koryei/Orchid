import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, collectPages, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUB = "subid";
const RG = "rg1";
const PORT = "portName";
const BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/ExpressRoutePorts/${PORT}`;

describe("SDK endpoint manifest", () => {
  test("declares one unique operation per OpenAPI path and method", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    expect(SDK_ENDPOINTS.filter((e) => e.method === "GET")).toHaveLength(7);
    expect(SDK_ENDPOINTS.filter((e) => e.method === "PUT")).toHaveLength(1);
    expect(SDK_ENDPOINTS.filter((e) => e.method === "PATCH")).toHaveLength(1);
    expect(SDK_ENDPOINTS.filter((e) => e.method === "DELETE")).toHaveLength(1);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(10);
    expect(SDK_ENDPOINTS.every((e) => e.path.startsWith("/subscriptions/{subscriptionId}"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listExpressRoutePorts hits the subscription scope with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: PORT, location: "westus" }] }));
    const client = new OrchidClient({ fetch, bearerToken: "token-1" });
    const result = await client.listExpressRoutePorts(SUB);
    expect(result.value?.[0]?.name).toBe(PORT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/ExpressRoutePorts`);
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listExpressRoutePortsLocations and getExpressRoutePortsLocation use their paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/ExpressRoutePortsLocations")
        ? json({ value: [{ name: "locationName" }] })
        : json({ name: "locationName", properties: { availableBandwidths: [{ offerName: "100 Gbps" }] } })
    );
    const client = createClient({ fetch });
    const list = await client.listExpressRoutePortsLocations(SUB);
    const single = await client.getExpressRoutePortsLocation(SUB, "locationName");
    expect(list.value).toHaveLength(1);
    expect(single.properties?.availableBandwidths?.[0]?.offerName).toBe("100 Gbps");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/ExpressRoutePortsLocations`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/ExpressRoutePortsLocations/locationName`
    );
  });

  test("listExpressRoutePortsByResourceGroup encodes the resource group segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listExpressRoutePortsByResourceGroup(SUB, "rg 1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%201/providers/Microsoft.Network/ExpressRoutePorts`
    );
  });

  test("get, put, patch and delete share the port path with distinct verbs", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ name: PORT, tags: { env: "test" } })
    );
    const client = new OrchidClient({ fetch });
    const port = await client.getExpressRoutePort(SUB, RG, PORT);
    const created = await client.createOrUpdateExpressRoutePort(SUB, RG, PORT, { location: "westus" });
    const patched = await client.updateExpressRoutePortTags(SUB, RG, PORT, { tags: { env: "test" } });
    await client.deleteExpressRoutePort(SUB, RG, PORT);
    expect(port.name).toBe(PORT);
    expect(created.tags).toEqual({ env: "test" });
    expect(patched.tags).toEqual({ env: "test" });
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    expect(calls.every((call) => new URL(call.url).pathname === BASE)).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ location: "westus" });
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[3]?.headers.get("Content-Type")).toBeNull();
  });

  test("listExpressRouteLinks and getExpressRouteLink reach the child resources", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/links")
        ? json({ value: [{ name: "link1" }] })
        : json({ name: "link1", properties: { adminState: "Enabled" } })
    );
    const client = new OrchidClient({ fetch });
    const links = await client.listExpressRouteLinks(SUB, RG, PORT);
    const link = await client.getExpressRouteLink(SUB, RG, PORT, "link1");
    expect(links.value?.[0]?.name).toBe("link1");
    expect(link.properties?.adminState).toBe("Enabled");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/links`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${BASE}/links/link1`);
  });

  test("retries 429 honouring Retry-After and retries 503 until exhausted", async () => {
    const first = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch: first.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listExpressRoutePorts(SUB)).resolves.toEqual({ value: [] });
    expect(first.calls).toHaveLength(2);

    const second = mockFetch(() => json({ message: "down" }, 503));
    const failing = new OrchidClient({ fetch: second.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listExpressRouteLinks(SUB, RG, PORT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(second.calls).toHaveLength(2);
  });

  test("does not retry 4xx, rejects malformed JSON, and surfaces 204 as undefined", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.getExpressRoutePort(SUB, RG, PORT)).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const strict = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(strict.getExpressRouteLink(SUB, RG, PORT, "link1")).rejects.toThrow("Malformed JSON response");

    const empty = mockFetch(() => new Response(null, { status: 204 }));
    const deleting = new OrchidClient({ fetch: empty.fetch });
    await expect(deleting.deleteExpressRoutePort(SUB, RG, PORT)).resolves.toBeUndefined();
  });

  test("aborts via caller signal and blocks cross-origin, traversal and CRLF injection", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listExpressRoutePorts(SUB, { signal: controller.signal })).rejects.toThrow("aborted");

    const local = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => local.buildUrl("/subscriptions")).toThrow("Unsupported protocol");

    const ssrf = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => ssrf.buildUrl("//evil.test/subscriptions")).toThrow("SSRF blocked");
    expect(() => ssrf.buildUrl("/subscriptions/../secrets")).toThrow("SSRF blocked");
    await expect(ssrf.getByUrl("https://evil.test/steal")).rejects.toThrow("SSRF blocked");
    await expect(ssrf.listExpressRouteLinks(SUB, RG, "bad\r\nX-Injected: 1")).rejects.toThrow("CRLF");
    await expect(ssrf.listExpressRouteLinks(SUB, RG, "..")).rejects.toThrow("Invalid path parameter");
    await expect(ssrf.listExpressRouteLinks(SUB, RG, "a/b")).rejects.toThrow("Invalid path parameter");
    await expect(ssrf.listExpressRouteLinks("", RG, PORT)).rejects.toThrow("Missing required path parameter");
  });

  test("collectPages aggregates every page and stops on a repeated nextLink", async () => {
    const pages: Record<string, { value: number[]; nextLink?: string }> = {
      "": { value: [1, 2], nextLink: "https://management.azure.com/page2" },
      "https://management.azure.com/page2": { value: [3], nextLink: "https://management.azure.com/page2" },
    };
    const seen: string[] = [];
    const items = await collectPages<number>(async (nextLink) => {
      seen.push(nextLink ?? "");
      return pages[nextLink ?? ""];
    });
    expect(items).toEqual([1, 2, 3]);
    expect(seen).toEqual(["", "https://management.azure.com/page2"]);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("port tools execute the SDK call and validate required path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PORT, location: "westus" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const getTool = tools.find((entry) => entry.name === "express_route_ports_get");
    if (!getTool) {
      throw new Error("express_route_ports_get tool missing");
    }
    const ok = await getTool.handler({ subscriptionId: SUB, resourceGroupName: RG, expressRoutePortName: PORT });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}")).toEqual({ name: PORT, location: "westus" });
    const invalid = await getTool.handler({ subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("write tools forward bodies and report HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PUT" ? json({ name: PORT, tags: { env: "prod" } }) : json({ message: "denied" }, 403)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("express_route_ports_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRoutePortName: PORT,
      body: { location: "westus", tags: { env: "prod" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", tags: { env: "prod" } });

    const failure = await server.callTool("express_route_ports_update_tags", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRoutePortName: PORT,
      body: { tags: { env: "prod" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const rejected = await server.callTool("express_route_ports_update_tags", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRoutePortName: PORT,
      body: {},
    });
    expect(rejected.isError).toBe(true);
  });

  test("delete tool reports the long-running delete result", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("express_route_ports_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRoutePortName: PORT,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"deleted":true}');
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
