import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PrivateDnsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PrivateZone,
  type RecordSet,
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
const RESOURCE_GROUP = "resourceGroup1";
const ZONE_NAME = "privatezone1.com";
const LINK_NAME = "virtualNetworkLink1";
const ZONE_BASE = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/privateDnsZones`;
const ZONE_PATH = `${ZONE_BASE}/${ZONE_NAME}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const expected = [
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/privateDnsZones`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/ALL`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/virtualNetworkLinks`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/virtualNetworkLinks/{virtualNetworkLinkName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/virtualNetworkLinks/{virtualNetworkLinkName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/virtualNetworkLinks/{virtualNetworkLinkName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/virtualNetworkLinks/{virtualNetworkLinkName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/{recordType}`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/{recordType}/{relativeRecordSetName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/{recordType}/{relativeRecordSetName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/{recordType}/{relativeRecordSetName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones/{privateZoneName}/{recordType}/{relativeRecordSetName}`,
    ];
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(expected);
    expect(new Set(expected).size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("PrivateDnsClient", () => {
  test("listPrivateZones targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: ZONE_NAME, location: "global" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PrivateDnsClient({ fetch, token: "secret-token" });
    const result = await client.listPrivateZones(SUBSCRIPTION, { top: 10 });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/privateDnsZones`);
    expect(url.searchParams.get("api-version")).toBe("2018-09-01");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdatePrivateZone sends a JSON body, ETag headers and returns the zone", async () => {
    const body: PrivateZone = { location: "global", tags: { key1: "value1" } };
    const created = { ...body, name: ZONE_NAME, etag: "etag-1" };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    await expect(
      client.createOrUpdatePrivateZone(SUBSCRIPTION, RESOURCE_GROUP, ZONE_NAME, body, {
        ifMatch: "etag-0",
        ifNoneMatch: "*",
      })
    ).resolves.toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-0");
    expect(calls[0]?.headers.get("If-None-Match")).toBe("*");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ZONE_PATH);
  });

  test("zone get, patch and delete resolve to the right method and path", async () => {
    const zone = { name: ZONE_NAME, properties: { numberOfRecordSets: 1 } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response(null, { status: 204 }) : json(zone)
    );
    const client = createClient({ fetch });
    await expect(client.getPrivateZone(SUBSCRIPTION, RESOURCE_GROUP, ZONE_NAME)).resolves.toEqual(zone);
    await expect(client.updatePrivateZone(SUBSCRIPTION, RESOURCE_GROUP, ZONE_NAME, zone)).resolves.toEqual(zone);
    await expect(client.deletePrivateZone(SUBSCRIPTION, RESOURCE_GROUP, ZONE_NAME)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH", "DELETE"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(ZONE_PATH);
    }
  });

  test("record set operations keep multi-segment relativeRecordSetName and skip url encoding", async () => {
    const record: RecordSet = {
      name: "recordA",
      properties: { ttl: 3600, aRecords: [{ ipv4Address: "1.2.3.4" }] },
    };
    const { fetch, calls } = mockFetch(() => json(record));
    const client = createClient({ fetch });
    await expect(
      client.getRecordSet(SUBSCRIPTION, RESOURCE_GROUP, ZONE_NAME, "A", "sub/recordA")
    ).resolves.toEqual(record);
    await expect(
      client.createOrUpdateRecordSet(SUBSCRIPTION, RESOURCE_GROUP, ZONE_NAME, "A", "@", record)
    ).resolves.toEqual(record);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ZONE_PATH}/A/sub/recordA`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${ZONE_PATH}/A/@`);
    expect(calls[1]?.method).toBe("PUT");
  });

  test("virtual network link list and create target the links collection", async () => {
    const link = { name: LINK_NAME, properties: { registrationEnabled: true } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [link] }) : json(link, 201)
    );
    const client = createClient({ fetch });
    await expect(client.listVirtualNetworkLinks(SUBSCRIPTION, RESOURCE_GROUP, ZONE_NAME)).resolves.toEqual({
      value: [link],
    });
    await expect(
      client.createOrUpdateVirtualNetworkLink(SUBSCRIPTION, RESOURCE_GROUP, ZONE_NAME, LINK_NAME, link)
    ).resolves.toEqual(link);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ZONE_PATH}/virtualNetworkLinks`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${ZONE_PATH}/virtualNetworkLinks/${LINK_NAME}`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const zones = { value: [{ name: ZONE_NAME }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(zones)
    );
    const client = new PrivateDnsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPrivateZones(SUBSCRIPTION)).resolves.toEqual(zones);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new PrivateDnsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listPrivateZonesByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, control characters, malformed JSON and cross-origin base URLs", async () => {
    const client = new PrivateDnsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getRecordSet(SUBSCRIPTION, RESOURCE_GROUP, ZONE_NAME, "A", "../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(
      client.getRecordSet(SUBSCRIPTION, RESOURCE_GROUP, ZONE_NAME, "A", `a${String.fromCharCode(13)}Injected: 1`)
    ).rejects.toThrow("Control character rejected in path parameter");
    await expect(client.getPrivateZone(SUBSCRIPTION, RESOURCE_GROUP, "")).rejects.toThrow(
      "Missing path parameter: privateZoneName"
    );

    const malformed = new PrivateDnsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.getPrivateZone(SUBSCRIPTION, RESOURCE_GROUP, ZONE_NAME)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new PrivateDnsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );

    const crlfToken = new PrivateDnsClient({
      token: `abc${String.fromCharCode(10)}X-Injected: 1`,
      fetch: mockFetch(() => json({})).fetch,
    });
    await expect(crlfToken.getPrivateZone(SUBSCRIPTION, RESOURCE_GROUP, ZONE_NAME)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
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

  test("private_zones_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: ZONE_NAME }] }));
    const tools = createMcpTools(new PrivateDnsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "private_zones_list");
    if (!tool) {
      throw new Error("private_zones_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"privatezone1.com\"}]}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/privateDnsZones`
    );
  });

  test("record_sets_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new PrivateDnsClient({ fetch }));
    const invalid = await server.callTool("record_sets_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      privateZoneName: ZONE_NAME,
      recordType: "INVALID",
      relativeRecordSetName: "recordA",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("record_sets_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      privateZoneName: ZONE_NAME,
      recordType: "A",
      relativeRecordSetName: "recordA",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("record_sets_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "record-id" }, 201));
    const server = createMcpServer(new PrivateDnsClient({ fetch }));
    const result = await server.callTool("record_sets_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      privateZoneName: ZONE_NAME,
      recordType: "A",
      relativeRecordSetName: "recordA",
      body: { properties: { ttl: 3600, aRecords: [{ ipv4Address: "1.2.3.4" }] } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { ttl: 3600, aRecords: [{ ipv4Address: "1.2.3.4" }] },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});
