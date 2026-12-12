import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

const BASE = "https://sandbox.twine.test/pub";
const WRITE_METHODS = ["POST", "PUT", "PATCH"];
const INHERITED = ["toString", "constructor", "hasOwnProperty", "valueOf"];

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function mockFetch(body = JSON.stringify({ data: { id: "x1", type: "patient" } })): {
  fetch: FetchLike;
  calls: CapturedRequest[];
} {
  const calls: CapturedRequest[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(body, { status: 200, headers: { "content-type": "application/vnd.api+json" } });
  };
  return { fetch: fetchImpl, calls };
}

/** A transport that only ever rejects, the way a real one honours an abort signal. */
const abortingFetch: FetchLike = (_input, init) =>
  new Promise<Response>((_resolve, reject) => {
    if (init?.signal?.aborted) reject(new Error("aborted"));
    else init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
  });

/** Builds the positional arguments one endpoint row needs to reach the network. */
function argsFor(method: string, path: string): unknown[] {
  const args: unknown[] = [];
  if (path.includes("{id}")) args.push("id-1");
  if (WRITE_METHODS.includes(method)) args.push({ data: { type: "patient" } });
  return args;
}

describe("table-driven dispatcher", () => {
  test("every endpoint row resolves to a callable method", () => {
    const client = createClient({ baseUrl: BASE, fetch: mockFetch().fetch });
    for (const endpoint of SDK_ENDPOINTS) {
      const method = (client as unknown as { [key: string]: unknown })[endpoint.operationId];
      expect(typeof method).toBe("function");
    }
  });

  test("every endpoint row issues a request with the row's verb and path", async () => {
    const { fetch, calls } = mockFetch();
    const client = createClient({ baseUrl: BASE, fetch });
    for (const endpoint of SDK_ENDPOINTS) {
      await client.operation(endpoint.operationId, ...argsFor(endpoint.method, endpoint.path));
    }
    expect(calls.length).toBe(SDK_ENDPOINTS.length);
    for (const [index, endpoint] of SDK_ENDPOINTS.entries()) {
      const expectedPath = endpoint.path.replace("{id}", "id-1");
      expect(calls[index]?.method).toBe(endpoint.method);
      expect(new URL(calls[index]?.url ?? "").pathname).toBe(`/pub${expectedPath}`);
    }
  });

  test("table rows are unique, well formed and never shadow inherited members", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toMatch(/^[A-Z]+$/);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId).toMatch(/^[a-z][A-Za-z]+$/);
      expect(INHERITED.includes(endpoint.operationId)).toBe(false);
    }
  });

  test("rejects an unknown operation id", async () => {
    const client = createClient({ baseUrl: BASE, fetch: mockFetch().fetch });
    await expect(client.operation("noSuchOperation")).rejects.toThrow("Unknown operation");
    await expect(client.operation("toString")).rejects.toThrow("Unknown operation");
  });

  test("forwards request headers", async () => {
    const { fetch, calls } = mockFetch();
    const client = createClient({ baseUrl: BASE, fetch, maxRetries: 0, timeoutMs: 1_000 });
    await client.operation("fetchPatient", "p1", { headers: { "X-Trace": "t1" } });
    expect(calls[0]?.headers.get("x-trace")).toBe("t1");
  });

  test("stops when the caller's signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const client = createClient({ baseUrl: BASE, fetch: abortingFetch, maxRetries: 0 });
    await expect(client.operation("fetchPatient", "p1", { signal: controller.signal })).rejects.toThrow();
  });
});

describe("response decoding", () => {
  test("returns text for a malformed JSON body and undefined for an empty one", async () => {
    const malformed = createClient({ baseUrl: BASE, fetch: mockFetch("<html>oops</html>").fetch });
    expect(await malformed.operation("fetchPatient", "p1")).toBe("<html>oops</html>");
    const empty = createClient({ baseUrl: BASE, fetch: mockFetch("").fetch });
    expect(await empty.operation("fetchPatient", "p1")).toBeUndefined();
  });

  test("keeps a JSON body whose shape is unexpected", async () => {
    const body = JSON.stringify({ errors: [{ detail: "nope" }] });
    const client = createClient({ baseUrl: BASE, fetch: mockFetch(body).fetch });
    expect(await client.operation("fetchRewardPrograms")).toEqual({ errors: [{ detail: "nope" }] });
  });
});

describe("generated MCP tool registry", () => {
  test("one tool per row, named after the operation id", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const [index, endpoint] of SDK_ENDPOINTS.entries()) {
      const tool = MCP_TOOLS[index];
      expect(tool?.name).toBe(`twine_${endpoint.operationId}`);
      expect(tool?.method).toBe(endpoint.method);
      expect(tool?.path).toBe(endpoint.path);
      expect(tool?.description).toContain(endpoint.path);
      expect(typeof tool?.handler).toBe("function");
    }
  });

  test("schemas follow the verb: list query, id, body", () => {
    for (const tool of MCP_TOOLS) {
      const shape = tool.inputSchema;
      const hasId = tool.path.includes("{id}");
      const body = { data: { type: "patient" } };
      if (hasId && !WRITE_METHODS.includes(tool.method)) expect(shape.safeParse({ id: "ok" }).success).toBe(true);
      if (tool.method === "GET" && hasId) {
        expect(shape.safeParse({ id: "ok", include: "patient" }).success).toBe(true);
        expect(shape.safeParse({ id: "ok", body }).success).toBe(false);
      }
      if (tool.method === "GET" && !hasId) {
        expect(shape.safeParse({ "page[limit]": 5, filters: { patient: "p1" } }).success).toBe(true);
        expect(shape.safeParse({ id: "ok" }).success).toBe(false);
        expect(shape.safeParse({ "page[limit]": "five" }).success).toBe(false);
      }
      if (WRITE_METHODS.includes(tool.method)) {
        expect(shape.safeParse(hasId ? { id: "ok", body } : { body }).success).toBe(true);
        expect(shape.safeParse({}).success).toBe(false);
      }
    }
  });

  test("every tool reaches its own endpoint through the client", async () => {
    const { fetch, calls } = mockFetch();
    const context = createToolContext({ baseUrl: BASE, fetch });
    for (const tool of MCP_TOOLS) {
      const input: { [key: string]: unknown } = {};
      if (tool.path.includes("{id}")) input.id = "id-1";
      if (WRITE_METHODS.includes(tool.method)) input.body = { data: { type: "patient" } };
      await callTool(tool.name, input, context);
    }
    expect(calls.length).toBe(MCP_TOOLS.length);
    for (const [index, tool] of MCP_TOOLS.entries()) {
      expect(calls[index]?.method).toBe(tool.method);
      expect(new URL(calls[index]?.url ?? "").pathname).toBe(`/pub${tool.path.replace("{id}", "id-1")}`);
    }
  });

  test("dispatches query, id and body arguments through a tool handler", async () => {
    const { fetch, calls } = mockFetch();
    const context = createToolContext({ baseUrl: BASE, fetch });
    await callTool("twine_fetchPatients", { "page[number]": 1, filters: { group: "g1" } }, context);
    await callTool("twine_updatePatient", { id: "p1", body: { data: { type: "patient" } } }, context);
    const listUrl = new URL(calls[0]?.url ?? "");
    expect(listUrl.searchParams.get("page[number]")).toBe("1");
    expect(listUrl.searchParams.get("filter[group]")).toBe("g1");
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[1]?.url.endsWith("/patient/p1")).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ data: { type: "patient" } });
  });

  test("refuses traversal ids and polluting filters through the registry", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: mockFetch().fetch });
    const patientTool = MCP_TOOLS.find((tool) => tool.operationId === "fetchPatient");
    const listTool = MCP_TOOLS.find((tool) => tool.operationId === "fetchGroups");
    expect(patientTool?.inputSchema.safeParse({ id: "../admin" }).success).toBe(false);
    expect(listTool?.inputSchema.safeParse({ filters: JSON.parse('{"__proto__":"x"}') }).success).toBe(false);
    await expect(callTool("twine_fetchPatient", { id: "a/b" }, context)).rejects.toThrow();
    await expect(callTool("twine_fetchGroups", { unknown: 1 }, context)).rejects.toThrow();
    await expect(callTool("twine_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
  });
});
