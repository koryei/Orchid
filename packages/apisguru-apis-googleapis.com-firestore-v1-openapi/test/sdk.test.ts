import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FirestoreClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type JsonObject,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const DB = "projects/demo/databases/(default)";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI path/method pair exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /v1/{parent}/{collectionId}");
    expect(keys).toContain("POST /v1/{database}/documents:commit");
    expect(keys).toContain("PATCH /v1/{name}");
    expect(keys).toContain("DELETE /v1/{name}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("firestore."))).toBe(true);
  });
});

describe("FirestoreClient", () => {
  test("expands path templates and keeps slashes inside resource names", () => {
    const expanded = FirestoreClient.expandPath("/v1/{parent}/{collectionId}", {
      parent: DB,
      collectionId: "messages",
    });
    expect(expanded).toBe("/v1/projects/demo/databases/(default)/messages");
  });

  test("listDocuments issues a GET with repeated array query params and the API key", async () => {
    const { fetch, calls } = mockFetch(() => json({ documents: [{ name: "a" }] }));
    const client = new FirestoreClient({ fetch, apiKey: "test-key" });
    const result = await client.call<JsonObject>(
      "firestore.projects.databases.documents.listDocuments",
      {
        pathParams: { parent: DB, collectionId: "messages" },
        query: { pageSize: 5, "mask.fieldPaths": ["a", "b"] },
      }
    );
    expect(result["documents"]).toEqual([{ name: "a" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://firestore.googleapis.com");
    expect(url.pathname).toBe("/v1/projects/demo/databases/(default)/messages");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.getAll("mask.fieldPaths")).toEqual(["a", "b"]);
    expect(url.searchParams.get("key")).toBe("test-key");
  });

  test("commit sends a JSON body and bearer token on POST", async () => {
    const { fetch, calls } = mockFetch(() => json({ commitTime: "2024-01-01T00:00:00Z" }));
    const client = createClient({ fetch, accessToken: "secret-token" });
    const body = {
      writes: [{ update: { name: `${DB}/documents/messages/1`, fields: {} } }],
    };
    await client.call("firestore.projects.databases.documents.commit", {
      pathParams: { database: DB },
      body,
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/demo/databases/(default)/documents:commit");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ databases: [] })
    );
    const client = new FirestoreClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.call("firestore.projects.databases.list", { pathParams: { parent: "projects/demo" } })
    ).resolves.toEqual({ databases: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body after exhausting retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503 } }, 503));
    const client = new FirestoreClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .call("firestore.projects.locations.list", { pathParams: { name: "projects/demo" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503 } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const client = new FirestoreClient({ fetch, maxRetries: 3 });
    await expect(
      client.call("firestore.projects.databases.documents.runQuery", {
        pathParams: { parent: `${DB}/documents` },
        body: {},
      })
    ).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response and unknown operations", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new FirestoreClient({ fetch, maxRetries: 0 });
    await expect(
      client.call("firestore.projects.locations.list", { pathParams: { name: "projects/demo" } })
    ).rejects.toThrow("Malformed JSON response");
    await expect(client.call("firestore.unknown.operation")).rejects.toThrow("Unknown operationId");
  });

  test("aborts via caller signal and rejects unsafe base URLs", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new FirestoreClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.call("firestore.projects.locations.list", {
        pathParams: { name: "projects/demo" },
        signal: controller.signal,
      })
    ).rejects.toThrow("aborted");

    const unsafe = new FirestoreClient({ baseUrl: "ftp://example.test" });
    expect(() => unsafe.buildUrl("/v1/projects/demo")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool with a handler per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(30);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(30);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("runQuery handler validates input and executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ document: { name: "a" } }]));
    const tools = createMcpTools(new FirestoreClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "firestore.projects.databases.documents.runQuery");
    if (!tool) {
      throw new Error("runQuery tool missing");
    }
    const result = await tool.handler({
      parent: `${DB}/documents`,
      body: { structuredQuery: { from: [{ collectionId: "messages" }] } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"document\":{\"name\":\"a\"}}]");
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1/projects/demo/databases/(default)/documents:runQuery"
    );
  });

  test("handlers report schema violations and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 401 } }, 401));
    const server = createMcpServer(new FirestoreClient({ fetch }));
    const invalid = await server.callTool("firestore_projects_databases_list", { parent: 42 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("firestore_projects_databases_list", {
      parent: "projects/demo",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new FirestoreClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(30);
    expect(server.name).toBe("apisguru-apis-googleapis.com-firestore-v1-openapi");
  });
});
