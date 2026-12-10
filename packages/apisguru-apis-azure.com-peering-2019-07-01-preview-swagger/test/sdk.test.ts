import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PeeringClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Peering,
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

const PEER_ASN: PeerAsn = {
  id: "/subscriptions/subId/providers/Microsoft.Peering/peerAsns/peerAsnName",
  name: "peerAsnName",
  type: "Microsoft.Peering/peerAsns",
  properties: { peerAsn: 65000, peerName: "Contoso", validationState: "Approved" },
};

const PEERING: Peering = {
  id: "/subscriptions/subId/resourceGroups/rgName/providers/Microsoft.Peering/peerings/peeringName",
  name: "peeringName",
  type: "Microsoft.Peering/peerings",
  kind: "Exchange",
  location: "eastus",
  sku: { family: "Exchange", name: "Basic_Exchange_Free", size: "Free", tier: "Basic" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(26);
    expect(new Set(keys).size).toBe(26);
    expect(keys).toContain("GET /providers/Microsoft.Peering/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Peering/CheckServiceProviderAvailability"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Peering/peerings/{peeringName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("PeeringClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.Peering/register/action" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PeeringClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Peering/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("peerAsnsGet interpolates and encodes path parameters with a bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(PEER_ASN));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.peerAsnsGet({ subscriptionId: "sub id", peerAsnName: "asn/1" });
    expect(result).toEqual(PEER_ASN);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.Peering/peerAsns/asn%2F1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("peerAsnsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(PEER_ASN, 201));
    const client = new PeeringClient({ fetch });
    const result = await client.peerAsnsCreateOrUpdate({
      subscriptionId: "sub",
      peerAsnName: "peerAsnName",
      body: PEER_ASN,
    });
    expect(result.properties?.peerAsn).toBe(65000);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(PEER_ASN);
  });

  test("peerAsnsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new PeeringClient({ fetch });
    const result = await client.peerAsnsDelete({ subscriptionId: "sub", peerAsnName: "peerAsnName" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("peeringsCreateOrUpdate uses the resource group path and returns the peering", async () => {
    const { fetch, calls } = mockFetch(() => json(PEERING));
    const client = new PeeringClient({ fetch });
    const result = await client.peeringsCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rgName",
      peeringName: "peeringName",
      body: PEERING,
    });
    expect(result.kind).toBe("Exchange");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rgName/providers/Microsoft.Peering/peerings/peeringName"
    );
  });

  test("checkServiceProviderAvailability posts the input body", async () => {
    const { fetch, calls } = mockFetch(() => json("Available"));
    const client = new PeeringClient({ fetch });
    const result = await client.checkServiceProviderAvailability({
      subscriptionId: "sub",
      body: { peeringServiceLocation: "state1", peeringServiceProvider: "provider1" },
    });
    expect(result).toBe("Available");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      peeringServiceLocation: "state1",
      peeringServiceProvider: "provider1",
    });
  });

  test("legacyPeeringsList forwards required query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [PEERING] }));
    const client = new PeeringClient({ fetch });
    const result = await client.legacyPeeringsList({
      subscriptionId: "sub",
      peeringLocation: "Seattle",
      kind: "Exchange",
    });
    expect(result.value?.[0]?.name).toBe("peeringName");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("peeringLocation")).toBe("Seattle");
    expect(url.searchParams.get("kind")).toBe("Exchange");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PEER_ASN)
    );
    const client = new PeeringClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.peerAsnsGet({ subscriptionId: "s", peerAsnName: "n" })).resolves.toEqual(PEER_ASN);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new PeeringClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "400", message: "bad request" }, 400));
    const client = new PeeringClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PeeringClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new PeeringClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Peering/operations")).toThrow("Unsupported protocol");
    expect(() => client.peerAsnsGet({ subscriptionId: "", peerAsnName: "n" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new PeeringClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(26);
    expect(new Set(keys).size).toBe(26);
    expect(keys).toContain("GET /providers/Microsoft.Peering/operations");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Peering/peerings/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new PeeringClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("peerings_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new PeeringClient({ fetch }));
    const invalid = await server.callTool("peerings_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("peerings_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      peeringName: "p",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("peer_asns_get returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new PeeringClient({ fetch: mockFetch(() => json(PEER_ASN)).fetch }));
    const ok = await server.callTool("peer_asns_get", { subscriptionId: "sub", peerAsnName: "peerAsnName" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(PEER_ASN));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(26);
  });

  test("peer_asns_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new PeeringClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "peer_asns_delete");
    if (!tool) {
      throw new Error("peer_asns_delete tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", peerAsnName: "peerAsnName" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
