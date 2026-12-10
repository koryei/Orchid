import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DnsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RecordSet,
  type Zone,
  type ZoneDeleteResult,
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const GROUP = "rg1";
const ZONE = "example.com";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/recordsets",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("DnsClient", () => {
  test("listZones targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: ZONE, location: "global" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new DnsClient({ fetch, token: "secret-token" });
    const result = await client.listZones(SUBSCRIPTION, { top: 5 });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/dnszones`);
    expect(url.searchParams.get("api-version")).toBe("2016-04-01");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listZonesByResourceGroup and listRecordSets forward their query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listZonesByResourceGroup(SUBSCRIPTION, GROUP, { top: 3 });
    const zonesUrl = new URL(calls[0]?.url ?? "");
    expect(zonesUrl.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Network/dnsZones`
    );
    expect(zonesUrl.searchParams.get("$top")).toBe("3");

    await client.listRecordSets(SUBSCRIPTION, GROUP, ZONE, { top: 10, recordSetNameSuffix: "www" });
    const rsUrl = new URL(calls[1]?.url ?? "");
    expect(rsUrl.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Network/dnsZones/${ZONE}/recordsets`
    );
    expect(rsUrl.searchParams.get("$top")).toBe("10");
    expect(rsUrl.searchParams.get("$recordsetnamesuffix")).toBe("www");
    expect(rsUrl.searchParams.get("api-version")).toBe("2016-04-01");
  });

  test("listRecordSetsByType puts the record type in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "www" }] }));
    const client = new DnsClient({ fetch });
    const result = await client.listRecordSetsByType(SUBSCRIPTION, GROUP, ZONE, "A");
    expect(result.value?.[0]?.name).toBe("www");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Network/dnsZones/${ZONE}/A`
    );
  });

  test("createOrUpdateZone sends If-Match / If-None-Match headers and a JSON body", async () => {
    const zone: Zone = { location: "global", properties: { nameServers: ["ns1"] } };
    const { fetch, calls } = mockFetch(() => json(zone));
    const client = new DnsClient({ fetch });
    const created = await client.createOrUpdateZone(SUBSCRIPTION, GROUP, ZONE, zone, {
      ifMatch: "etag-1",
      ifNoneMatch: "*",
    });
    expect(created).toEqual(zone);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("If-None-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(zone);
  });

  test("getZone, updateRecordSet and deleteRecordSet use GET, PATCH and DELETE", async () => {
    const record: RecordSet = { name: "www", properties: { TTL: 3600 } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: ZONE, location: "global" }) : call === 2 ? json(record) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await client.getZone(SUBSCRIPTION, GROUP, ZONE);
    await client.updateRecordSet(SUBSCRIPTION, GROUP, ZONE, "A", "www", record, { ifMatch: "e1" });
    await expect(client.deleteRecordSet(SUBSCRIPTION, GROUP, ZONE, "A", "www")).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH", "DELETE"]);
    expect(calls[1]?.headers.get("If-Match")).toBe("e1");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(record);
  });

  test("deleteZone resolves with the delete result payload", async () => {
    const payload: ZoneDeleteResult = { status: "Succeeded", statusCode: "OK", requestId: "req-1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new DnsClient({ fetch });
    const result = await client.deleteZone(SUBSCRIPTION, GROUP, ZONE, { ifMatch: "etag-9" });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-9");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const zones: Zone[] = [{ name: ZONE, location: "global" }];
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: zones })
    );
    const client = new DnsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listZones(SUBSCRIPTION)).resolves.toEqual({ value: zones });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new DnsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listZones(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and non-http base URLs", async () => {
    const traversal = new DnsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getRecordSet(SUBSCRIPTION, GROUP, ZONE, "A", "../secrets")
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new DnsClient({ fetch: mockFetch(() => new Response("{not-json")).fetch, maxRetries: 0 });
    await expect(malformed.listZones(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new DnsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("zones_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: ZONE }] }));
    const tools = createMcpTools(new DnsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "zones_list");
    if (!tool) {
      throw new Error("zones_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"value":[{"name":"${ZONE}"}]}`);
  });

  test("recordsets_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new DnsClient({ fetch }));
    const invalid = await server.callTool("recordsets_get", { subscriptionId: "", resourceGroupName: GROUP });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("recordsets_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      zoneName: ZONE,
      recordType: "A",
      relativeRecordSetName: "www",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("recordsets_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "www", properties: { TTL: 60 } }));
    const server = createMcpServer(new DnsClient({ fetch }));
    const result = await server.callTool("recordsets_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      zoneName: ZONE,
      recordType: "A",
      relativeRecordSetName: "www",
      body: { properties: { TTL: 60, ARecords: [{ ipv4Address: "10.0.0.1" }] } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { TTL: 60, ARecords: [{ ipv4Address: "10.0.0.1" }] },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
