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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg1";
const PREFIX = "test-ipprefix";
const BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/publicIPPrefixes`;

describe("SDK endpoint manifest", () => {
  test("covers all 6 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}"
    );
  });
});

describe("OrchidClient", () => {
  test("listAllPublicIpPrefixes sends api-version and decodes the payload", async () => {
    const payload = { value: [{ name: PREFIX, properties: { prefixLength: 30 } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.listAllPublicIpPrefixes()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/publicIPPrefixes`);
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listPublicIpPrefixes uses the resource group scope", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    await client.listPublicIpPrefixes();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(BASE);
  });

  test("getPublicIpPrefix forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PREFIX }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    const prefix = await client.getPublicIpPrefix(PREFIX, { expand: "publicIPAddresses" });
    expect(prefix.name).toBe(PREFIX);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE}/${PREFIX}`);
    expect(url.searchParams.get("$expand")).toBe("publicIPAddresses");
  });

  test("createOrUpdatePublicIpPrefix PUTs the JSON body", async () => {
    const body = {
      location: "westus",
      properties: { prefixLength: 30, publicIPAddressVersion: "IPv4" as const },
      sku: { name: "Standard" as const },
    };
    const { fetch, calls } = mockFetch(() => json({ name: PREFIX, ...body }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    const result = await client.createOrUpdatePublicIpPrefix(PREFIX, body);
    expect(result.name).toBe(PREFIX);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/${PREFIX}`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updatePublicIpPrefixTags PATCHes tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PREFIX, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    const updated = await client.updatePublicIpPrefixTags(PREFIX, { tags: { tag1: "value1" } });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deletePublicIpPrefix accepts 200, 202 and 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? new Response(null, { status: 200 })
        : call === 2
          ? new Response(null, { status: 202 })
          : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    await expect(client.deletePublicIpPrefix(PREFIX)).resolves.toBeUndefined();
    await expect(client.deletePublicIpPrefix(PREFIX)).resolves.toBeUndefined();
    await expect(client.deletePublicIpPrefix(PREFIX)).resolves.toBeUndefined();
    expect(calls).toHaveLength(3);
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${BASE}/${PREFIX}`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllPublicIpPrefixes(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getPublicIpPrefix(PREFIX, { subscriptionId: SUB, resourceGroupName: RG })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.listAllPublicIpPrefixes(SUB)).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.listAllPublicIpPrefixes(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, missing scope ids and unsafe path segments", async () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(
        "/subscriptions/sub/providers/Microsoft.Network/publicIPPrefixes"
      )
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listPublicIpPrefixes()).toThrow("subscriptionId");
    expect(() => client.listPublicIpPrefixes({ subscriptionId: SUB })).toThrow("resourceGroupName");
    await expect(client.getPublicIpPrefix("../etc", { subscriptionId: SUB, resourceGroupName: RG })).rejects.toThrow(
      "Unsafe path parameter"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PREFIX, properties: { prefixLength: 30 } }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG }));
    const tool = tools.find((entry) => entry.name === "public_ip_prefixes_get");
    if (!tool) {
      throw new Error("public_ip_prefixes_get tool missing");
    }
    const result = await tool.handler({ publicIpPrefixName: PREFIX });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: PREFIX, properties: { prefixLength: 30 } }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/${PREFIX}`);
  });

  test("create_or_update tool validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG }));
    const invalid = await server.callTool("public_ip_prefixes_create_or_update", { publicIpPrefixName: PREFIX });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("public_ip_prefixes_create_or_update", {
      publicIpPrefixName: PREFIX,
      body: { location: "westus" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("delete tool returns ok and unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG }));
    const deleted = await server.callTool("public_ip_prefixes_delete", { publicIpPrefixName: PREFIX });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("ok");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
