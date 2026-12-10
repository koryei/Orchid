import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RecordSet,
  type Zone,
  type ZoneListResult,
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

const ZONES: ZoneListResult = {
  nextLink: "https://servicehost/subscriptions/subid/providers/Microsoft.Network/dnsZones?$skipToken=skip",
  value: [
    {
      id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/dnsZones/zone1",
      location: "global",
      name: "zone1",
      properties: { maxNumberOfRecordSets: 5000, numberOfRecordSets: 2 },
      tags: { key1: "value1" },
      type: "Microsoft.Network/dnsZones",
    },
  ],
};

const ZONE: Zone = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/dnsZones/zone1",
  location: "global",
  name: "zone1",
  properties: { numberOfRecordSets: 2, zoneType: "Public" },
  type: "Microsoft.Network/dnsZones",
};

const RECORD_SET: RecordSet = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/dnsZones/zone1/A/record1",
  name: "record1",
  properties: { ARecords: [{ ipv4Address: "127.0.0.1" }], TTL: 3600, fqdn: "record1.zone1" },
  type: "Microsoft.Network/dnsZones/A",
};

const ZONE_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg1", zoneName: "zone1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(14);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Network/getDnsResourceReference"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/all"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("zonesList hits the subscription path with api-version and $top", async () => {
    const { fetch, calls } = mockFetch(() => json(ZONES));
    const client = new OrchidClient({ fetch });
    const result = await client.zonesList({ subscriptionId: "subid", top: 10 });
    expect(result).toEqual(ZONES);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/dnszones");
    expect(url.searchParams.get("api-version")).toBe("2018-05-01");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("zonesCreateOrUpdate issues PUT with the body and If-None-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json(ZONE, 201));
    const client = createClient({ fetch });
    const result = await client.zonesCreateOrUpdate({
      ...ZONE_PARAMS,
      ifNoneMatch: "*",
      body: ZONE,
    });
    expect(result.name).toBe("zone1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-None-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ZONE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/dnsZones/zone1"
    );
  });

  test("zonesGet sends the bearer token and zonesDelete tolerates 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(ZONE) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const zone = await client.zonesGet(ZONE_PARAMS);
    expect(zone).toEqual(ZONE);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    const deleted = await client.zonesDelete({ ...ZONE_PARAMS, ifMatch: "etag-1" });
    expect(deleted).toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.headers.get("If-Match")).toBe("etag-1");
  });

  test("zonesUpdate issues PATCH with the ZoneUpdate body", async () => {
    const { fetch, calls } = mockFetch(() => json(ZONE));
    const client = new OrchidClient({ fetch });
    await client.zonesUpdate({ ...ZONE_PARAMS, body: { tags: { key2: "value2" } } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { key2: "value2" } });
  });

  test("dnsResourceReferenceGetByTargetResources posts the request body", async () => {
    const payload = { properties: { dnsResourceReferences: [{ targetResource: { id: "/sub/x" } }] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const requestBody = { properties: { targetResources: [{ id: "/sub/x" }] } };
    const result = await client.dnsResourceReferenceGetByTargetResources({
      subscriptionId: "sub",
      body: requestBody,
    });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Network/getDnsResourceReference"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(requestBody);
  });

  test("record set lists hit /all, /recordsets and the record type path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [RECORD_SET] }));
    const client = new OrchidClient({ fetch });
    await client.recordSetsListAllByDnsZone(ZONE_PARAMS);
    await client.recordSetsListByDnsZone({ ...ZONE_PARAMS, recordSetNameSuffix: "sub" });
    await client.recordSetsListByType({ ...ZONE_PARAMS, recordType: "A", top: 5 });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/dnsZones/zone1/all",
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/dnsZones/zone1/recordsets",
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/dnsZones/zone1/A",
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$recordsetnamesuffix")).toBe("sub");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("record set resource methods keep the relative name unencoded", async () => {
    const { fetch, calls } = mockFetch(() => json(RECORD_SET));
    const client = new OrchidClient({ fetch });
    const params = { ...ZONE_PARAMS, recordType: "SOA" as const, relativeRecordSetName: "@" };
    await client.recordSetsGet(params);
    await client.recordSetsCreateOrUpdate({ ...params, body: RECORD_SET });
    await client.recordSetsUpdate({ ...params, body: RECORD_SET });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/dnsZones/zone1/SOA/@",
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/dnsZones/zone1/SOA/@",
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/dnsZones/zone1/SOA/@",
    ]);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ZONE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.zonesGet(ZONE_PARAMS)).resolves.toEqual(ZONE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.zonesList({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.zonesList({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.zonesList({ subscriptionId: "sub" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/sub/providers/Microsoft.Network/dnszones")).toThrow(
      "Unsupported protocol"
    );
    expect(() => OrchidClient.expandPath("/zones/{zoneName}", { zoneName: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      OrchidClient.expandPath("/zones/{zoneName}/{recordType}/{relativeRecordSetName}", {
        zoneName: "zone1",
        recordType: "A",
        relativeRecordSetName: "../secrets",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.zonesList({ subscriptionId: "sub" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(14);
    expect(new Set(keys).size).toBe(14);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("zones_list handler executes the SDK call and serializes the result", async () => {
    const { fetch, calls } = mockFetch(() => json(ZONES));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "zones_list");
    if (!tool) {
      throw new Error("zones_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ZONES));
    expect(calls[0]?.method).toBe("GET");
  });

  test("zones_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() =>
      json({ error: { code: "AuthorizationFailed", message: "unauthorized" } }, 401)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("zones_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("zones_get", ZONE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401 AuthorizationFailed:")).toBe(true);
  });

  test("record_sets_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("record_sets_delete", {
      ...ZONE_PARAMS,
      recordType: "TXT",
      relativeRecordSetName: "record1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/dnsZones/zone1/TXT/record1"
    );
  });

  test("record_sets_create_or_update handler posts the body and lists every tool", async () => {
    const { fetch, calls } = mockFetch(() => json(RECORD_SET, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("record_sets_create_or_update", {
      ...ZONE_PARAMS,
      recordType: "A",
      relativeRecordSetName: "record1",
      body: RECORD_SET,
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(server.listTools()).toHaveLength(14);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("zones_delete handler forwards the If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "zones_delete");
    if (!tool) {
      throw new Error("zones_delete tool missing");
    }
    const result = await tool.handler({ ...ZONE_PARAMS, ifMatch: "etag-9" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-9");
  });
});
