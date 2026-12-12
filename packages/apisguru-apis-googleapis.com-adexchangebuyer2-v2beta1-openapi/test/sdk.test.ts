import { describe, expect, test } from "bun:test";
import {
  AdExchangeBuyerApiError,
  AdExchangeBuyerClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://adexchangebuyer.googleapis.com";

describe("AdExchangeBuyerClient", () => {
  test("defaults to the documented v2beta1 base URL", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    const client = createClient();
    expect(client.buildUrl("/v2beta1/accounts/1/clients")).toBe(`${BASE}/v2beta1/accounts/1/clients`);
    expect(client.buildUrl("//evil.example.com/x").startsWith(`${BASE}/`)).toBe(true);
  });

  test("substitutes path parameters and appends query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ clients: [], nextPageToken: "t2" }));
    const client = createClient({ fetch, headers: { "X-Goog-Api-Key": "test-key" } });

    const res = await client.accountsClientsList({
      accountId: "123",
      pageSize: 10,
      pageToken: "t1",
      partnerClientId: "pc1",
    });

    expect(res.nextPageToken).toBe("t2");
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    const url = new URL(call.url);
    expect(url.origin + url.pathname).toBe(`${BASE}/v2beta1/accounts/123/clients`);
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("t1");
    expect(url.searchParams.get("partnerClientId")).toBe("pc1");
    expect(call.method).toBe("GET");
    expect(call.headers.get("X-Goog-Api-Key")).toBe("test-key");
    expect(call.body).toBeUndefined();
  });

  test("posts JSON bodies for write operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ proposalId: "P1", proposalState: "PROPOSED" }));
    const client = createClient({ fetch });

    const res = await client.accountsProposalsCreate(
      { accountId: "123" },
      { displayName: "My proposal", proposalRevision: "4" }
    );

    expect(res.proposalId).toBe("P1");
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/v2beta1/accounts/123/proposals`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.displayName).toBe("My proposal");
    expect(sent.proposalRevision).toBe("4");
  });

  test("keeps slash separators in resource names and rejects dot segments", () => {
    const client = new AdExchangeBuyerClient();

    expect(
      client.resolveUrl("/v2beta1/{name}", ["name"], { name: "bidders/9/filterSets/abc" }).toString()
    ).toBe(`${BASE}/v2beta1/bidders/9/filterSets/abc`);
    expect(() =>
      client.resolveUrl("/v2beta1/{name}", ["name"], { name: "bidders/../filterSets" })
    ).toThrow(/Invalid path parameter segment/);
    expect(() =>
      client.resolveUrl("/v2beta1/{name}", ["name"], { name: "bidders/./filterSets" })
    ).toThrow(/Invalid path parameter segment/);
    expect(
      client.resolveUrl("/v2beta1/{name}", ["name"], { name: "bidders/9/filterSets/a b" }).toString()
    ).toBe(`${BASE}/v2beta1/bidders/9/filterSets/a%20b`);
  });

  test("requires every path parameter", () => {
    const client = new AdExchangeBuyerClient();
    expect(() =>
      client.resolveUrl("/v2beta1/accounts/{accountId}/clients", ["accountId"], {})
    ).toThrow(/Missing path parameter/);
  });

  test("retries on 503 and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("upstream unavailable", { status: 503 });
      }
      return json({ name: "fs1" });
    });
    const client = createClient({ fetch, maxRetries: 2 });

    const res = await client.buyersFilterSetsGet({ name: "bidders/1/filterSets/fs1" });

    expect(res.name).toBe("fs1");
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After while backing off on 429", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ proposals: [] });
    });
    const client = createClient({ fetch, maxRetries: 1 });

    const res = await client.accountsProposalsList({ accountId: "1" });

    expect(res.proposals).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws AdExchangeBuyerApiError with body on non-retryable 404", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: 404, message: "Not found", status: "NOT_FOUND" } }, 404)
    );
    const client = createClient({ fetch });

    let caught: unknown;
    try {
      await client.accountsProductsGet({ accountId: "1", productId: "missing" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AdExchangeBuyerApiError);
    const apiError = caught as AdExchangeBuyerApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Not found");
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 502 beyond maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = createClient({ fetch, maxRetries: 1 });

    await expect(
      client.accountsClientsGet({ accountId: "1", clientAccountId: "2" })
    ).rejects.toBeInstanceOf(AdExchangeBuyerApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts the request when the timeout elapses", async () => {
    const never = (): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        setTimeout(() => reject(new Error("aborted")), 5);
      });
    const { fetch } = mockFetch(never);
    const client = createClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.accountsCreativesGet({ accountId: "1", creativeId: "2" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = createClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.accountsPublisherProfilesList({ accountId: "1" })).rejects.toThrow();
  });

  test("returns undefined for empty response bodies", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = createClient({ fetch });

    const res = await client.buyersFilterSetsDelete({ name: "bidders/1/filterSets/fs1" });

    expect(res).toBeUndefined();
  });

  test("keeps a non-JSON error body as text", async () => {
    const { fetch } = mockFetch(() => new Response("upstream exploded", { status: 400 }));
    const client = createClient({ fetch });

    const err = await client.buyersFilterSetsGet({ name: "bidders/1/filterSets/fs1" }).catch(
      (e: unknown) => e
    );

    expect(err).toBeInstanceOf(AdExchangeBuyerApiError);
    expect((err as AdExchangeBuyerApiError).body).toBe("upstream exploded");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 50 unique operations covering every spec path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(50);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(50);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST", "PUT", "DELETE"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    const names = new Set(MCP_TOOLS.map((t) => t.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    const listClients = findTool("accounts_clients_list");
    expect(listClients).toBeDefined();
    expect(listClients?.inputSchema.safeParse({}).success).toBe(false);
    expect(listClients?.inputSchema.safeParse({ accountId: "1", pageSize: 5 }).success).toBe(true);
    expect(findTool("buyers_filterSets_get")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("accounts_creatives_dealAssociations_add")?.inputSchema.safeParse({
        accountId: "1",
        creativeId: "2",
        body: {},
      }).success
    ).toBe(true);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("numeric path parameters are typed by the generated schema", () => {
    const tool = findTool("buyers_filterSets_filteredBids_creatives_list");
    expect(tool?.inputSchema.safeParse({ filterSetName: "bidders/1/filterSets/fs" }).success).toBe(
      false
    );
    expect(
      tool?.inputSchema.safeParse({ filterSetName: "bidders/1/filterSets/fs", creativeStatusId: 7 })
        .success
    ).toBe(true);
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ filterSets: [], nextPageToken: "" }));
    const client = new AdExchangeBuyerClient({ fetch });

    const res = await callTool(
      "buyers_filterSets_list",
      { ownerName: "bidders/9", pageSize: 25 },
      client
    );

    expect((res as JsonObject).filterSets).toEqual([]);
    const call = calls[0] as RecordedCall;
    expect(call.url).toContain(`${BASE}/v2beta1/bidders/9/filterSets`);
    expect(call.url).toContain("pageSize=25");
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AdExchangeBuyerClient({ fetch });

    await expect(callTool("accounts_clients_create", { accountId: "1" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("optional bodies default to an empty JSON object", async () => {
    const { fetch, calls } = mockFetch(() => json({ proposalId: "P1" }));
    const client = new AdExchangeBuyerClient({ fetch });

    await callTool(
      "accounts_proposals_completeSetup",
      { accountId: "1", proposalId: "P1" },
      client
    );

    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/v2beta1/accounts/1/proposals/P1:completeSetup`);
    expect(call.body).toBe("{}");
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
