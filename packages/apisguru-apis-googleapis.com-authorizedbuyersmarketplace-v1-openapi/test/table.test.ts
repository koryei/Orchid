import { describe, expect, test } from "bun:test";
import {
  AuthorizedBuyersMarketplaceClient,
  ENDPOINT_ROWS,
  OP_PREFIX,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface StubResponse {
  readonly status?: number;
  readonly body?: string;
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
    return new Response(stub.body ?? "{}", {
      status: stub.status ?? 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function makeClient(responses: readonly StubResponse[] = []): {
  client: AuthorizedBuyersMarketplaceClient;
  calls: Recorded[];
} {
  const { fetch, calls } = stubFetch(responses);
  return { client: new AuthorizedBuyersMarketplaceClient({ fetch, maxRetries: 0 }), calls };
}

describe("table-driven endpoint surface", () => {
  test("every row installs a callable method on the client prototype", () => {
    const client = createClient();
    const record = client as unknown as Record<string, unknown>;
    for (const row of ENDPOINT_ROWS) {
      expect(typeof record[row[3]]).toBe("function");
    }
    expect(ENDPOINT_ROWS.length).toBe(27);
  });

  test("operationIds are rebuilt from the shared prefix and the row suffix", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.startsWith(OP_PREFIX)).toBe(true);
    }
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain(`${OP_PREFIX}proposals.deals.batchUpdate`);
  });

  test("sendRfp posts the RFP body to the buyer-scoped action path", async () => {
    const { client, calls } = makeClient([{ body: JSON.stringify({ name: "buyers/1/proposals/9" }) }]);
    const proposal = await client.sendRfp("buyers/1", { displayName: "Q1", flightStartTime: "2026-01-01T00:00:00Z" });
    expect(proposal.name).toBe("buyers/1/proposals/9");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe("/v1/buyers%2F1/proposals:sendRfp");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      displayName: "Q1",
      flightStartTime: "2026-01-01T00:00:00Z",
    });
  });

  test("batchUpdateDeals posts a batch of deal updates", async () => {
    const { client, calls } = makeClient([{ body: JSON.stringify({ deals: [{ name: "d/1" }] }) }]);
    const response = await client.batchUpdateDeals("buyers/1/proposals/2", {
      requests: [{ deal: { name: "d/1" }, updateMask: "displayName" }],
    });
    expect(response.deals?.[0]?.name).toBe("d/1");
    expect(calls[0]?.url.pathname).toBe("/v1/buyers%2F1%2Fproposals%2F2/deals:batchUpdate");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("listFinalizedDeals forwards filter and orderBy query parameters", async () => {
    const { client, calls } = makeClient([{ body: JSON.stringify({ finalizedDeals: [] }) }]);
    await client.listFinalizedDeals("buyers/1", { filter: "dealServingStatus=ACTIVE", orderBy: "createTime desc" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.searchParams.get("filter")).toBe("dealServingStatus=ACTIVE");
    expect(calls[0]?.url.searchParams.get("orderBy")).toBe("createTime desc");
  });

  test("createClientUser posts the user body under the parent collection", async () => {
    const { client, calls } = makeClient([{ body: JSON.stringify({ name: "buyers/1/clients/2/users/3" }) }]);
    const user = await client.createClientUser("buyers/1/clients/2", { email: "buyer@example.com" });
    expect(user.name).toBe("buyers/1/clients/2/users/3");
    expect(calls[0]?.url.pathname).toBe("/v1/buyers%2F1%2Fclients%2F2/users");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ email: "buyer@example.com" });
  });

  test("system parameters are mapped to their wire names", async () => {
    const { client, calls } = makeClient([{ body: JSON.stringify({ proposals: [] }) }]);
    await client.listProposals("buyers/1", { xgafv: "2", accessToken: "tok", prettyPrint: true, pageSize: 3 });
    const search = calls[0]?.url.searchParams;
    expect(search?.get("$.xgafv")).toBe("2");
    expect(search?.get("access_token")).toBe("tok");
    expect(search?.get("prettyPrint")).toBe("true");
    expect(search?.get("pageSize")).toBe("3");
  });

  test("an empty path parameter is rejected before any request is issued", async () => {
    const { client, calls } = makeClient();
    await expect(client.getPublisherProfile("")).rejects.toThrow("Missing path parameter: name");
    expect(calls.length).toBe(0);
  });
});

describe("MCP tool schemas derived from the table", () => {
  test("path parameters of each row become required string fields", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "buyers_proposals_send_rfp");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ buyer: "buyers/1" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ buyer: "../etc" }).success).toBe(false);
  });

  test("read-only rows accept paging but body-carrying rows accept a body", () => {
    const list = MCP_TOOLS.find((entry) => entry.name === "buyers_proposals_list");
    const create = MCP_TOOLS.find((entry) => entry.name === "buyers_clients_create");
    expect(list?.inputSchema.safeParse({ parent: "buyers/1", pageSize: 10 }).success).toBe(true);
    expect(list?.inputSchema.safeParse({ parent: "buyers/1", body: {} }).success).toBe(false);
    expect(create?.inputSchema.safeParse({ parent: "buyers/1", body: { displayName: "Acme" } }).success).toBe(true);
    expect(create?.inputSchema.safeParse({ parent: "buyers/1", body: { unknownField: 1 } }).success).toBe(false);
  });

  test("a tool handler rejects invalid input without calling the API", async () => {
    const { fetch, calls } = stubFetch([]);
    const tools = createMcpTools(new AuthorizedBuyersMarketplaceClient({ fetch, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "buyers_clients_list");
    const result = await tool?.handler({ parent: "buyers/1", pageSize: -5 });
    expect(result?.isError).toBe(true);
    expect(calls.length).toBe(0);
  });
});
