import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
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
    expect(new Set(keys).size).toBe(13);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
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
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Peering/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("legacyPeeringsList interpolates the subscription and forwards filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.legacyPeeringsList({ peeringLocation: "peeringLocation0", kind: "Exchange" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Peering/legacyPeerings`);
    expect(url.searchParams.get("peeringLocation")).toBe("peeringLocation0");
    expect(url.searchParams.get("kind")).toBe("Exchange");
  });

  test("peerAsnsCreateOrUpdate sends the JSON body with the auth header", async () => {
    const body = { properties: { peerAsn: 65000, peerName: "Contoso" } };
    const { fetch, calls } = mockFetch(() => json({ name: "peerAsnName", ...body }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, token: "test-token" });
    const created = await client.peerAsnsCreateOrUpdate({ peerAsnName: "peerAsnName", body });
    expect(created.name).toBe("peerAsnName");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("peerAsnsDelete resolves on 204 without parsing a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.peerAsnsDelete({ peerAsnName: "peerAsnName" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("peeringLocationsList encodes the kind query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "peeringLocation1" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.peeringLocationsList({ kind: "Direct" });
    expect(result.value?.[0]?.name).toBe("peeringLocation1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Peering/peeringLocations`);
    expect(url.searchParams.get("kind")).toBe("Direct");
  });

  test("peeringsUpdate patches tags for a named peering", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "peeringName", tags: { tag0: "value0" } }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const updated = await client.peeringsUpdate({
      resourceGroupName: "rgName",
      peeringName: "peeringName",
      body: { tags: { tag0: "value0" } },
    });
    expect(updated.tags).toEqual({ tag0: "value0" });
    expect(calls[0]?.method).toBe("PATCH");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rgName/providers/Microsoft.Peering/peerings/peeringName`
    );
  });

  test("peeringsCreateOrUpdate and peeringsGet share the peering resource path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PUT" ? json({ name: "peeringName" }, 201) : json({ name: "peeringName" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const created = await client.peeringsCreateOrUpdate({
      resourceGroupName: "rgName",
      peeringName: "peeringName",
      body: { kind: "Exchange", sku: { name: "Basic_Exchange_Free" } },
    });
    const fetched = await client.peeringsGet({ resourceGroupName: "rgName", peeringName: "peeringName" });
    expect(created.name).toBe("peeringName");
    expect(fetched.name).toBe("peeringName");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(new URL(calls[1]?.url ?? "").pathname);
  });

  test("peeringsDelete retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.peeringsDelete({ resourceGroupName: "rgName", peeringName: "peeringName" })
    ).resolves.toBeUndefined();
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.peeringsListBySubscription().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.peerAsnsGet({ peerAsnName: "peerAsnName" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.peeringsListByResourceGroup({ resourceGroupName: "rgName" })).rejects.toThrow(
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
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("requires a subscription ID and rejects unsafe input", () => {
    const client = new OrchidClient();
    expect(() => client.peeringsListBySubscription()).toThrow("subscriptionId is required");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/operations")).toThrow(
      "Unsupported protocol"
    );
    const safe = new OrchidClient({ subscriptionId: SUB });
    expect(() => safe.peeringsGet({ resourceGroupName: "..", peeringName: "peeringName" })).toThrow(
      "Path traversal rejected"
    );
    expect(() => safe.peeringsGet({ resourceGroupName: "", peeringName: "peeringName" })).toThrow(
      "Path parameter must not be empty"
    );
  });

  test("percent-encodes path segments so slashes cannot escape the resource path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "peeringName" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.peeringsGet({ resourceGroupName: "rg/../x", peeringName: "peeringName" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%2F..%2Fx/providers/Microsoft.Peering/peerings/peeringName`
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.Peering/register/action" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"Microsoft.Peering/register/action"}]}');
  });

  test("peering_locations_list validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("peering_locations_list", { kind: "Invalid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("peering_locations_list", { kind: "Direct" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("peerings_delete handler returns a null payload on success", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("peerings_delete", {
      resourceGroupName: "rgName",
      peeringName: "peeringName",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("peer_asns_create_or_update rejects an invalid body before fetching", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "peer_asns_create_or_update");
    if (!tool) {
      throw new Error("peer_asns_create_or_update tool missing");
    }
    const result = await tool.handler({ peerAsnName: "peerAsnName", body: { properties: { peerAsn: "x" } } });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result and the catalogue is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
