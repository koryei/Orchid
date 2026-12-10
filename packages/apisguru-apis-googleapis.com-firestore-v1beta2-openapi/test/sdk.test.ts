import { describe, expect, test } from "bun:test";
import { ApiError, FirestoreAdminClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  MCP_TOOLS,
  CreateIndexInput,
  ListIndexesInput,
  PatchFieldInput,
  createCreateIndexTool,
  createDeleteIndexTool,
  createExportDocumentsTool,
  createGetIndexTool,
  createImportDocumentsTool,
  createListFieldsTool,
  createListIndexesTool,
  createPatchFieldTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const DB = "projects/demo/databases/(default)";
const INDEX_NAME = `${DB}/collectionGroups/orders/indexes/abc123`;
const GROUP = `${DB}/collectionGroups/orders`;

const SAMPLE_INDEX = {
  name: INDEX_NAME,
  queryScope: "COLLECTION" as const,
  state: "READY" as const,
  fields: [
    { fieldPath: "customer", order: "ASCENDING" as const },
    { fieldPath: "__name__", order: "ASCENDING" as const },
  ],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: { message: "unexpected call" } }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest parity", () => {
  test("SDK_ENDPOINTS lists every Firestore v1beta2 operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(SDK_ENDPOINTS.length).toBe(8);
    expect(new Set(keys).size).toBe(8);
    expect(keys).toContain("DELETE /v1beta2/{name}");
    expect(keys).toContain("GET /v1beta2/{name}");
    expect(keys).toContain("PATCH /v1beta2/{name}");
    expect(keys).toContain("POST /v1beta2/{name}:exportDocuments");
    expect(keys).toContain("POST /v1beta2/{name}:importDocuments");
    expect(keys).toContain("GET /v1beta2/{parent}/fields");
    expect(keys).toContain("GET /v1beta2/{parent}/indexes");
    expect(keys).toContain("POST /v1beta2/{parent}/indexes");
  });

  test("MCP_TOOLS covers the same endpoint set as SDK_ENDPOINTS with schemas and handlers", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(mcpKeys.size).toBe(sdkKeys.size);
    for (const key of sdkKeys) {
      expect(mcpKeys.has(key)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.operationId.startsWith("firestore.")).toBe(true);
    }
    expect(findTool("firestore_list_indexes")?.path).toBe("/v1beta2/{parent}/indexes");
  });
});

describe("FirestoreAdminClient", () => {
  test("GET /v1beta2/{name} encodes the resource name and parses the index", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_INDEX)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "ya29.token" });
    const result = await client.getIndex(INDEX_NAME, { key: "api-key", prettyPrint: true });

    expect(result.state).toBe("READY");
    expect(result.fields?.length).toBe(2);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://firestore.googleapis.com");
    expect(url.pathname).toBe(`/v1beta2/${DB}/collectionGroups/orders/indexes/abc123`);
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("DELETE /v1beta2/{name} sends a DELETE and returns an empty object body", async () => {
    const mock = makeFetch([new Response("", { status: 200 })]);
    const client = new FirestoreAdminClient({ fetch: mock.fetch });
    const result = await client.deleteIndex(INDEX_NAME);

    expect(result).toEqual({});
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[0]?.body).toBeUndefined();
  });

  test("PATCH /v1beta2/{name} sends the field body with the update mask", async () => {
    const mock = makeFetch([jsonResponse({ name: "operations/1", done: false })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.patchField(
      `${GROUP}/fields/customer`,
      { name: `${GROUP}/fields/customer`, indexConfig: { indexes: [SAMPLE_INDEX] } },
      { updateMask: "index_config" },
    );

    expect(result.done).toBe(false);
    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    const url = new URL(call?.url ?? "");
    expect(url.searchParams.get("updateMask")).toBe("index_config");
    const body = JSON.parse(call?.body ?? "{}");
    expect(body.indexConfig.indexes[0].name).toBe(INDEX_NAME);
  });

  test("POST export and import document operations send their request bodies", async () => {
    const mock = makeFetch([
      jsonResponse({ name: "operations/export", done: false }),
      jsonResponse({ name: "operations/import", done: true }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const exported = await client.exportDocuments(DB, { outputUriPrefix: "gs://bucket/export" });
    const imported = await client.importDocuments(DB, { inputUriPrefix: "gs://bucket/export" });

    expect(exported.name).toBe("operations/export");
    expect(imported.done).toBe(true);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`/v1beta2/${DB}:exportDocuments`);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").outputUriPrefix).toBe("gs://bucket/export");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(`/v1beta2/${DB}:importDocuments`);
    expect(JSON.parse(mock.calls[1]?.body ?? "{}").inputUriPrefix).toBe("gs://bucket/export");
  });

  test("GET list endpoints forward filter, pageSize and pageToken", async () => {
    const mock = makeFetch([
      jsonResponse({ indexes: [SAMPLE_INDEX], nextPageToken: "next" }),
      jsonResponse({ fields: [{ name: `${GROUP}/fields/customer` }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const indexes = await client.listIndexes(GROUP, { filter: "query_scope:COLLECTION", pageSize: 25, pageToken: "p1" });
    const fields = await client.listFields(GROUP);

    expect(indexes.nextPageToken).toBe("next");
    expect(fields.fields?.[0]?.name).toBe(`${GROUP}/fields/customer`);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta2/${GROUP}/indexes`);
    expect(url.searchParams.get("filter")).toBe("query_scope:COLLECTION");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("p1");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(`/v1beta2/${GROUP}/fields`);
  });

  test("POST /v1beta2/{parent}/indexes sends the composite index definition", async () => {
    const mock = makeFetch([jsonResponse({ name: "operations/create", done: false })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createIndex(GROUP, SAMPLE_INDEX);

    expect(result.name).toBe("operations/create");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").queryScope).toBe("COLLECTION");
  });

  test("retries 429 with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: { code: 429 } }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_INDEX),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getIndex(INDEX_NAME);

    expect(result.name).toBe(INDEX_NAME);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 up to maxRetries then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ indexes: [] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listIndexes(GROUP);

    expect(result.indexes).toEqual([]);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: 404 } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getIndex(INDEX_NAME)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a successful response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listIndexes(GROUP)).rejects.toBeInstanceOf(ApiError);
  });

  test("blocks path traversal segments before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_INDEX)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getIndex("projects/demo/../../secrets")).rejects.toThrow("Unsafe path parameter segment blocked");
    await expect(client.getIndex("")).rejects.toThrow("Path parameter must be a non-empty string");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks CRLF injection in configured headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_INDEX)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });

    await expect(client.getIndex(INDEX_NAME)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("honours an aborted signal", async () => {
    const controller = new AbortController();
    const fetchImpl = async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      controller.abort();
      const signal = init?.signal;
      if (signal?.aborted) {
        throw new DOMException("The operation was aborted.", "AbortError");
      }
      return jsonResponse(SAMPLE_INDEX);
    };
    const client = createClient({ fetch: fetchImpl as typeof globalThis.fetch, maxRetries: 0 });

    await expect(client.getIndex(INDEX_NAME, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP tool handlers", () => {
  test("every MCP tool handler issues the matching HTTP request", async () => {
    const mock = makeFetch([
      jsonResponse({}),
      jsonResponse(SAMPLE_INDEX),
      jsonResponse({ name: "operations/patch", done: false }),
      jsonResponse({ name: "operations/export", done: false }),
      jsonResponse({ name: "operations/import", done: false }),
      jsonResponse({ fields: [], nextPageToken: "" }),
      jsonResponse({ indexes: [SAMPLE_INDEX] }),
      jsonResponse({ name: "operations/create", done: false }),
    ]);
    const options = { fetch: mock.fetch };

    const deleteTool = createDeleteIndexTool(options);
    const getTool = createGetIndexTool(options);
    const patchTool = createPatchFieldTool(options);
    const exportTool = createExportDocumentsTool(options);
    const importTool = createImportDocumentsTool(options);
    const listFieldsTool = createListFieldsTool(options);
    const listIndexesTool = createListIndexesTool(options);
    const createTool = createCreateIndexTool(options);

    const deleteInput = deleteTool.inputSchema.parse({ name: INDEX_NAME });
    expect(await deleteTool.handler(deleteInput)).toEqual({});

    const getInput = getTool.inputSchema.parse({ name: INDEX_NAME });
    expect((await getTool.handler(getInput)).name).toBe(INDEX_NAME);

    const patchInput = patchTool.inputSchema.parse({
      name: `${GROUP}/fields/customer`,
      updateMask: "index_config",
      field: { indexConfig: { indexes: [SAMPLE_INDEX] } },
    });
    expect((await patchTool.handler(patchInput)).name).toBe("operations/patch");

    const exportInput = exportTool.inputSchema.parse({ name: DB, collectionIds: ["orders"] });
    expect((await exportTool.handler(exportInput)).name).toBe("operations/export");

    const importInput = importTool.inputSchema.parse({ name: DB, inputUriPrefix: "gs://bucket/x" });
    expect((await importTool.handler(importInput)).name).toBe("operations/import");

    const listFieldsInput = listFieldsTool.inputSchema.parse({ parent: GROUP, pageSize: 5 });
    expect(await listFieldsTool.handler(listFieldsInput)).toEqual({ fields: [], nextPageToken: "" });

    const listIndexesInput = listIndexesTool.inputSchema.parse({ parent: GROUP });
    expect((await listIndexesTool.handler(listIndexesInput)).indexes?.length).toBe(1);

    const createInput = createTool.inputSchema.parse({ parent: GROUP, index: SAMPLE_INDEX });
    expect((await createTool.handler(createInput)).name).toBe("operations/create");

    expect(mock.calls.map((c) => c.method)).toEqual(["DELETE", "GET", "PATCH", "POST", "POST", "GET", "GET", "POST"]);
  });

  test("schemas reject empty required values and unknown properties", () => {
    expect(ListIndexesInput.safeParse({ parent: "" }).success).toBe(false);
    expect(ListIndexesInput.safeParse({ parent: GROUP, unexpected: true }).success).toBe(false);
    expect(PatchFieldInput.safeParse({ name: INDEX_NAME }).success).toBe(false);
    expect(CreateIndexInput.safeParse({ parent: GROUP, index: { queryScope: "NOPE" } }).success).toBe(false);
    expect(CreateIndexInput.safeParse({ parent: GROUP, index: { queryScope: "COLLECTION_GROUP" } }).success).toBe(true);
  });
});
