import { describe, expect, test } from "bun:test";
import {
  AnalyticsHubClient,
  ApiError,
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

const LISTING_NAME = "projects/p/locations/US/dataExchanges/123/listings/456";
const PARENT = "projects/p/locations/US/dataExchanges/123";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "DELETE /v1beta1/{name}",
      "GET /v1beta1/{name}",
      "PATCH /v1beta1/{name}",
      "POST /v1beta1/{name}:subscribe",
      "GET /v1beta1/{organization}/dataExchanges",
      "GET /v1beta1/{parent}/dataExchanges",
      "POST /v1beta1/{parent}/dataExchanges",
      "GET /v1beta1/{parent}/listings",
      "POST /v1beta1/{parent}/listings",
      "POST /v1beta1/{resource}:getIamPolicy",
      "POST /v1beta1/{resource}:setIamPolicy",
      "POST /v1beta1/{resource}:testIamPermissions",
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(12);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("AnalyticsHubClient", () => {
  test("getListing builds the resource path and decodes the listing", async () => {
    const payload = { name: LISTING_NAME, displayName: "Sample" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new AnalyticsHubClient({ fetch });
    const listing = await client.getListing(LISTING_NAME, { prettyPrint: true });
    expect(listing).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://analyticshub.googleapis.com");
    expect(url.pathname).toBe(`/v1beta1/${LISTING_NAME}`);
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deleteListing issues a DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = createClient({ fetch });
    const result = await client.deleteListing(LISTING_NAME);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta1/${LISTING_NAME}`);
  });

  test("patchListing sends the JSON body and the updateMask query", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: LISTING_NAME, displayName: "New" }));
    const client = new AnalyticsHubClient({ fetch });
    const updated = await client.patchListing(
      LISTING_NAME,
      { displayName: "New" },
      { updateMask: "displayName" }
    );
    expect(updated.displayName).toBe("New");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "New" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("displayName");
  });

  test("listDataExchanges forwards pageSize and pageToken", async () => {
    const payload = { dataExchanges: [{ displayName: "Ex" }], nextPageToken: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new AnalyticsHubClient({ fetch });
    const page = await client.listDataExchanges(PARENT, { pageSize: 10, pageToken: "tok" });
    expect(page.nextPageToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta1/${PARENT}/dataExchanges`);
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("tok");
  });

  test("createDataExchange posts the body with dataExchangeId and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/locations/US/dataExchanges/1" }));
    const client = new AnalyticsHubClient({ fetch, baseUrl: "https://example.test/api/" });
    const created = await client.createDataExchange(
      "projects/p/locations/US",
      { displayName: "Exchange" },
      { dataExchangeId: "ex-1" }
    );
    expect(created.name).toBe("projects/p/locations/US/dataExchanges/1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1beta1/projects/p/locations/US/dataExchanges");
    expect(url.searchParams.get("dataExchangeId")).toBe("ex-1");
    expect(calls[0]?.method).toBe("POST");
  });

  test("subscribeListing posts to the :subscribe verb suffix", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AnalyticsHubClient({ fetch });
    await client.subscribeListing(LISTING_NAME, {
      destinationDataset: {
        datasetReference: { datasetId: "ds", projectId: "proj" },
        location: "US",
      },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta1/${LISTING_NAME}:subscribe`);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      destinationDataset: { datasetReference: { datasetId: "ds", projectId: "proj" }, location: "US" },
    });
  });

  test("IAM helpers hit the :getIamPolicy, :setIamPolicy and :testIamPermissions verbs", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith(":getIamPolicy")) return json({ version: 3, etag: "abc" });
      if (url.pathname.endsWith(":setIamPolicy")) return json({ version: 3, bindings: [] });
      return json({ permissions: ["analyticshub.listings.get"] });
    });
    const client = new AnalyticsHubClient({ fetch });
    const resource = "projects/p/locations/US/dataExchanges/123/listings/456";
    const policy = await client.getIamPolicy(resource, { options: { requestedPolicyVersion: 3 } });
    expect(policy.etag).toBe("abc");
    await client.setIamPolicy(resource, { policy: { version: 3 } });
    const perms = await client.testIamPermissions(resource, {
      permissions: ["analyticshub.listings.get"],
    });
    expect(perms.permissions).toEqual(["analyticshub.listings.get"]);
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      `/v1beta1/${resource}:getIamPolicy`,
      `/v1beta1/${resource}:setIamPolicy`,
      `/v1beta1/${resource}:testIamPermissions`,
    ]);
  });

  test("omits undefined query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ listings: [] }));
    const client = new AnalyticsHubClient({ fetch });
    await client.listListings(PARENT, { pageSize: undefined, pageToken: undefined, key: undefined });
    expect([...new URL(calls[0]?.url ?? "").searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: LISTING_NAME })
    );
    const client = new AnalyticsHubClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getListing(LISTING_NAME)).resolves.toEqual({ name: LISTING_NAME });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new AnalyticsHubClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listListings(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 400, message: "bad" } }, 400));
    const client = new AnalyticsHubClient({ fetch, maxRetries: 3 });
    await expect(client.getListing(LISTING_NAME)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AnalyticsHubClient({ fetch, maxRetries: 0 });
    await expect(client.listListings(PARENT)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AnalyticsHubClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listListings(PARENT, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and cross-origin escapes", () => {
    const client = new AnalyticsHubClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta1/{name}", { name: LISTING_NAME })).toThrow("Unsupported protocol");
    const dotSegments = new AnalyticsHubClient({ baseUrl: "https://analyticshub.googleapis.com" });
    expect(() => dotSegments.buildUrl("/v1beta1/{name}", { name: "projects/../../evil" })).toThrow(
      "Unsafe path segment"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new AnalyticsHubClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listListings(PARENT)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("sends the Authorization header from getAccessToken", async () => {
    const { fetch, calls } = mockFetch(() => json({ listings: [] }));
    const client = new AnalyticsHubClient({ fetch, getAccessToken: () => "Bearer tok-1" });
    await client.listListings(PARENT);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(MCP_TOOLS).toHaveLength(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_listing handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: LISTING_NAME, displayName: "Sample" }));
    const tools = createMcpTools(new AnalyticsHubClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_listing");
    if (!tool) {
      throw new Error("get_listing tool missing");
    }
    const result = await tool.handler({ name: LISTING_NAME });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      name: LISTING_NAME,
      displayName: "Sample",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta1/${LISTING_NAME}`);
  });

  test("list_listings handler validates input and forwards paging", async () => {
    const { fetch, calls } = mockFetch(() => json({ listings: [], nextPageToken: "n2" }));
    const server = createMcpServer(new AnalyticsHubClient({ fetch }));
    const invalid = await server.callTool("list_listings", { parent: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("list_listings", { parent: PARENT, pageSize: 5, pageToken: "p1" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("p1");
  });

  test("set_iam_policy handler posts the policy body", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, etag: "x" }));
    const server = createMcpServer(new AnalyticsHubClient({ fetch }));
    const result = await server.callTool("set_iam_policy", {
      resource: LISTING_NAME,
      policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@b.c"] }] },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@b.c"] }] },
    });
  });

  test("create_listing handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new AnalyticsHubClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("create_listing", {
      parent: PARENT,
      listing: { displayName: "L" },
      listingId: "l-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new AnalyticsHubClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
