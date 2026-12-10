import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApiVersionSetContract,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg1";
const SERVICE = "apimService1";
const VS = "vs1";

const COLLECTION_TPL =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/api-version-sets";
const ITEM_TPL = `${COLLECTION_TPL}/{versionSetId}`;

const COLLECTION = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/api-version-sets`;
const ITEM = `${COLLECTION}/${VS}`;

const SCOPE = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };

const CONTRACT: ApiVersionSetContract = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}/api-version-sets/${VS}`,
  name: VS,
  type: "Microsoft.ApiManagement/service/api-version-sets",
  properties: { displayName: "Version Set 1", versioningScheme: "Segment", description: "Version configuration" },
};

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

describe("SDK endpoint manifest", () => {
  test("covers all 6 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COLLECTION_TPL}`,
      `DELETE ${ITEM_TPL}`,
      `GET ${ITEM_TPL}`,
      `HEAD ${ITEM_TPL}`,
      `PATCH ${ITEM_TPL}`,
      `PUT ${ITEM_TPL}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.method)).size).toBe(5);
  });
});

describe("OrchidClient", () => {
  test("listByService builds the collection URL with paging, filter and api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [CONTRACT], nextLink: "" }));
    const client = new OrchidClient({ fetch, token: "token-123" });
    const result = await client.listByService({ ...SCOPE, filter: "displayName eq 'api set 1'", top: 10, skip: 5 });

    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(call?.headers.get("Accept")).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(COLLECTION);
    expect(url.searchParams.get("$filter")).toBe("displayName eq 'api set 1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  test("get returns the contract and uses the async token provider", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTRACT, 200, { ETag: '"etag-1"' }));
    const client = createClient({ fetch, token: async () => "async-token" });
    const result = await client.get({ ...SCOPE, versionSetId: VS });

    expect(result).toEqual(CONTRACT);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer async-token");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM);
  });

  test("getEntityTag issues a HEAD request and surfaces the ETag and status", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "W/\"v2\"" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.getEntityTag({ ...SCOPE, versionSetId: VS, apiVersion: "2021-01-01" });

    expect(result).toEqual({ etag: "W/\"v2\"", status: 200 });
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2021-01-01");
  });

  test("delete sends If-Match and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.delete({ ...SCOPE, versionSetId: VS, ifMatch: "*" })).resolves.toBeUndefined();

    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("update PATCHes the JSON body with the conditional ETag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.update({
      ...SCOPE,
      versionSetId: VS,
      ifMatch: '"etag-1"',
      body: { properties: { displayName: "renamed", versioningScheme: "Header" } },
    });

    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe('"etag-1"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { displayName: "renamed", versioningScheme: "Header" },
    });
  });

  test("createOrUpdate PUTs the contract and omits If-Match when not supplied", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTRACT, 201, { ETag: '"new"' }));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdate({
      ...SCOPE,
      versionSetId: VS,
      body: { properties: { displayName: "Version Set 1", versioningScheme: "Query" } },
    });

    expect(created).toEqual(CONTRACT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.versioningScheme).toBe("Query");
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json(CONTRACT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get({ ...SCOPE, versionSetId: VS })).resolves.toEqual(CONTRACT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError with the parsed body once exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get({ ...SCOPE, versionSetId: VS }).catch((err: unknown) => err);

    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ResourceNotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get({ ...SCOPE, versionSetId: VS })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.get({ ...SCOPE, versionSetId: VS })).rejects.toThrow("Malformed JSON response");
  });

  test("encodes path parameters and rejects missing ones", () => {
    const client = new OrchidClient({});
    const url = client.buildUrl(ITEM_TPL, {
      subscriptionId: SUB,
      resourceGroupName: "rg 1",
      serviceName: SERVICE,
      versionSetId: VS,
    });
    expect(url.pathname).toContain("/resourceGroups/rg%201/");
    expect(() => client.buildUrl(ITEM_TPL, SCOPE)).toThrow("Missing required path parameter: versionSetId");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/any", {})).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COLLECTION_TPL}`,
      `DELETE ${ITEM_TPL}`,
      `GET ${ITEM_TPL}`,
      `HEAD ${ITEM_TPL}`,
      `PATCH ${ITEM_TPL}`,
      `PUT ${ITEM_TPL}`,
    ]);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(entry.description.length).toBeGreaterThan(10);
    }
  });

  test("list tool handler executes the SDK call and serialises the result", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [CONTRACT] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const listTool = tools.find((entry) => entry.name === "list_api_version_sets");
    if (!listTool) {
      throw new Error("list_api_version_sets tool missing");
    }
    const result = await listTool.handler({ ...SCOPE, top: 1 });

    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("handlers reject invalid input before performing a request", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTRACT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_api_version_set", { ...SCOPE, versionSetId: "bad*id" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("handlers report HTTP failures as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "AuthorizationFailed" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("get_api_version_set", { ...SCOPE, versionSetId: VS });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("write tools confirm success and unknown tools return an error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));

    const deleted = await server.callTool("delete_api_version_set", { ...SCOPE, versionSetId: VS, ifMatch: "*" });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("{\"deleted\":true}");

    const updated = await server.callTool("update_api_version_set", {
      ...SCOPE,
      versionSetId: VS,
      ifMatch: "*",
      body: { properties: { displayName: "renamed" } },
    });
    expect(updated.content[0]?.text).toBe("{\"updated\":true}");

    const missing = await server.callTool("does_not_exist", {});
    expect(missing.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "PATCH"]);
  });
});
