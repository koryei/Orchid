import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
const PORT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}";
const PORT_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/ExpressRoutePorts/${PORT}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts",
      `DELETE ${PORT_TEMPLATE}`,
      `GET ${PORT_TEMPLATE}`,
      `PATCH ${PORT_TEMPLATE}`,
      `PUT ${PORT_TEMPLATE}`,
      `GET ${PORT_TEMPLATE}/links`,
      `GET ${PORT_TEMPLATE}/links/{linkName}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listExpressRoutePorts hits the subscription path with api-version and bearer auth", async () => {
    const payload = { value: [{ name: PORT, location: "westus" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listExpressRoutePorts(SUB);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/ExpressRoutePorts");
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("locations list and get encode path params on a custom origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.listExpressRoutePortsLocations(SUB);
    await client.getExpressRoutePortsLocation(SUB, "west us/1");
    const first = new URL(calls[0]?.url ?? "");
    const second = new URL(calls[1]?.url ?? "");
    expect(first.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/ExpressRoutePortsLocations");
    expect(second.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/ExpressRoutePortsLocations/west%20us%2F1"
    );
    expect(second.origin).toBe("https://example.test");
  });

  test("listExpressRoutePortsByResourceGroup uses the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: PORT }] }));
    const client = new OrchidClient({ fetch });
    await client.listExpressRoutePortsByResourceGroup(SUB, RG);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/ExpressRoutePorts"
    );
  });

  test("get, updateTags and createOrUpdate target the port resource", async () => {
    const port = { name: PORT, location: "westus", properties: { bandwidthInGbps: 100 } };
    const { fetch, calls } = mockFetch(() => json(port));
    const client = new OrchidClient({ fetch });
    await client.getExpressRoutePort(SUB, RG, PORT);
    await client.updateExpressRoutePortTags(SUB, RG, PORT, { tags: { env: "prod" } });
    await client.createOrUpdateExpressRoutePort(SUB, RG, PORT, { location: "westus" });
    expect(calls.map((c) => c.method)).toEqual(["GET", "PATCH", "PUT"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(PORT_PATH);
    }
    expect(calls[1]?.body).toBe(JSON.stringify({ tags: { env: "prod" } }));
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[2]?.body).toBe(JSON.stringify({ location: "westus" }));
    expect(calls[0]?.body).toBeUndefined();
  });

  test("deleteExpressRoutePort returns void on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteExpressRoutePort(SUB, RG, PORT)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(PORT_PATH);
  });

  test("listExpressRouteLinks and getExpressRouteLink target the links paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "link1" }] }));
    const client = new OrchidClient({ fetch });
    await client.listExpressRouteLinks(SUB, RG, PORT);
    await client.getExpressRouteLink(SUB, RG, PORT, "link1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${PORT_PATH}/links`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${PORT_PATH}/links/link1`);
  });

  test("rejects missing path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getExpressRoutePort(SUB, RG, "")).rejects.toThrow("Missing path parameter");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listExpressRoutePorts(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listExpressRoutePorts(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getExpressRoutePort(SUB, RG, PORT)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listExpressRoutePorts(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listExpressRoutePorts(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and protocol-relative paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com" }).buildUrl("//evil.test/x")).toThrow(
      "URL origin mismatch"
    );
    const url = new OrchidClient({ baseUrl: "https://management.azure.com" }).buildUrl("/subscriptions/subid");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "bad\r\nInjected: 1" } });
    await expect(client.listExpressRoutePorts(SUB)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("express_route_ports_get handler executes the SDK call", async () => {
    const port = { name: PORT, location: "westus" };
    const { fetch, calls } = mockFetch(() => json(port));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_ports_get");
    if (!tool) {
      throw new Error("express_route_ports_get tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, expressRoutePortName: PORT });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual(port);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(PORT_PATH);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_ports_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_ports_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRoutePortName: PORT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("update_tags and create_or_update handlers forward request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PORT }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const patched = await server.callTool("express_route_ports_update_tags", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRoutePortName: PORT,
      parameters: { tags: { env: "prod" } },
    });
    expect(patched.isError).toBeUndefined();
    const created = await server.callTool("express_route_ports_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRoutePortName: PORT,
      parameters: { location: "westus", properties: { bandwidthInGbps: 100, encapsulation: "QinQ" } },
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ tags: { env: "prod" } }));
    expect(calls[1]?.method).toBe("PUT");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { bandwidthInGbps: 100, encapsulation: "QinQ" },
    });
  });

  test("delete handler returns a null text result and links handlers work", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("/links/link1") ? json({ name: "link1" }) : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("express_route_ports_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRoutePortName: PORT,
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    const link = await server.callTool("express_route_links_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRoutePortName: PORT,
      linkName: "link1",
    });
    expect(JSON.parse(link.content[0]?.text ?? "null")).toEqual({ name: "link1" });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
