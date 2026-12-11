import { afterEach, describe, expect, test } from "bun:test";
import {
  AppwriteApiError,
  AppwriteClient,
  MCP_TOOLS,
  MCP_TOOLS_BY_NAME,
  ROWS,
  SDK_ENDPOINTS,
  buildUrl,
  callMcpTool,
} from "../src/index";

interface Recorded {
  method: string;
  path: string;
  query: string;
  headers: Record<string, string>;
  body: string;
}

interface Mock {
  baseUrl: string;
  requests: Recorded[];
  stop: () => void;
}

const servers: Mock[] = [];

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

function startMock(handler: (req: Request, recorded: Recorded[]) => Response): Mock {
  const requests: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (req) => {
      const url = new URL(req.url);
      const body = req.method === "GET" || req.method === "DELETE" ? "" : await req.text();
      const recorded: Recorded = {
        method: req.method,
        path: url.pathname,
        query: url.search,
        headers: Object.fromEntries(req.headers.entries()),
        body,
      };
      requests.push(recorded);
      return handler(req, requests);
    },
  });
  const mock: Mock = {
    baseUrl: `http://127.0.0.1:${server.port}/v1`,
    requests,
    stop: () => server.stop(true),
  };
  servers.push(mock);
  return mock;
}

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function first<T>(items: readonly T[]): T {
  const item = items[0];
  if (item === undefined) {
    throw new Error("expected at least one item");
  }
  return item;
}

describe("endpoint table", () => {
  test("publishes unique endpoints with matching MCP tools", () => {
    expect(SDK_ENDPOINTS.length).toBe(95);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(sdkKeys.size).toBe(95);
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(mcpKeys.size).toBe(95);
    for (const key of sdkKeys) {
      expect(mcpKeys.has(key)).toBe(true);
    }
    expect(ROWS.length).toBe(95);
  });

  test("derives path parameters and strict schemas from the template", () => {
    const tool = MCP_TOOLS_BY_NAME.get("teams_delete_membership");
    expect(tool).toBeDefined();
    expect(tool?.path).toBe("/teams/{teamId}/memberships/{membershipId}");
    expect(tool?.inputSchema.safeParse({ teamId: "t1" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ teamId: "t1", membershipId: "m1" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ teamId: "t1", membershipId: "m1", extra: 1 }).success).toBe(false);
  });
});

describe("AppwriteClient", () => {
  test("sends path, query and auth headers on GET", async () => {
    const mock = startMock(() => json({ $id: "team-1", name: "VIP" }));
    const client = new AppwriteClient({ baseUrl: mock.baseUrl, projectId: "proj", apiKey: "key" });
    const result = await client.call("GET", "/teams/{teamId}", {
      params: { teamId: "team-1" },
      query: { search: "vip", limit: 5, orderType: "ASC" },
    });
    expect(result).toEqual({ $id: "team-1", name: "VIP" });
    const recorded = first(mock.requests);
    expect(recorded.method).toBe("GET");
    expect(recorded.path).toBe("/v1/teams/team-1");
    expect(recorded.query).toBe("?search=vip&limit=5&orderType=ASC");
    expect(recorded.headers["x-appwrite-project"]).toBe("proj");
    expect(recorded.headers["x-appwrite-key"]).toBe("key");
  });

  test("serialises JSON bodies and parses the response", async () => {
    const mock = startMock(() => json({ $id: "doc-1", title: "Hello" }, 201));
    const client = new AppwriteClient({ baseUrl: mock.baseUrl });
    const result = await client.call("POST", "/database/collections/{collectionId}/documents", {
      params: { collectionId: "movies" },
      body: { data: { title: "Hello" }, read: ["role:all"] },
    });
    expect(result).toEqual({ $id: "doc-1", title: "Hello" });
    const recorded = first(mock.requests);
    expect(recorded.path).toBe("/v1/database/collections/movies/documents");
    expect(recorded.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(recorded.body)).toEqual({ data: { title: "Hello" }, read: ["role:all"] });
  });

  test("returns undefined for 204 responses", async () => {
    const mock = startMock(() => new Response(null, { status: 204 }));
    const client = new AppwriteClient({ baseUrl: mock.baseUrl });
    const result = await client.call("DELETE", "/storage/files/{fileId}", { params: { fileId: "file-1" } });
    expect(result).toBeUndefined();
    expect(first(mock.requests).path).toBe("/v1/storage/files/file-1");
  });

  test("retries retryable failures and honours Retry-After", async () => {
    const mock = startMock((_req, recorded) =>
      recorded.length === 1
        ? json({ message: "busy" }, 503, { "Retry-After": "0" })
        : json({ ok: true })
    );
    const client = new AppwriteClient({ baseUrl: mock.baseUrl, retry: { maxRetries: 2, baseDelayMs: 1 } });
    const result = await client.call("GET", "/health");
    expect(result).toEqual({ ok: true });
    expect(mock.requests.length).toBe(2);
  });

  test("throws AppwriteApiError with status and parsed body", async () => {
    const mock = startMock(() => json({ message: "Not found", code: 404 }, 404));
    const client = new AppwriteClient({ baseUrl: mock.baseUrl, retry: { maxRetries: 0 } });
    const error = await client.call("GET", "/users/{userId}", { params: { userId: "u1" } }).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(AppwriteApiError);
    const apiError = error as AppwriteApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.body).toEqual({ message: "Not found", code: 404 });
  });

  test("rejects path traversal and header injection", async () => {
    expect(() => buildUrl("https://appwrite.io/v1", "/storage/files/{fileId}", { fileId: "../secret" })).toThrow();
    expect(() => buildUrl("https://appwrite.io/v1", "/storage/files/{fileId}", { fileId: "a/b" })).toThrow();
    const mock = startMock(() => json({ ok: true }));
    const client = new AppwriteClient({ baseUrl: mock.baseUrl, headers: { "X-Bad": "a\r\nX-Injected: 1" } });
    const error = await client.call("GET", "/health").catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect(mock.requests.length).toBe(0);
  });
});

describe("MCP tools", () => {
  test("handler forwards path params and body to the SDK", async () => {
    const mock = startMock(() => json({ $id: "exec-1", status: "waiting" }, 201));
    const client = new AppwriteClient({ baseUrl: mock.baseUrl });
    const result = await callMcpTool("functions_create_execution", { functionId: "fn-1", body: { data: "ping" } }, client);
    expect(result).toEqual({ $id: "exec-1", status: "waiting" });
    const recorded = first(mock.requests);
    expect(recorded.method).toBe("POST");
    expect(recorded.path).toBe("/v1/functions/fn-1/executions");
    expect(JSON.parse(recorded.body)).toEqual({ data: "ping" });
  });

  test("handler sends repeated query keys and rejects invalid input", async () => {
    const mock = startMock(() => json({ sum: 0, documents: [] }));
    const client = new AppwriteClient({ baseUrl: mock.baseUrl });
    await callMcpTool(
      "database_list_documents",
      { collectionId: "movies", query: { filters: ["a=1", "b=2"], limit: 10 } },
      client
    );
    expect(first(mock.requests).query).toBe("?filters=a%3D1&filters=b%3D2&limit=10");
    const invalid = await callMcpTool("database_list_documents", {}, client).catch((err: unknown) => err);
    expect(invalid).toBeInstanceOf(Error);
    const unknown = await callMcpTool("does_not_exist", {}, client).catch((err: unknown) => err);
    expect(unknown).toBeInstanceOf(Error);
  });
});
