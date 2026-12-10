import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RecordSet,
  type RecordSetListResult,
  type Zone,
  type ZoneListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const ZONE: Zone = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/dnsZones/zone1",
  location: "global",
  name: "zone1",
  properties: {
    maxNumberOfRecordSets: 5000,
    nameServers: ["ns1-01.azure-dns.com"],
    numberOfRecordSets: 2,
    zoneType: "Public",
  },
  tags: { key1: "value1" },
  type: "Microsoft.Network/dnsZones",
};

const ZONE_LIST: ZoneListResult = { nextLink: "https://servicehost/next", value: [ZONE] };

const RECORD_SET: RecordSet = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/dnsZones/zone1/A/record1",
  name: "record1",
  properties: { ARecords: [{ ipv4Address: "127.0.0.1" }], TTL: 3600, fqdn: "record1.zone1" },
  type: "Microsoft.Network/dnsZones/A",
};

const RECORD_SET_LIST: RecordSetListResult = { nextLink: "https://servicehost/next", value: [RECORD_SET] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/all",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/recordsets",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("zonesList hits the subscription zones path with api-version and paging", async () => {
    const { fetch, calls } = mockFetch(() => json(ZONE_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.zonesList({ subscriptionId: "subid", top: 10 });
    expect(result).toEqual(ZONE_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/dnszones");
    expect(url.searchParams.get("api-version")).toBe("2018-03-01-preview");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("zonesListByResourceGroup encodes path params and the record set suffix", async () => {
    const { fetch, calls } = mockFetch(() => json(ZONE_LIST));
    const client = createClient({ fetch });
    const result = await client.zonesListByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      recordSetNameSuffix: "zone1",
    });
    expect(result).toEqual(ZONE_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/dnsZones"
    );
    expect(url.searchParams.get("$recordsetnamesuffix")).toBe("zone1");
  });

  test("zonesGet sends the bearer token and returns the zone", async () => {
    const { fetch, calls } = mockFetch(() => json(ZONE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.zonesGet({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      zoneName: "zone1",
    });
    expect(result).toEqual(ZONE);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/dnsZones/zone1"
    );
  });

  test("zonesCreateOrUpdate issues PUT with the JSON body and If-None-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(ZONE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.zonesCreateOrUpdate(
      {
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        zoneName: "zone1",
        ifNoneMatch: "*",
      },
      ZONE
    );
    expect(result).toEqual(ZONE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-None-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ZONE);
  });

  test("zonesUpdate issues PATCH with the update body and If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...ZONE, tags: { key2: "value2" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.zonesUpdate(
      { subscriptionId: "subid", resourceGroupName: "rg1", zoneName: "zone1", ifMatch: "etag-1" },
      { tags: { key2: "value2" } }
    );
    expect(result.tags).toEqual({ key2: "value2" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { key2: "value2" } });
  });

  test("zonesDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.zonesDelete({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      zoneName: "zone1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("recordSetsListAllByDnsZone and recordSetsListByDnsZone hit distinct paths", async () => {
    const { fetch, calls } = mockFetch(() => json(RECORD_SET_LIST));
    const client = new OrchidClient({ fetch });
    await client.recordSetsListAllByDnsZone({ subscriptionId: "s", resourceGroupName: "rg", zoneName: "z" });
    await client.recordSetsListByDnsZone({ subscriptionId: "s", resourceGroupName: "rg", zoneName: "z" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/s/resourceGroups/rg/providers/Microsoft.Network/dnsZones/z/all"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/s/resourceGroups/rg/providers/Microsoft.Network/dnsZones/z/recordsets"
    );
  });

  test("recordSetsListByType includes the record type segment", async () => {
    const { fetch, calls } = mockFetch(() => json(RECORD_SET_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.recordSetsListByType({
      subscriptionId: "s",
      resourceGroupName: "rg",
      zoneName: "z",
      recordType: "AAAA",
    });
    expect(result).toEqual(RECORD_SET_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/s/resourceGroups/rg/providers/Microsoft.Network/dnsZones/z/AAAA"
    );
  });

  test("recordSetsGet keeps the dotted relative record name readable", async () => {
    const { fetch, calls } = mockFetch(() => json(RECORD_SET));
    const client = new OrchidClient({ fetch });
    await client.recordSetsGet({
      subscriptionId: "s",
      resourceGroupName: "rg",
      zoneName: "z",
      recordType: "A",
      relativeRecordSetName: "www.contoso",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/s/resourceGroups/rg/providers/Microsoft.Network/dnsZones/z/A/www.contoso"
    );
  });

  test("recordSetsCreateOrUpdate, recordSetsUpdate and recordSetsDelete use PUT, PATCH, DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response(null, { status: 200 }) : json(RECORD_SET)
    );
    const client = new OrchidClient({ fetch });
    const scope = {
      subscriptionId: "s",
      resourceGroupName: "rg",
      zoneName: "z",
      recordType: "A" as const,
      relativeRecordSetName: "record1",
    };
    await client.recordSetsCreateOrUpdate(scope, RECORD_SET);
    await client.recordSetsUpdate(scope, { properties: { TTL: 60 } });
    await client.recordSetsDelete(scope);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ZONE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.zonesGet({ subscriptionId: "s", resourceGroupName: "rg", zoneName: "z" })
    ).resolves.toEqual(ZONE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.zonesList({ subscriptionId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.zonesGet({ subscriptionId: "s", resourceGroupName: "rg", zoneName: "z" })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.zonesList({ subscriptionId: "s" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, traversal names and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/s/providers/Microsoft.Network/dnszones")).toThrow(
      "Unsupported protocol"
    );
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.zonesGet({ subscriptionId: "", resourceGroupName: "rg", zoneName: "z" })).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      httpsClient.recordSetsGet({
        subscriptionId: "s",
        resourceGroupName: "rg",
        zoneName: "z",
        recordType: "A",
        relativeRecordSetName: "../secrets",
      })
    ).toThrow("Path traversal sequence rejected");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(ZONE));
    const client = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1" });
    await expect(
      client.zonesGet({ subscriptionId: "s", resourceGroupName: "rg", zoneName: "z" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.zonesList({ subscriptionId: "s" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(13);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("zones_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(ZONE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "zones_list");
    if (!tool) {
      throw new Error("zones_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ZONE_LIST));
  });

  test("zones_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "AuthorizationFailed" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("zones_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("zones_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      zoneName: "z",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("record_sets_create_or_update passes the body through to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(RECORD_SET, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("record_sets_create_or_update", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      zoneName: "z",
      recordType: "A",
      relativeRecordSetName: "record1",
      body: RECORD_SET,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(RECORD_SET));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(RECORD_SET);
  });

  test("record_sets_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "record_sets_delete");
    if (!tool) {
      throw new Error("record_sets_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "s",
      resourceGroupName: "rg",
      zoneName: "z",
      recordType: "TXT",
      relativeRecordSetName: "record1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listTools reports every tool and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ZONE)).fetch }));
    expect(server.listTools()).toHaveLength(13);
    expect(server.name).toBe("apisguru-apis-azure.com-dns-2018-03-01-preview-swagger");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
