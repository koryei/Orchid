import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AuthorizedBuyersMarketplaceClient,
  SDK_ENDPOINTS,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface StubResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function stubFetch(responses: readonly StubResponse[]): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input : new URL(typeof input === "string" ? input : input.url);
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const stub = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(stub.body ?? "", {
      status: stub.status ?? 200,
      headers: { "Content-Type": "application/json", ...(stub.headers ?? {}) },
    });
  };
  return { fetch: fetchImpl, calls };
}

function makeClient(responses: readonly StubResponse[]): {
  client: AuthorizedBuyersMarketplaceClient;
  calls: Recorded[];
} {
  const { fetch, calls } = stubFetch(responses);
  return { client: new AuthorizedBuyersMarketplaceClient({ fetch, maxRetries: 0 }), calls };
}

describe("SDK client", () => {
  test("SDK_ENDPOINTS covers all 27 OpenAPI operations without duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(27);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(27);
    expect(keys).toContain("POST /v1/{auctionPackage}:subscribeClients");
    expect(keys).toContain("GET /v1/{parent}/publisherProfiles");
    expect(keys).toContain("PATCH /v1/{name}");
  });

  test("buildUrl expands path parameters, encodes them and applies query params", () => {
    const { client } = makeClient([]);
    const url = client.buildUrl("/v1/{name}", { name: "buyers/1/clients/2" }, { pageSize: 10, pageToken: undefined });
    expect(url.origin).toBe("https://authorizedbuyersmarketplace.googleapis.com");
    expect(url.pathname).toBe("/v1/buyers%2F1%2Fclients%2F2");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("buildUrl rejects missing path parameters", () => {
    const { client } = makeClient([]);
    expect(() => client.buildUrl("/v1/{name}")).toThrow("Missing path parameter: name");
  });

  test("listClients issues GET with pagination and filter query parameters", async () => {
    const { client, calls } = makeClient([
      { body: JSON.stringify({ clients: [{ name: "buyers/1/clients/2" }], nextPageToken: "next" }) },
    ]);
    const page = await client.listClients("buyers/1", { pageSize: 5, pageToken: "abc", filter: 'partnerClientId = "9"' });
    expect(page.nextPageToken).toBe("next");
    expect(page.clients?.[0]?.name).toBe("buyers/1/clients/2");
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.pathname).toBe("/v1/buyers%2F1/clients");
    expect(call?.url.searchParams.get("pageSize")).toBe("5");
    expect(call?.url.searchParams.get("pageToken")).toBe("abc");
    expect(call?.url.searchParams.get("filter")).toBe('partnerClientId = "9"');
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("createClient posts a JSON body with content type", async () => {
    const { client, calls } = makeClient([{ body: JSON.stringify({ name: "buyers/1/clients/2" }) }]);
    const created = await client.createClient("buyers/1", { displayName: "Acme", role: "CLIENT_DEAL_VIEWER" });
    expect(created.name).toBe("buyers/1/clients/2");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "Acme", role: "CLIENT_DEAL_VIEWER" });
  });

  test("patchDeal sends PATCH with updateMask", async () => {
    const { client, calls } = makeClient([{ body: JSON.stringify({ name: "buyers/1/proposals/2/deals/3" }) }]);
    const deal = await client.patchDeal(
      "buyers/1/proposals/2/deals/3",
      { name: "buyers/1/proposals/2/deals/3", flightStartTime: "2025-01-01T00:00:00Z" },
      { updateMask: "flightStartTime" }
    );
    expect(deal.name).toBe("buyers/1/proposals/2/deals/3");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.searchParams.get("updateMask")).toBe("flightStartTime");
  });

  test("deleteClientUser returns an empty payload for 200 responses", async () => {
    const { client, calls } = makeClient([{ body: "{}" }]);
    const result = await client.deleteClientUser("buyers/1/clients/2/users/3");
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("request retries a 429 response and honours Retry-After", async () => {
    const { fetch, calls } = stubFetch([
      { status: 429, headers: { "Retry-After": "0" }, body: JSON.stringify({ error: "rate limited" }) },
      { status: 200, body: JSON.stringify({ proposals: [] }) },
    ]);
    const client = new AuthorizedBuyersMarketplaceClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const page = await client.listProposals("buyers/1");
    expect(page.proposals).toEqual([]);
    expect(calls.length).toBe(2);
  });

  test("request throws ApiError on non-retryable failures", async () => {
    const { client } = makeClient([{ status: 404, body: JSON.stringify({ error: "missing" }) }]);
    const error = await client.getPublisherProfile("buyers/1/publisherProfiles/2").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
  });
});

describe("MCP server", () => {
  test("MCP_TOOLS exposes 27 tools each with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(27);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.path.startsWith("/v1/")).toBe(true);
    }
  });

  test("MCP_TOOLS paths and methods match SDK_ENDPOINTS exactly", () => {
    const sdk = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const mcp = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(mcp.size).toBe(sdk.size);
    for (const key of sdk) {
      expect(mcp.has(key)).toBe(true);
    }
  });

  test("tool handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = stubFetch([{ body: JSON.stringify({ name: "buyers/1/auctionPackages/2" }) }]);
    const client = new AuthorizedBuyersMarketplaceClient({ fetch, maxRetries: 0 });
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.name === "buyers_auction_packages_subscribe_clients");
    expect(tool).toBeDefined();
    const result = await tool?.handler({
      auctionPackage: "buyers/1/auctionPackages/2",
      body: { clients: ["buyers/1/clients/3"] },
    });
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toContain("auctionPackages/2");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ clients: ["buyers/1/clients/3"] });
    expect(MCP_SERVER.listTools().length).toBe(27);
  });

  test("callTool validates input with the strict Zod schema", async () => {
    const result = await MCP_SERVER.callTool("buyers_proposals_list", { unexpected: true });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.length).toBeGreaterThan(0);
  });

  test("callTool reports unknown tools as errors", async () => {
    const result = await MCP_SERVER.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });

  test("callTool surfaces API errors from the client", async () => {
    const { fetch } = stubFetch([{ status: 500, body: JSON.stringify({ error: "boom" }) }]);
    const server = createMcpServer(new AuthorizedBuyersMarketplaceClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("buyers_clients_list", { parent: "buyers/1" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("500");
  });
});
