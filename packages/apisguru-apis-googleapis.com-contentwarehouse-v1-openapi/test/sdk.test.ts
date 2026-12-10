import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ContentWarehouseClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

const LOCATION = "projects/123/locations/us";
const PARENT = "projects/123/locations/us";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /v1/{location}:getStatus",
      "POST /v1/{location}:initialize",
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "POST /v1/{name}:delete",
      "POST /v1/{name}:get",
      "POST /v1/{name}:lock",
      "POST /v1/{name}:runPipeline",
      "POST /v1/{parent}/documentLinks",
      "GET /v1/{parent}/documentSchemas",
      "POST /v1/{parent}/documentSchemas",
      "POST /v1/{parent}/documents",
      "POST /v1/{parent}/documents:search",
      "POST /v1/{parent}/linkedSources",
      "POST /v1/{parent}/linkedTargets",
      "GET /v1/{parent}/ruleSets",
      "POST /v1/{parent}/ruleSets",
      "GET /v1/{parent}/synonymSets",
      "POST /v1/{parent}/synonymSets",
      "POST /v1/{resource}:fetchAcl",
      "POST /v1/{resource}:setAcl",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ContentWarehouseClient", () => {
  test("getProjectStatus sends a bearer token and the common query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: LOCATION, state: "ACTIVE" }));
    const client = new ContentWarehouseClient({ fetch, accessToken: "token-1", apiKey: "key-1" });
    const status = await client.getProjectStatus(LOCATION, { alt: "json", prettyPrint: true });
    expect(status.state).toBe("ACTIVE");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://contentwarehouse.googleapis.com");
    expect(url.pathname).toBe("/v1/projects/123/locations/us:getStatus");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("key")).toBe("key-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("initializeProject posts the tenant request body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-1", done: false }));
    const client = createClient({ fetch });
    const operation = await client.initializeProject(LOCATION, { projectOwner: "owner@example.com" });
    expect(operation.name).toBe("operations/op-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ projectOwner: "owner@example.com" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/123/locations/us:initialize");
  });

  test("synonym set CRUD addresses the shared /v1/{name} path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3
        ? new Response("", { status: 200 })
        : json({ name: `${LOCATION}/synonymSets/7`, context: "7" })
    );
    const client = new ContentWarehouseClient({ fetch });
    const name = `${LOCATION}/synonymSets/7`;
    await expect(client.getSynonymSet(name)).resolves.toMatchObject({ context: "7" });
    await expect(client.updateSynonymSet(name, { context: "7", synonyms: ["a"] })).resolves.toMatchObject({
      context: "7",
    });
    await expect(client.deleteSynonymSet(name)).resolves.toEqual({});
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `GET /v1/${name}`,
      `PATCH /v1/${name}`,
      `DELETE /v1/${name}`,
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ context: "7", synonyms: ["a"] });
  });

  test("document reference id and pipeline operations use the colon suffix paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(":runPipeline") ? json({ name: "operations/op-2" }) : json({ name: "doc-1" })
    );
    const client = new ContentWarehouseClient({ fetch });
    const name = `${LOCATION}/documents/referenceId/ref-1`;
    await expect(client.getDocumentByReferenceId(name, {})).resolves.toMatchObject({ name: "doc-1" });
    await expect(client.lockDocument(name, {})).resolves.toMatchObject({ name: "doc-1" });
    await expect(client.deleteDocumentByReferenceId(name, {})).resolves.toMatchObject({ name: "doc-1" });
    const pipeline = await client.runPipeline(LOCATION, { processorType: "OCR" });
    expect(pipeline.name).toBe("operations/op-2");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/v1/${name}:get`,
      `/v1/${name}:lock`,
      `/v1/${name}:delete`,
      `/v1/${LOCATION}:runPipeline`,
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("document collection endpoints hit their parent paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/documentSchemas")) return json({ documentSchemas: [{ name: "schema-1" }] });
      if (url.pathname.endsWith("/documents:search")) return json({ totalSize: 1, matchingDocuments: [{}] });
      return json({ document: { name: "doc-9" } });
    });
    const client = new ContentWarehouseClient({ fetch });
    const schemas = await client.listDocumentSchemas(PARENT, { pageSize: 5, pageToken: "t1" });
    expect(schemas.documentSchemas).toHaveLength(1);
    await expect(client.createDocumentSchema(PARENT, { displayName: "S" })).resolves.toBeDefined();
    const created = await client.createDocument(PARENT, { referenceId: "ref-9" });
    expect(created.document?.name).toBe("doc-9");
    const search = await client.searchDocuments(PARENT, { query: "invoice" });
    expect(search.totalSize).toBe(1);
    await expect(client.createDocumentLink(`${PARENT}/documents/doc-1`, {})).resolves.toBeDefined();
    await expect(client.listLinkedSources(`${PARENT}/documents/doc-1`, {})).resolves.toBeDefined();
    await expect(client.listLinkedTargets(`${PARENT}/documents/doc-1`, {})).resolves.toBeDefined();
    const listUrl = new URL(calls[0]?.url ?? "");
    expect(listUrl.searchParams.get("pageSize")).toBe("5");
    expect(listUrl.searchParams.get("pageToken")).toBe("t1");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `GET /v1/${PARENT}/documentSchemas`,
      `POST /v1/${PARENT}/documentSchemas`,
      `POST /v1/${PARENT}/documents`,
      `POST /v1/${PARENT}/documents:search`,
      `POST /v1/${PARENT}/documents/doc-1/documentLinks`,
      `POST /v1/${PARENT}/documents/doc-1/linkedSources`,
      `POST /v1/${PARENT}/documents/doc-1/linkedTargets`,
    ]);
  });

  test("rule set, synonym set and ACL endpoints decode their payloads", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith(":fetchAcl")) return json({ policy: { version: 3 } });
      if (url.pathname.endsWith(":setAcl")) return json({ policy: { version: 4 } });
      if (url.pathname.endsWith("/ruleSets")) return json({ ruleSets: [{ name: "rules/1" }] });
      return json({ name: "synonyms/1" });
    });
    const client = new ContentWarehouseClient({ fetch });
    expect((await client.listRuleSets(PARENT)).ruleSets).toHaveLength(1);
    await expect(client.createRuleSet(PARENT, { displayName: "R" })).resolves.toBeDefined();
    await expect(client.listSynonymSets(PARENT)).resolves.toBeDefined();
    await expect(client.createSynonymSet(PARENT, { context: "1" })).resolves.toBeDefined();
    const acl = await client.fetchAcl(PARENT, {});
    expect(acl.policy).toEqual({ version: 3 });
    const updated = await client.setAcl(PARENT, { policy: { version: 4 } });
    expect(updated.policy).toEqual({ version: 4 });
    expect(calls).toHaveLength(6);
  });

  test("rejects path traversal, control characters and missing parameters", async () => {
    const client = new ContentWarehouseClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getSynonymSet("projects/../../secret")).rejects.toThrow("Path traversal");
    await expect(client.getSynonymSet("")).rejects.toThrow("Empty path parameter");
    await expect(client.getSynonymSet("projects/1\nX")).rejects.toThrow("Control character");
    await expect(client.getSynonymSet("projects/1\\x")).rejects.toThrow("Backslash");
    await expect(client.getSynonymSet("projects/1?x=1")).rejects.toThrow("Query or fragment marker");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and normalizes the base path", () => {
    expect(() =>
      new ContentWarehouseClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/{name}", { name: "a" })
    ).toThrow("Unsupported protocol");
    const client = new ContentWarehouseClient({ baseUrl: "https://example.test/root/" });
    expect(client.buildUrl("/v1/{name}", { name: "projects/1" }).toString()).toBe(
      "https://example.test/root/v1/projects/1"
    );
    expect(client.buildUrl("/v1/{parent}/ruleSets", { parent: "projects/1" }, { pageSize: 3 }).toString()).toBe(
      "https://example.test/root/v1/projects/1/ruleSets?pageSize=3"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: LOCATION })
    );
    const client = new ContentWarehouseClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProjectStatus(LOCATION)).resolves.toEqual({ name: LOCATION });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ContentWarehouseClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listRuleSets(PARENT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new ContentWarehouseClient({ fetch, maxRetries: 3 });
    await expect(client.getSynonymSet(`${LOCATION}/synonymSets/1`)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("retries network failures and forwards custom headers", async () => {
    const seen: Headers[] = [];
    let attempts = 0;
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers));
      attempts += 1;
      if (attempts === 1) {
        throw new Error("socket hang up");
      }
      return json({ ruleSets: [] });
    };
    const client = new ContentWarehouseClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      baseDelayMs: 1,
    });
    await expect(client.listRuleSets(PARENT)).resolves.toEqual({ ruleSets: [] });
    expect(attempts).toBe(2);
    expect(seen.every((headers) => headers.get("X-Trace") === "abc")).toBe(true);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new ContentWarehouseClient({ fetch: fetchImpl, maxRetries: 0, timeoutMs: 5 });
    await expect(client.getProjectStatus(LOCATION)).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const client = new ContentWarehouseClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getProjectStatus(LOCATION)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_project_status handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: LOCATION, state: "ACTIVE" }));
    const tools = createMcpTools(new ContentWarehouseClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_project_status");
    if (!tool) {
      throw new Error("get_project_status tool missing");
    }
    const result = await tool.handler({ location: LOCATION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").state).toBe("ACTIVE");
  });

  test("search_documents validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new ContentWarehouseClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("search_documents", { parent: "not a name" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("search_documents", { parent: PARENT, body: { query: "x" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_document and delete_synonym_set handlers run end to end", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/documents") ? json({ document: { name: "doc-1" } }) : json({})
    );
    const server = createMcpServer(new ContentWarehouseClient({ fetch }));
    const created = await server.callTool("create_document", {
      parent: PARENT,
      body: { referenceId: "ref-1" },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").document.name).toBe("doc-1");
    const deleted = await server.callTool("delete_synonym_set", { name: `${LOCATION}/synonymSets/1` });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "DELETE"]);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new ContentWarehouseClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.tools).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-contentwarehouse-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
