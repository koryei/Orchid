import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AzureDnsClient,
  RECORD_TYPES,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUB = "sub-1";
const RG = "rg-1";
const ZONE = "example.com";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/recordsets`
    );
    expect(keys).toContain(
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/{recordType}/{relativeRecordSetName}`
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("exposes the OpenAPI record type enum in order", () => {
    expect([...RECORD_TYPES]).toEqual(["A", "AAAA", "CNAME", "MX", "NS", "PTR", "SOA", "SRV", "TXT"]);
  });
});

describe("AzureDnsClient", () => {
  test("listZonesInSubscription builds the ARM path with paging query params", async () => {
    const payload = { value: [{ name: ZONE, location: "global" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new AzureDnsClient({ fetch, accessToken: "token-1" });
    const result = await client.listZonesInSubscription({
      subscriptionId: SUB,
      top: "5",
      filter: "a eq b",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/dnszones`);
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("a eq b");
    expect(url.searchParams.get("api-version")).toBe("2015-05-04-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getZone encodes path segments and honours a per-call api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ZONE }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.getZone({
      subscriptionId: SUB,
      resourceGroupName: "rg 1",
      zoneName: ZONE,
      apiVersion: "v2",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%201/providers/Microsoft.Network/dnszones/${ZONE}`
    );
    expect(url.searchParams.get("api-version")).toBe("v2");
  });

  test("createOrUpdateZone sends the JSON body and conditional headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ZONE }, 200));
    const client = new AzureDnsClient({ fetch });
    await client.createOrUpdateZone({
      subscriptionId: SUB,
      resourceGroupName: RG,
      zoneName: ZONE,
      ifMatch: "etag-1",
      ifNoneMatch: "*",
      body: { location: "global", tags: { env: "test" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("If-None-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "global", tags: { env: "test" } });
  });

  test("deleteZone resolves without a body on an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new AzureDnsClient({ fetch });
    await expect(
      client.deleteZone({ subscriptionId: SUB, resourceGroupName: RG, zoneName: ZONE, ifMatch: "e" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("e");
  });

  test("listRecordSets and listRecordSetsByType hit the correct paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new AzureDnsClient({ fetch });
    await client.listRecordSets({ subscriptionId: SUB, resourceGroupName: RG, zoneName: ZONE });
    await client.listRecordSetsByType({
      subscriptionId: SUB,
      resourceGroupName: RG,
      zoneName: ZONE,
      recordType: "MX",
    });
    const first = new URL(calls[0]?.url ?? "");
    const second = new URL(calls[1]?.url ?? "");
    expect(first.pathname.endsWith("/recordsets")).toBe(true);
    expect(second.pathname.endsWith(`/${ZONE}/MX`)).toBe(true);
  });

  test("getRecordSet keeps the relative record set name unencoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "www" }));
    const client = new AzureDnsClient({ fetch });
    await client.getRecordSet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      zoneName: ZONE,
      recordType: "A",
      relativeRecordSetName: "www.sub",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith(`/${ZONE}/A/www.sub`)).toBe(true);
  });

  test("createOrUpdateRecordSet and deleteRecordSet target the record set path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "www" }));
    const client = new AzureDnsClient({ fetch });
    await client.createOrUpdateRecordSet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      zoneName: ZONE,
      recordType: "TXT",
      relativeRecordSetName: "www",
      body: { location: "global", properties: { TTL: 300 } },
    });
    await client.deleteRecordSet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      zoneName: ZONE,
      recordType: "TXT",
      relativeRecordSetName: "www",
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.url).toBe(calls[0]?.url);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new AzureDnsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listZonesInResourceGroup({ subscriptionId: SUB, resourceGroupName: RG })
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new AzureDnsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listZonesInResourceGroup({ subscriptionId: SUB, resourceGroupName: RG })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new AzureDnsClient({ fetch, maxRetries: 3 });
    await expect(client.listZonesInSubscription({ subscriptionId: SUB })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AzureDnsClient({ fetch, maxRetries: 0 });
    await expect(client.listZonesInSubscription({ subscriptionId: SUB })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AzureDnsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listZonesInSubscription({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP protocols and CRLF header injection", async () => {
    const client = new AzureDnsClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}, 200));
    const injecting = new AzureDnsClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(injecting.listZonesInSubscription({ subscriptionId: SUB })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("throws when a path parameter is missing", async () => {
    const client = new AzureDnsClient({ fetch: mockFetch(() => json({})).fetch, maxRetries: 0 });
    await expect(
      client.getZone({ subscriptionId: "", resourceGroupName: RG, zoneName: ZONE })
    ).rejects.toThrow("Missing path parameter: subscriptionId");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("zones_list_zones_in_resource_group handler executes the SDK call", async () => {
    const payload = { value: [{ name: ZONE }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new AzureDnsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "zones_list_zones_in_resource_group");
    if (!tool) {
      throw new Error("zones_list_zones_in_resource_group tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toContain(`/resourceGroups/${RG}/`);
  });

  test("record_sets_list rejects an invalid record type before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new AzureDnsClient({ fetch }));
    const invalid = await server.callTool("record_sets_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      zoneName: ZONE,
      recordType: "INVALID",
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const valid = await server.callTool("record_sets_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      zoneName: ZONE,
      recordType: "SRV",
    });
    expect(valid.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("zones_get reports HTTP failures as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new AzureDnsClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("zones_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      zoneName: ZONE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("record_sets_create_or_update sends the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "www" }));
    const server = createMcpServer(new AzureDnsClient({ fetch }));
    const result = await server.callTool("record_sets_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      zoneName: ZONE,
      recordType: "A",
      relativeRecordSetName: "www",
      ifNoneMatch: "*",
      body: { location: "global", properties: { TTL: 60, ARecords: [{ ipv4Address: "1.2.3.4" }] } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-None-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.TTL).toBe(60);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new AzureDnsClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-dns-2015-05-04-preview-swagger");
  });
});
