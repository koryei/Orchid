import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, buildPath, buildQuery } from "../src/client";
import { ENDPOINT_ROWS } from "../src/endpoints";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolInputSchema, toToolName } from "../src/mcp";

interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly authentication: string | null;
  readonly contentType: string | null;
  readonly body: string;
}

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
const recorded: RecordedRequest[] = [];
let transientFailures = 0;
let failNext = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        authentication: request.headers.get("authentication"),
        contentType: request.headers.get("content-type"),
        body,
      });
      if (failNext > 0) {
        failNext -= 1;
        transientFailures += 1;
        return new Response(JSON.stringify({ message: "throttled" }), {
          status: 429,
          headers: { "content-type": "application/json", "retry-after": "0" },
        });
      }
      if (url.pathname === "/api/v1/documents/missing") {
        return new Response(JSON.stringify({ Message: "EntityNotExistsException" }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname === "/api/v1/folders/empty") {
        return new Response(null, { status: 204 });
      }
      return new Response(JSON.stringify({ method: request.method, path: url.pathname, query: url.search }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function makeClient(): OrchidClient {
  return new OrchidClient({
    baseUrl,
    authentication: "test-token",
    retry: { attempts: 3, baseDelayMs: 1, maxDelayMs: 5 },
  });
}

describe("endpoint table", () => {
  test("SDK_ENDPOINTS mirrors the row table with unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_ROWS.length);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.path.startsWith("/api/v1/"))).toBe(true);
  });

  test("every templated path placeholder is resolvable from the path itself", () => {
    const path = "/api/v1/documents/{DocumentId}/versions/{VersionId}";
    expect(buildPath(path, { DocumentId: "doc-1", VersionId: "ver 2" })).toBe(
      "/api/v1/documents/doc-1/versions/ver%202"
    );
    expect(() => buildPath(path, { DocumentId: "doc-1" })).toThrow(ApiError);
  });

  test("query serialisation repeats arrays and skips undefined values", () => {
    expect(buildQuery({ limit: 10, marker: undefined, fields: ["SOURCE", "NAME"] })).toBe(
      "?limit=10&fields=SOURCE&fields=NAME"
    );
    expect(buildQuery({})).toBe("");
  });
});

describe("client against a stateful mock server", () => {
  test("GET request sends the authentication header and returns parsed JSON", async () => {
    const client = makeClient();
    const response = await client.request<{ method: string; path: string }>(
      "GET",
      "/api/v1/users/{UserId}",
      { pathParams: { UserId: "user-1" }, query: { limit: 5 } }
    );
    expect(response.status).toBe(200);
    expect(response.data.method).toBe("GET");
    expect(response.data.path).toBe("/api/v1/users/user-1");
    expect(recorded.at(-1)?.authentication).toBe("test-token");
    expect(recorded.at(-1)?.search).toBe("?limit=5");
  });

  test("POST request serialises the JSON body and content type", async () => {
    const client = makeClient();
    await client.request("POST", "/api/v1/folders", { body: { Name: "reports", ParentFolderId: "root" } });
    const last = recorded.at(-1);
    expect(last?.method).toBe("POST");
    expect(last?.contentType).toBe("application/json");
    expect(last?.body).toBe(JSON.stringify({ Name: "reports", ParentFolderId: "root" }));
  });

  test("callOperation resolves a table row by operationId", async () => {
    const client = makeClient();
    const response = await client.callOperation<{ path: string }>("GetFolder", {
      pathParams: { FolderId: "folder-9" },
    });
    expect(response.data.path).toBe("/api/v1/folders/folder-9");
    await expect(client.callOperation("NoSuchOperation")).rejects.toThrow(ApiError);
  });

  test("429 responses are retried with backoff and eventually succeed", async () => {
    const client = makeClient();
    failNext = 2;
    transientFailures = 0;
    const response = await client.request("GET", "/api/v1/activities");
    expect(response.status).toBe(200);
    expect(transientFailures).toBe(2);
  });

  test("exhausted retries surface an ApiError with the final status", async () => {
    const client = makeClient();
    failNext = 5;
    transientFailures = 0;
    const failure = client.request("GET", "/api/v1/activities");
    await expect(failure).rejects.toThrow(ApiError);
    failNext = 0;
    expect(transientFailures).toBe(3);
  });

  test("non-retryable error responses raise ApiError with the payload", async () => {
    const client = makeClient();
    const call = client.request("GET", "/api/v1/documents/{DocumentId}", { pathParams: { DocumentId: "missing" } });
    await expect(call).rejects.toThrow(/404/);
  });

  test("204 responses yield undefined data", async () => {
    const client = makeClient();
    const response = await client.request("GET", "/api/v1/folders/{FolderId}", { pathParams: { FolderId: "empty" } });
    expect(response.status).toBe(204);
    expect(response.data).toBeUndefined();
  });

  test("an already aborted signal aborts the request", async () => {
    const client = makeClient();
    const controller = new AbortController();
    controller.abort(new Error("cancelled by caller"));
    await expect(client.request("GET", "/api/v1/activities", { signal: controller.signal })).rejects.toThrow(
      ApiError
    );
  });
});

describe("MCP server", () => {
  test("every endpoint row becomes a tool with a strict schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(ENDPOINT_ROWS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.name).toBe(toToolName(tool.operationId));
    }
  });

  test("generated schemas require every path parameter", () => {
    const schema = toolInputSchema("/api/v1/documents/{DocumentId}/versions/{VersionId}");
    expect(schema.safeParse({ pathParams: { DocumentId: "d", VersionId: "v" } }).success).toBe(true);
    expect(schema.safeParse({ pathParams: { DocumentId: "d" } }).success).toBe(false);
    expect(schema.safeParse({ pathParams: { DocumentId: "d", VersionId: "v" }, extra: 1 }).success).toBe(false);
  });

  test("tool handlers execute the SDK against the mock server", async () => {
    const tools = createMcpTools(makeClient());
    const tool = tools.find((entry) => entry.operationId === "GetDocument");
    expect(tool).toBeDefined();
    const result = await tool!.handler({ pathParams: { DocumentId: "doc-7" }, query: { includeCustomMetadata: true } });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]!.text) as { path: string; query: string };
    expect(payload.path).toBe("/api/v1/documents/doc-7");
    expect(payload.query).toBe("?includeCustomMetadata=true");
  });

  test("invalid tool input returns an error result without calling the API", async () => {
    const tools = createMcpTools(makeClient());
    const tool = tools.find((entry) => entry.operationId === "CreateComment");
    expect(tool).toBeDefined();
    const before = recorded.length;
    const result = await tool!.handler({ pathParams: { DocumentId: "doc-1" } });
    expect(result.isError).toBe(true);
    expect(recorded.length).toBe(before);
  });

  test("server routes callTool by name and reports unknown tools", async () => {
    const server_ = createMcpServer(makeClient());
    expect(server_.name).toBe("apisguru-apis-amazonaws.com-workdocs-2016-05-01-openapi");
    expect(server_.listTools().length).toBe(MCP_TOOLS.length);
    const ok = await server_.callTool("get_current_user", { pathParams: {} });
    expect(ok.isError).toBeUndefined();
    const unknown = await server_.callTool("nope", {});
    expect(unknown.isError).toBe(true);
  });
});
