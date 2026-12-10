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

describe("SDK endpoint manifest", () => {
  test("covers all 32 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(32);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "POST",
      path: "/v1/catalog:search",
      operationId: "datacatalog.catalog.search",
    });
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("OrchidClient", () => {
  test("searchCatalog posts a JSON body to /v1/catalog:search", async () => {
    const payload = { results: [{ relativeResourceName: "projects/p/locations/l/entries/e" }], totalSize: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.searchCatalog({ query: "type=table" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://datacatalog.googleapis.com/v1/catalog:search");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ query: "type=table" });
  });

  test("lookupEntry forwards every query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "entry", type: "TABLE" }));
    const client = createClient({ fetch });
    const entry = await client.lookupEntry({ fullyQualifiedName: "bigquery:p.d.t", project: "p", location: "us" });
    expect(entry).toEqual({ name: "entry", type: "TABLE" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/entries:lookup");
    expect(url.searchParams.get("fullyQualifiedName")).toBe("bigquery:p.d.t");
    expect(url.searchParams.get("project")).toBe("p");
    expect(url.searchParams.get("location")).toBe("us");
  });

  test("getPolicyTag substitutes and encodes the {name} path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "policy tag" }));
    const client = new OrchidClient({ fetch });
    await client.getPolicyTag("projects/p/locations/us/taxonomies/1/policyTags/2", { readMask: "name" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p/locations/us/taxonomies/1/policyTags/2");
    expect(url.searchParams.get("readMask")).toBe("name");
  });

  test("deletePolicyTag sends DELETE with the force query flag", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deletePolicyTag("projects/p/locations/l/taxonomies/t/policyTags/pt", { force: true });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("force")).toBe("true");
  });

  test("patchPolicyTag sends PATCH with body and updateMask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "updated" }));
    const client = new OrchidClient({ fetch });
    await client.patchPolicyTag("projects/p/locations/l/taxonomies/t/policyTags/pt", { displayName: "SSN" }, {
      updateMask: "displayName",
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("displayName");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "SSN" });
  });

  test("exportTaxonomies repeats array query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ taxonomies: [] }));
    const client = new OrchidClient({ fetch });
    await client.exportTaxonomies("projects/p/locations/us", {
      serializedTaxonomies: true,
      taxonomies: ["projects/p/locations/us/taxonomies/1", "projects/p/locations/us/taxonomies/2"],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p/locations/us/taxonomies:export");
    expect(url.searchParams.getAll("taxonomies")).toEqual([
      "projects/p/locations/us/taxonomies/1",
      "projects/p/locations/us/taxonomies/2",
    ]);
    expect(url.searchParams.get("serializedTaxonomies")).toBe("true");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ entries: [] }));
    const client = new OrchidClient({ fetch });
    await client.listEntries("projects/p/locations/l/entryGroups/g", { pageToken: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ tags: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTags("projects/p/locations/l/entryGroups/g")).resolves.toEqual({ tags: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listTaxonomies("projects/p/locations/l").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 400 } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getIamPolicy("projects/p/locations/l/taxonomies/t")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.cancelOperation("projects/p/operations/1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.starEntry("projects/p/locations/l/entryGroups/g/entries/e", {}, { signal: controller.signal }))
      .rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/entries:lookup")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.cancelOperation("projects/p/operations/1")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("GET", "/v1/{name}", {})).rejects.toThrow('Missing path parameter "name"');
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(32);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(32);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search_catalog handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ totalSize: 0, results: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_catalog");
    if (!tool) {
      throw new Error("search_catalog tool missing");
    }
    const result = await tool.handler({ body: { query: "type=table" }, alt: "json" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"totalSize\":0,\"results\":[]}");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("alt")).toBe("json");
  });

  test("list_entries handler validates input and forwards paging", async () => {
    const { fetch, calls } = mockFetch(() => json({ entries: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_entries", { parent: "p", pageSize: "ten" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("list_entries", {
      parent: "projects/p/locations/l/entryGroups/g",
      pageSize: 5,
      pageToken: "tok",
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p/locations/l/entryGroups/g/entries");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("tok");
  });

  test("get_iam_policy handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_iam_policy", { resource: "projects/p/locations/l/taxonomies/t" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(32);
  });
});
