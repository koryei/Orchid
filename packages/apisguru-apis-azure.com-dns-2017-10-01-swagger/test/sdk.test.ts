import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DnsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RecordSet,
  type Zone,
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
const RESOURCE_GROUP = "rg1";
const ZONE = "zone1";
const ZONE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/dnsZones/${ZONE}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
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
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("DnsClient", () => {
  test("listZones targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: ZONE, location: "global" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new DnsClient({ fetch, token: "secret-token" });
    const result = await client.listZones(SUBSCRIPTION, { top: 10 });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/dnszones`);
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdateRecordSet sends a JSON body to the record set path", async () => {
    const body: RecordSet = { properties: { TTL: 3600, ARecords: [{ ipv4Address: "127.0.0.1" }] } };
    const created: RecordSet = { ...body, id: `${ZONE_PATH}/A/www`, name: "www" };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdateRecordSet(SUBSCRIPTION, RESOURCE_GROUP, ZONE, "A", "www", body);
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ZONE_PATH}/A/www`);
  });

  test("deleteZone forwards If-Match and resolves with no content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(
      client.deleteZone(SUBSCRIPTION, RESOURCE_GROUP, ZONE, { ifMatch: "etag-1" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ZONE_PATH);
  });

  test("getRecordSet keeps the unencoded relative name for apex and dotted names", async () => {
    const record: RecordSet = { name: "@", properties: { SOARecord: { serialNumber: 1 } } };
    const { fetch, calls } = mockFetch(() => json(record));
    const client = createClient({ fetch });
    await expect(client.getRecordSet(SUBSCRIPTION, RESOURCE_GROUP, ZONE, "SOA", "@")).resolves.toEqual(record);
    await client.getRecordSet(SUBSCRIPTION, RESOURCE_GROUP, ZONE, "CNAME", "www.sub");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ZONE_PATH}/SOA/@`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${ZONE_PATH}/CNAME/www.sub`);
  });

  test("listRecordSetsByType sends suffix and top query parameters", async () => {
    const payload = { value: [{ name: "record1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listRecordSetsByType(SUBSCRIPTION, RESOURCE_GROUP, ZONE, "TXT", {
      top: 5,
      recordSetNameSuffix: "sub",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${ZONE_PATH}/TXT`);
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$recordsetnamesuffix")).toBe("sub");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const zones = { value: [{ name: ZONE, location: "global" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(zones)
    );
    const client = new DnsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listZones(SUBSCRIPTION)).resolves.toEqual(zones);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new DnsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getZone(SUBSCRIPTION, RESOURCE_GROUP, ZONE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, CRLF headers, malformed JSON and non-HTTP base URLs", async () => {
    const traversal = new DnsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getZone("../secrets", RESOURCE_GROUP, ZONE)).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.getRecordSet(SUBSCRIPTION, RESOURCE_GROUP, ZONE, "A", "../x")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const crlf = new DnsClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "a\r\nb" },
      maxRetries: 0,
    });
    await expect(crlf.listZones(SUBSCRIPTION)).rejects.toThrow("Invalid CRLF sequence in header value");

    const malformed = new DnsClient({ fetch: mockFetch(() => new Response("{not-json")).fetch, maxRetries: 0 });
    await expect(malformed.listZones(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new DnsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("zones_get handler executes the SDK call", async () => {
    const zone: Zone = { name: ZONE, location: "global", properties: { numberOfRecordSets: 2 } };
    const { fetch, calls } = mockFetch(() => json(zone));
    const tools = createMcpTools(new DnsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "zones_get");
    if (!tool) {
      throw new Error("zones_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      zoneName: ZONE,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(zone);
    expect(calls).toHaveLength(1);
  });

  test("record_sets_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new DnsClient({ fetch }));
    const invalid = await server.callTool("record_sets_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      zoneName: ZONE,
      recordType: "INVALID",
      relativeRecordSetName: "www",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("record_sets_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      zoneName: ZONE,
      recordType: "A",
      relativeRecordSetName: "www",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("record_sets_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: `${ZONE_PATH}/A/www` }, 201));
    const server = createMcpServer(new DnsClient({ fetch }));
    const result = await server.callTool("record_sets_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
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
    expect(server.listTools()).toHaveLength(13);
  });
});
