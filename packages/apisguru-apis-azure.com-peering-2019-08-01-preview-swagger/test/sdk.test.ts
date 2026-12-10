import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PeeringListResult,
  type PeerAsnListResult,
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

const SUB = "subId";
const RG = "MyResourceGroup";
const SERVICE = "MyPeeringService";
const PREFIX = "MyPeeringServicePrefix";
const PEERING = "MyPeering";
const ASN = "MyPeerAsn";
const PROVIDER = `/subscriptions/${SUB}/providers/Microsoft.Peering`;
const RG_BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Peering`;

const ASN_ENTITY = {
  id: `${PROVIDER}/peerAsns/${ASN}`,
  name: ASN,
  type: "Microsoft.Peering/peerAsns",
  properties: {
    peerAsn: 65000,
    peerName: "Contoso",
    peerContactInfo: { emails: ["abc@contoso.com"], phone: ["+1 (234) 567-8900"] },
    validationState: "Approved",
  },
};

const PEERING_ENTITY = {
  id: `${RG_BASE}/peerings/${PEERING}`,
  name: PEERING,
  kind: "Exchange",
  location: "eastus",
  sku: { name: "Basic_Exchange_Free", family: "Exchange", size: "Free", tier: "Basic" },
  properties: { peeringLocation: "peeringLocation0", provisioningState: "Succeeded" },
  type: "Microsoft.Peering/peerings",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(26);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain(`GET /providers/Microsoft.Peering/operations`);
    expect(keys).toContain(`POST ${PROVIDER.replace(SUB, "{subscriptionId}")}/CheckServiceProviderAvailability`);
    expect(keys).toContain(`GET ${PROVIDER.replace(SUB, "{subscriptionId}")}/legacyPeerings`);
    expect(keys).toContain(`PUT ${RG_BASE.replace(SUB, "{subscriptionId}").replace(RG, "{resourceGroupName}")}/peerings/{peeringName}`);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toContain("Operations_List");
  });
});

describe("OrchidClient", () => {
  test("lists operations of the provider", async () => {
    const payload = { value: [{ name: "Microsoft.Peering/register/action", isDataAction: false }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.Peering/register/action");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Peering/operations");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-08-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("lists peer ASNs under a subscription", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [ASN_ENTITY] }));
    const client = createClient({ fetch });
    const result: PeerAsnListResult = await client.listPeerAsns(SUB);
    expect(result.value?.[0]?.properties?.validationState).toBe("Approved");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${PROVIDER}/peerAsns`);
  });

  test("creates a peer ASN with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ASN_ENTITY, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdatePeerAsn(SUB, ASN, {
      properties: { peerAsn: 65000, peerName: "Contoso" },
    });
    expect(created.name).toBe(ASN);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { peerAsn: 65000, peerName: "Contoso" },
    });
  });

  test("deletes a peer ASN and resolves on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deletePeerAsn(SUB, ASN);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${PROVIDER}/peerAsns/${ASN}`);
  });

  test("lists legacy peerings with required query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [PEERING_ENTITY] }));
    const client = new OrchidClient({ fetch });
    const result: PeeringListResult = await client.listLegacyPeerings(SUB, {
      peeringLocation: "peeringLocation0",
      kind: "Exchange",
    });
    expect(result.value?.[0]?.kind).toBe("Exchange");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${PROVIDER}/legacyPeerings`);
    expect(url.searchParams.get("peeringLocation")).toBe("peeringLocation0");
    expect(url.searchParams.get("kind")).toBe("Exchange");
  });

  test("checks service provider availability", async () => {
    const { fetch, calls } = mockFetch(() => json("Available"));
    const client = new OrchidClient({ fetch });
    const result = await client.checkServiceProviderAvailability(SUB, {
      peeringServiceLocation: "state1",
      peeringServiceProvider: "provider1",
    });
    expect(result).toBe("Available");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${PROVIDER}/CheckServiceProviderAvailability`
    );
  });

  test("gets and updates a peering service", async () => {
    const service = {
      id: `${RG_BASE}/peeringServices/${SERVICE}`,
      name: SERVICE,
      location: "eastus",
      properties: { peeringServiceLocation: "state1", peeringServiceProvider: "provider1" },
    };
    const { fetch, calls } = mockFetch(() => json(service));
    const client = new OrchidClient({ fetch });
    const fetched = await client.getPeeringService(SUB, RG, SERVICE);
    expect(fetched.properties?.peeringServiceProvider).toBe("provider1");
    const updated = await client.updatePeeringService(SUB, RG, SERVICE, {
      tags: { tag0: "value0" },
    });
    expect(updated.name).toBe(SERVICE);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { tag0: "value0" } });
  });

  test("creates a peering service prefix", async () => {
    const prefix = {
      id: `${RG_BASE}/peeringServices/${SERVICE}/prefixes/${PREFIX}`,
      name: PREFIX,
      properties: { prefix: "192.168.1.0/24", prefixValidationState: "Verified" },
    };
    const { fetch, calls } = mockFetch(() => json(prefix, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdatePrefix(SUB, RG, SERVICE, PREFIX, {
      properties: { prefix: "192.168.1.0/24" },
    });
    expect(created.properties?.prefixValidationState).toBe("Verified");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${RG_BASE}/peeringServices/${SERVICE}/prefixes/${PREFIX}`
    );
  });

  test("deletes a peering", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.deletePeering(SUB, RG, PEERING);
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${RG_BASE}/peerings/${PEERING}`);
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listPeerings(SUB);
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPeerings(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listPeerings(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getPeering(SUB, "../other", PEERING)).rejects.toThrow(
      "Invalid resourceGroupName"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listPeerings(SUB)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Peering/operations")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("peer ASN list tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [ASN_ENTITY] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "peer_asns_list_by_subscription");
    if (!tool) {
      throw new Error("peer_asns_list_by_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
  });

  test("peering get tool handler returns the payload", async () => {
    const { fetch } = mockFetch(() => json(PEERING_ENTITY));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("peerings_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      peeringName: PEERING,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").kind).toBe("Exchange");
  });

  test("peering delete tool handler reports success", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("peerings_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      peeringName: PEERING,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").deleted).toBe(true);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("handler validates input against the strict schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const invalid = await server.callTool("peerings_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("operations_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(26);
  });
});
