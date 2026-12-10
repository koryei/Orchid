import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
const RG = "rg1";
const SCOPE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Peering`;

describe("SDK endpoint manifest", () => {
  test("covers all 35 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(35);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("GET /providers/Microsoft.Peering/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}/registeredPrefixes/{registeredPrefixName}"
    );
    expect(new Set(keys).size).toBe(35);
  });
});

describe("OrchidClient", () => {
  test("listOperations sends api-version and decodes the payload", async () => {
    const payload = { value: [{ name: "Microsoft.Peering/peerings/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listOperations()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Peering/operations");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listLegacyPeerings forwards peeringLocation, kind and asn", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.listLegacyPeerings({ peeringLocation: "location0", kind: "Exchange", asn: 65000 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Peering/legacyPeerings`);
    expect(url.searchParams.get("peeringLocation")).toBe("location0");
    expect(url.searchParams.get("kind")).toBe("Exchange");
    expect(url.searchParams.get("asn")).toBe("65000");
  });

  test("createOrUpdatePeerAsn PUTs the JSON body", async () => {
    const body = { properties: { peerAsn: 65000, peerName: "Contoso" } };
    const { fetch, calls } = mockFetch(() => json({ name: "peerAsnName", properties: { peerAsn: 65000 } }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.createOrUpdatePeerAsn("peerAsnName", body);
    expect(result.name).toBe("peerAsnName");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Peering/peerAsns/peerAsnName`
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("prefix helpers address the peering service scoped path with $expand", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/prefixes/p1") ? json({ name: "p1", properties: { prefix: "192.168.1.0/24" } }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.listPrefixesByPeeringService(RG, "svc1", { expand: "prefixValidationState" });
    const got = await client.getPrefix(RG, "svc1", "p1", { expand: "events" });
    expect(got.name).toBe("p1");
    const listUrl = new URL(calls[0]?.url ?? "");
    expect(listUrl.pathname).toBe(`${SCOPE}/peeringServices/svc1/prefixes`);
    expect(listUrl.searchParams.get("$expand")).toBe("prefixValidationState");
    const getUrl = new URL(calls[1]?.url ?? "");
    expect(getUrl.pathname).toBe(`${SCOPE}/peeringServices/svc1/prefixes/p1`);
    expect(getUrl.searchParams.get("$expand")).toBe("events");
  });

  test("peering create/update/delete use PUT, PATCH and DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ name: "peeringName" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.createOrUpdatePeering(RG, "peeringName", { kind: "Exchange", location: "eastus" });
    await client.updatePeering(RG, "peeringName", { tags: { tag0: "value0" } });
    await expect(client.deletePeering(RG, "peeringName")).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SCOPE}/peerings/peeringName`);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${SCOPE}/peerings/peeringName`);
  });

  test("registered prefixes and ASNs are scoped under the peering", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "child" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.getRegisteredAsn(RG, "peeringName", "asn1");
    await client.getRegisteredPrefix(RG, "peeringName", "prefix1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SCOPE}/peerings/peeringName/registeredAsns/asn1`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${SCOPE}/peerings/peeringName/registeredPrefixes/prefix1`
    );
  });

  test("checkServiceProviderAvailability posts the body to the subscription scope", async () => {
    const { fetch, calls } = mockFetch(() => json("Available"));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(
      client.checkServiceProviderAvailability({ peeringServiceLocation: "state1", peeringServiceProvider: "p1" })
    ).resolves.toBe("Available");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Peering/CheckServiceProviderAvailability`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPeerAsns(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls and missing subscription ids", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.Peering/operations")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listPeerAsns()).toThrow("subscriptionId");
  });

  test("aborts a request when the caller signal fires", async () => {
    const controller = new AbortController();
    const hangingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const client = new OrchidClient({ fetch: hangingFetch, maxRetries: 0 });
    controller.abort();
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("peerings_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "peeringName" }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "peerings_get");
    if (!tool) {
      throw new Error("peerings_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, peeringName: "peeringName" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "peeringName" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SCOPE}/peerings/peeringName`);
  });

  test("prefixes_create_or_update handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("prefixes_create_or_update", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("prefixes_create_or_update", {
      resourceGroupName: RG,
      peeringServiceName: "svc1",
      prefixName: "p1",
      body: { properties: { prefix: "192.168.1.0/24" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("legacy_peerings_list handler validates its required query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("legacy_peerings_list", { kind: "Exchange" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("legacy_peerings_list", { peeringLocation: "location0", kind: "Direct" });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
