import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DnsClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  RecordSetsCreateOrUpdateInput,
  RecordSetsListByTypeInput,
  ZonesCreateOrUpdateInput,
  ZonesListInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Record<string, string>;
}

const ZONE = {
  etag: "00000000-0000-0000-0000-000000000000",
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/dnsZones/zone1",
  location: "global",
  name: "zone1",
  properties: {
    maxNumberOfRecordSets: 5000,
    nameServers: ["ns1-01.azure-dns.com"],
    numberOfRecordSets: 2,
  },
  tags: { key1: "value1" },
  type: "Microsoft.Network/dnsZones",
};

const RECORD_SET = {
  etag: "00000000-0000-0000-0000-000000000000",
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/dnsZones/zone1/CAA/record1",
  name: "record1",
  properties: {
    TTL: 3600,
    caaRecords: [{ flags: 0, tag: "issue", value: "ca.contoso.com" }],
    fqdn: "record1.zone1",
    metadata: { key1: "value1" },
  },
  type: "Microsoft.Network/dnsZones/CAA",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headerRecord: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headerRecord[key] = value;
    });
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: headerRecord,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 11 DNS operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(11);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/recordsets"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}"
      )
    ).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("dns_zones_get")?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{rg}/providers/Microsoft.Network/dnsZones", {
        subscriptionId: "sub-1",
        rg: "rg1",
      })
    ).toBe("/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/dnsZones");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("record1")).toBe("record1");
    expect(sanitizePathParam("www/sub")).toBe("www/sub");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("DnsClient", () => {
  test("listZones calls the subscription zones endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [ZONE], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listZones({ subscriptionId: "sub-1", top: 5 });

    expect(result?.value?.[0]?.name).toBe("zone1");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Network/dnszones");
    expect(url.searchParams.get("api-version")).toBe("2017-09-01");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("listZonesByResourceGroup scopes the path to the resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [ZONE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listZonesByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg1" });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/dnsZones"
    );
  });

  test("getZone returns zone properties", async () => {
    const mock = makeFetch([jsonResponse(ZONE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getZone({ subscriptionId: "sub-1", resourceGroupName: "rg1", zoneName: "zone1" });

    expect(result?.properties?.numberOfRecordSets).toBe(2);
  });

  test("createOrUpdateZone PUTs the JSON body with the etag headers", async () => {
    const mock = makeFetch([jsonResponse(ZONE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateZone({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      zoneName: "zone1",
      ifMatch: "etag-1",
      ifNoneMatch: "*",
      body: ZONE,
    });

    expect(result?.name).toBe("zone1");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify(ZONE));
    expect(call?.headers["if-match"]).toBe("etag-1");
    expect(call?.headers["if-none-match"]).toBe("*");
  });

  test("deleteZone accepts 202 and forwards If-Match", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteZone({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      zoneName: "zone1",
      ifMatch: "etag-1",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.headers["if-match"]).toBe("etag-1");
  });

  test("listRecordSetsByDnsZone forwards $top and $recordsetnamesuffix", async () => {
    const mock = makeFetch([jsonResponse({ value: [RECORD_SET] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listRecordSetsByDnsZone({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      zoneName: "zone1",
      top: 10,
      recordsetnamesuffix: "record1",
    });

    expect(result?.value?.[0]?.type).toBe("Microsoft.Network/dnsZones/CAA");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$recordsetnamesuffix")).toBe("record1");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/dnsZones/zone1/recordsets"
    );
  });

  test("listRecordSetsByType puts the record type in the path", async () => {
    const mock = makeFetch([jsonResponse({ value: [RECORD_SET] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listRecordSetsByType({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      zoneName: "zone1",
      recordType: "CAA",
    });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/dnsZones/zone1/CAA"
    );
  });

  test("getRecordSet returns the record set contract", async () => {
    const mock = makeFetch([jsonResponse(RECORD_SET)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getRecordSet({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      zoneName: "zone1",
      recordType: "CAA",
      relativeRecordSetName: "record1",
    });

    expect(result?.properties?.caaRecords?.[0]?.value).toBe("ca.contoso.com");
  });

  test("createOrUpdateRecordSet PUTs the record set body", async () => {
    const mock = makeFetch([jsonResponse(RECORD_SET, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateRecordSet({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      zoneName: "zone1",
      recordType: "CAA",
      relativeRecordSetName: "record1",
      body: RECORD_SET,
    });

    expect(result?.name).toBe("record1");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(RECORD_SET));
  });

  test("updateRecordSet issues a PATCH", async () => {
    const mock = makeFetch([jsonResponse(RECORD_SET)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateRecordSet({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      zoneName: "zone1",
      recordType: "CAA",
      relativeRecordSetName: "record1",
      body: RECORD_SET,
    });

    expect(mock.calls[0]?.method).toBe("PATCH");
  });

  test("deleteRecordSet accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteRecordSet({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      zoneName: "zone1",
      recordType: "CAA",
      relativeRecordSetName: "record1",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(ZONE)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getZone({ subscriptionId: "sub-1", resourceGroupName: "rg1", zoneName: "zone1" });

    expect(result?.name).toBe("zone1");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(
      client.getZone({ subscriptionId: "sub-1", resourceGroupName: "rg1", zoneName: "zone1" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getZone({ subscriptionId: "sub-1", resourceGroupName: "rg1", zoneName: "zone1" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listZones({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getZone({ subscriptionId: "", resourceGroupName: "rg1", zoneName: "zone1" })
    ).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listZones({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = new DnsClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listZones({ subscriptionId: "sub-1" })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("dns_zones_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [ZONE] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "dns_zones_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1", top: 5 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("dns_zones_create_or_update handler sends the zone body", async () => {
    const mock = makeFetch([jsonResponse(ZONE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "dns_zones_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      zoneName: "zone1",
      body: ZONE,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("zone1");
  });

  test("dns_zones_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "dns_zones_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg1", zoneName: "zone1" });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("dns_recordsets_get handler returns the record set", async () => {
    const mock = makeFetch([jsonResponse(RECORD_SET)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "dns_recordsets_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      zoneName: "zone1",
      recordType: "CAA",
      relativeRecordSetName: "record1",
    });
    expect(result).toEqual(RECORD_SET);
  });

  test("dns_recordsets_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "dns_recordsets_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      zoneName: "zone1",
      recordType: "CAA",
      relativeRecordSetName: "record1",
    });
    expect(result).toEqual({ deleted: true });
  });

  test("dns_recordsets_update handler patches the record set", async () => {
    const mock = makeFetch([jsonResponse(RECORD_SET)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "dns_recordsets_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      zoneName: "zone1",
      recordType: "CAA",
      relativeRecordSetName: "record1",
      body: RECORD_SET,
    });
    expect(mock.calls[0]?.method).toBe("PATCH");
  });
});

describe("Zod schemas", () => {
  test("ZonesListInput rejects unknown properties", () => {
    expect(ZonesListInput.safeParse({ subscriptionId: "s", unexpected: true }).success).toBe(false);
  });

  test("ZonesListInput rejects an empty subscription id", () => {
    expect(ZonesListInput.safeParse({ subscriptionId: "" }).success).toBe(false);
  });

  test("RecordSetsListByTypeInput rejects an unknown record type", () => {
    expect(
      RecordSetsListByTypeInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        zoneName: "z",
        recordType: "INVALID",
      }).success
    ).toBe(false);
    expect(
      RecordSetsListByTypeInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        zoneName: "z",
        recordType: "TXT",
      }).success
    ).toBe(true);
  });

  test("ZonesCreateOrUpdateInput requires the body", () => {
    expect(
      ZonesCreateOrUpdateInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", zoneName: "z" }).success
    ).toBe(false);
    expect(
      ZonesCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        zoneName: "z",
        body: { location: "global" },
      }).success
    ).toBe(true);
  });

  test("RecordSetsCreateOrUpdateInput requires the body", () => {
    expect(
      RecordSetsCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        zoneName: "z",
        recordType: "A",
        relativeRecordSetName: "r",
      }).success
    ).toBe(false);
  });
});
