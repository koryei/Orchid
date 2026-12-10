import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Peering,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "rgName";
const PEERING_NAME = "peeringName";
const PEER_ASN_NAME = "peerAsnName";

const peeringPayload: Peering = {
  name: PEERING_NAME,
  kind: "Exchange",
  location: "eastus",
  sku: { family: "Exchange", name: "Basic_Exchange_Free", size: "Free", tier: "Basic" },
  properties: { peeringLocation: "peeringLocation0", provisioningState: "Succeeded" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /providers/Microsoft.Peering/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/legacyPeerings",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns",
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerAsns/{peerAsnName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peeringLocations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Peering/peerings",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.Peering/peerings/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Peering/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-03-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("legacyPeeringsList forwards peeringLocation and kind as query params", async () => {
    const payload = { value: [peeringPayload] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.legacyPeeringsList({ peeringLocation: "peeringLocation0", kind: "Exchange" });
    expect(result.value?.[0]?.name).toBe(PEERING_NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Peering/legacyPeerings`);
    expect(url.searchParams.get("peeringLocation")).toBe("peeringLocation0");
    expect(url.searchParams.get("kind")).toBe("Exchange");
  });

  test("peer ASN CRUD resolves distinct paths and methods", async () => {
    const peerAsn = { name: PEER_ASN_NAME, properties: { peerAsn: 65000, peerName: "Contoso" } };
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (init?.method === "PUT") {
        return json(peerAsn, 201);
      }
      return json(peerAsn);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const created = await client.peerAsnsCreateOrUpdate({ peerAsnName: PEER_ASN_NAME, body: { properties: { peerAsn: 65000 } } });
    expect(created.properties?.peerAsn).toBe(65000);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { peerAsn: 65000 } });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const got = await client.peerAsnsGet({ peerAsnName: PEER_ASN_NAME });
    expect(got.name).toBe(PEER_ASN_NAME);
    const deleted = await client.peerAsnsDelete({ peerAsnName: PEER_ASN_NAME });
    expect(deleted).toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["PUT", "GET", "DELETE"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Peering/peerAsns/${PEER_ASN_NAME}`
    );
  });

  test("peeringLocationsList requires kind", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "peeringLocation1" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.peeringLocationsList({ kind: "Direct" });
    expect(result.value?.[0]?.name).toBe("peeringLocation1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Peering/peeringLocations`);
    expect(url.searchParams.get("kind")).toBe("Direct");
  });

  test("peeringsListByResourceGroup encodes the resource group segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [peeringPayload] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    await client.peeringsListByResourceGroup({ resourceGroupName: RESOURCE_GROUP });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Peering/peerings`
    );
  });

  test("peeringsCreateOrUpdate issues a PUT with the peering body", async () => {
    const { fetch, calls } = mockFetch(() => json(peeringPayload));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.peeringsCreateOrUpdate({
      resourceGroupName: RESOURCE_GROUP,
      peeringName: PEERING_NAME,
      body: peeringPayload,
    });
    expect(result.kind).toBe("Exchange");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Peering/peerings/${PEERING_NAME}`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toMatchObject({ kind: "Exchange", location: "eastus" });
  });

  test("peeringsUpdate PATCHes tags and peeringsGet reads the same path", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...peeringPayload, tags: { tag0: "value0" } }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const updated = await client.peeringsUpdate({
      resourceGroupName: RESOURCE_GROUP,
      peeringName: PEERING_NAME,
      body: { tags: { tag0: "value0" } },
    });
    expect(updated.tags?.tag0).toBe("value0");
    await client.peeringsGet({ resourceGroupName: RESOURCE_GROUP, peeringName: PEERING_NAME });
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "GET"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(new URL(calls[1]?.url ?? "").pathname);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag0: "value0" } });
  });

  test("peeringsDelete resolves to undefined on 200 with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    await client.peeringsDelete({ resourceGroupName: RESOURCE_GROUP, peeringName: PEERING_NAME });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("missing required path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.peeringsGet({ resourceGroupName: RESOURCE_GROUP, peeringName: PEERING_NAME })).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
    await expect(client.peerAsnsGet({ peerAsnName: PEER_ASN_NAME })).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "InvalidAuthenticationToken" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("sends the bearer token and custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, token: "test-token", headers: { "x-ms-client": "orchid" } });
    await client.operationsList();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("x-ms-client")).toBe("orchid");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "x-bad": "a\r\nb" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects cross-origin nextLink and unsupported protocols", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.nextPage("https://evil.test/steal")).rejects.toThrow("URL origin mismatch (SSRF blocked)");
    expect(calls).toHaveLength(0);
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("nextPage follows a same-origin nextLink", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "second" }] }));
    const client = new OrchidClient({ fetch });
    const page = await client.nextPage<{ value: { name: string }[] }>(
      "https://management.azure.com/subscriptions/x/providers/Microsoft.Peering/peerings?api-version=2019-03-01-preview&page=2"
    );
    expect(page.value[0]?.name).toBe("second");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("page")).toBe("2");
  });

  test("path parameters reject traversal segments", () => {
    const client = new OrchidClient({ subscriptionId: SUBSCRIPTION });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/x", { pathParams: { subscriptionId: ".." } })
    ).toThrow("Unsafe path segment");
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/x", { pathParams: { subscriptionId: "a/b" } })
    ).not.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.Peering/peerings/read" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"Microsoft.Peering/peerings/read"}]}');
  });

  test("peering tools validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const invalid = await server.callTool("peerings_get", { resourceGroupName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("peerings_get", { resourceGroupName: RESOURCE_GROUP, peeringName: PEERING_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("peer ASN tools work end to end through the server", async () => {
    const { fetch, calls } = mockFetch((url, init) =>
      init?.method === "PUT" ? json({ name: PEER_ASN_NAME }, 201) : json({ value: [] })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const created = await server.callTool("peer_asns_create_or_update", {
      peerAsnName: PEER_ASN_NAME,
      body: { properties: { peerAsn: 65000, peerName: "Contoso" } },
    });
    expect(created.isError).toBeUndefined();
    expect(created.content[0]?.text).toContain(PEER_ASN_NAME);
    await server.callTool("peer_asns_list_by_subscription", {});
    const last = new URL(calls[calls.length - 1]?.url ?? "");
    expect(last.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Peering/peerAsns`);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("peerings_create_or_update requires a complete peering body", async () => {
    const { fetch } = mockFetch(() => json(peeringPayload));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const invalid = await server.callTool("peerings_create_or_update", {
      resourceGroupName: RESOURCE_GROUP,
      peeringName: PEERING_NAME,
      body: { kind: "Exchange" },
    });
    expect(invalid.isError).toBe(true);
    const valid = await server.callTool("peerings_create_or_update", {
      resourceGroupName: RESOURCE_GROUP,
      peeringName: PEERING_NAME,
      body: peeringPayload,
    });
    expect(valid.isError).toBeUndefined();
    expect(valid.content[0]?.text).toContain(PEERING_NAME);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
