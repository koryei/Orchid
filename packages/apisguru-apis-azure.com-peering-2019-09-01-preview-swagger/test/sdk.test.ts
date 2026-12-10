import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PeeringClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Peering,
  type PeeringService,
  type PeerAsn,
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
const RESOURCE_GROUP = "MyResourceGroup";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(26);
    expect(new Set(keys).size).toBe(26);
    expect(keys[0]).toBe("GET /providers/Microsoft.Peering/operations");
    expect(keys[25]).toBe(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("PeeringClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.Peering/peerings/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PeeringClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Peering/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-09-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listLegacyPeerings forwards peeringLocation and kind", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listLegacyPeerings(SUBSCRIPTION, { peeringLocation: "peeringLocation0", kind: "Exchange" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Peering/legacyPeerings`);
    expect(url.searchParams.get("peeringLocation")).toBe("peeringLocation0");
    expect(url.searchParams.get("kind")).toBe("Exchange");
    expect(url.searchParams.get("api-version")).toBe("2019-09-01-preview");
  });

  test("checkServiceProviderAvailability posts the body and returns the availability string", async () => {
    const { fetch, calls } = mockFetch(() => json("Available"));
    const client = new PeeringClient({ fetch });
    const body = { peeringServiceLocation: "state1", peeringServiceProvider: "provider1" };
    const result = await client.checkServiceProviderAvailability(SUBSCRIPTION, body);
    expect(result).toBe("Available");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Peering/CheckServiceProviderAvailability`
    );
  });

  test("peer ASN CRUD encodes the path and delete resolves on 204", async () => {
    const peerAsn: PeerAsn = { name: "MyPeerAsn", properties: { peerAsn: 65000 } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(peerAsn) : call === 2 ? json(peerAsn, 201) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    expect(await client.getPeerAsn(SUBSCRIPTION, "MyPeerAsn")).toEqual(peerAsn);
    expect(await client.createOrUpdatePeerAsn(SUBSCRIPTION, "MyPeerAsn", peerAsn)).toEqual(peerAsn);
    await expect(client.deletePeerAsn(SUBSCRIPTION, "MyPeerAsn")).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Peering/peerAsns/MyPeerAsn`
    );
  });

  test("prefix operations keep the resource-group path and forward $expand", async () => {
    const prefix = { name: "MyPeeringServicePrefix", properties: { prefix: "192.168.1.0/24" } };
    const { fetch, calls } = mockFetch(() => json(prefix));
    const client = new PeeringClient({ fetch });
    await client.getPrefix(SUBSCRIPTION, RESOURCE_GROUP, "MyPeeringService", "MyPeeringServicePrefix", {
      "$expand": "events",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Peering/peeringServices/MyPeeringService/prefixes/MyPeeringServicePrefix`
    );
    expect(url.searchParams.get("$expand")).toBe("events");
  });

  test("peering service update sends PATCH with tags and create sends PUT", async () => {
    const service: PeeringService = { location: "eastus", tags: { tag0: "value0" } };
    const { fetch, calls } = mockFetch(() => json(service));
    const client = createClient({ fetch });
    const updated = await client.updatePeeringService(SUBSCRIPTION, RESOURCE_GROUP, "MyPeeringService", {
      tags: { tag0: "value0" },
    });
    expect(updated).toEqual(service);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag0: "value0" } });
    await client.createOrUpdatePeeringService(SUBSCRIPTION, RESOURCE_GROUP, "MyPeeringService", service);
    expect(calls[1]?.method).toBe("PUT");
  });

  test("peering create-or-update returns the created resource and delete resolves on 200", async () => {
    const peering: Peering = { kind: "Exchange", location: "eastus", name: "MyPeering" };
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? json(peering, 201) : json({})));
    const client = new PeeringClient({ fetch });
    expect(await client.createOrUpdatePeering(SUBSCRIPTION, RESOURCE_GROUP, "MyPeering", peering)).toEqual(peering);
    await expect(client.deletePeering(SUBSCRIPTION, RESOURCE_GROUP, "MyPeering")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const locations = { value: [{ name: "peeringLocation1" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(locations)
    );
    const client = new PeeringClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPeeringServiceLocations(SUBSCRIPTION)).resolves.toEqual(locations);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new PeeringClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listPeeringsBySubscription(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new PeeringClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getPeerAsn(SUBSCRIPTION, "..")).rejects.toThrow("Path traversal segment rejected");

    const malformed = new PeeringClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new PeeringClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new PeeringClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("peerings_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new PeeringClient({ fetch }));
    const invalid = await server.callTool("peerings_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      peeringName: "MyPeering",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("peerings_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      peeringName: "MyPeering",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("peering_services_update tool forwards the parsed tags and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "eastus" }));
    const server = createMcpServer(new PeeringClient({ fetch }));
    const result = await server.callTool("peering_services_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      peeringServiceName: "MyPeeringService",
      body: { tags: { tag0: "value0" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag0: "value0" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(26);
  });
});
