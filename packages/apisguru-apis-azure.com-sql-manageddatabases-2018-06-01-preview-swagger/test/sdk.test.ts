import { describe, expect, it } from "bun:test";
import {
  createClient,
  createMcpServer,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SdkError,
  type SdkResponse,
} from "../src/index";

interface RecordedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const mockFetch = (
  responder: (request: RecordedRequest) => Response | Promise<Response>
): { fetch: typeof fetch; requests: RecordedRequest[] } => {
  const requests: RecordedRequest[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const request: RecordedRequest = {
      url,
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    requests.push(request);
    return responder(request);
  }) as typeof fetch;
  return { fetch: impl, requests };
};

const json = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

const basePath = {
  subscriptionId: "sub-id",
  resourceGroupName: "rg-1",
  managedInstanceName: "mi-1",
};

const databasePath = { ...basePath, databaseName: "db-1" };

const BASE_PATHNAME =
  "/subscriptions/sub-id/resourceGroups/rg-1/providers/Microsoft.Sql/managedInstances/mi-1/databases";

describe("SDK client", () => {
  it("exposes an endpoint manifest with unique operation ids and method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const pairs = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(pairs).size).toBe(pairs.length);
  });

  it("lists managed databases with encoded path params and the api-version query", async () => {
    const { fetch, requests } = mockFetch(() =>
      json({ value: [{ id: "/databases/db-1", name: "db-1" }], nextLink: null })
    );
    const client = createClient({ baseUrl: "https://example.test/", fetch, token: "token-1" });
    const response = await client.ManagedDatabases_ListByInstance({ path: basePath });
    expect(response.status).toBe(200);
    expect((response.data as { value: unknown[] }).value).toHaveLength(1);
    const request = requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("authorization")).toBe("Bearer token-1");
    const url = new URL(request?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(BASE_PATHNAME);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  it("rejects a call with a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.call("ManagedDatabases_Get", {
        path: { ...basePath, databaseName: "" },
      })
    ).rejects.toThrow(/Missing path parameter "databaseName"/);
  });

  it("retries on 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, requests } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) return json({ error: "throttled" }, 429, { "retry-after": "0" });
      return json({ id: "/databases/db-1", name: "db-1" });
    });
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.ManagedDatabases_Get({ path: databasePath });
    expect(response.ok).toBe(true);
    expect(requests).toHaveLength(2);
  });

  it("retries 503 responses and gives up after the retry budget", async () => {
    const { fetch, requests } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 1 });
    await expect(client.ManagedDatabases_Get({ path: databasePath })).rejects.toMatchObject({
      status: 503,
    });
    expect(requests).toHaveLength(2);
  });

  it("surfaces errors with status and retry-after metadata", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = createClient({ fetch });
    const failure = client.ManagedDatabases_Delete({ path: databasePath });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 404, retryAfter: null });
  });

  it("sends JSON bodies for update operations", async () => {
    const { fetch, requests } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch });
    const response = await client.ManagedDatabases_Update({
      path: databasePath,
      body: { tags: { env: "test" } },
    });
    expect(response.status).toBe(202);
    expect(response.data).toBeUndefined();
    const request = requests[0];
    expect(request?.method).toBe("PATCH");
    expect(request?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  it("aborts requests that exceed the configured timeout", async () => {
    const hanging = (async (_input: string | URL | Request, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        });
      });
    }) as typeof fetch;
    const client = createClient({ fetch: hanging, timeoutMs: 5 });
    await expect(client.ManagedDatabases_Get({ path: databasePath })).rejects.toThrow(
      /timed out after 5ms/
    );
  });

  it("resolves async token providers once per in-flight batch", async () => {
    let calls = 0;
    const { fetch, requests } = mockFetch(() => json({}));
    const client = createClient({
      fetch,
      token: async () => {
        calls += 1;
        return `token-${calls}`;
      },
    });
    await Promise.all([
      client.ManagedDatabases_Get({ path: databasePath }),
      client.ManagedDatabases_Get({ path: databasePath }),
    ]);
    expect(calls).toBe(1);
    expect(
      requests.every((request) => request.headers.get("authorization") === "Bearer token-1")
    ).toBe(true);
  });
});

describe("MCP server", () => {
  it("exposes one tool per endpoint with a strict schema and a handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ path: {} }).success).toBe(false);
    }
  });

  it("invokes a tool handler through the SDK client", async () => {
    const { fetch, requests } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    const response: SdkResponse = await server.callTool(
      "sql_manageddatabases_managed_databases_list_by_instance",
      { path: basePath }
    );
    expect(response.status).toBe(200);
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname).toBe(BASE_PATHNAME);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  it("forwards restore-details path parameters and returns the parsed body", async () => {
    const { fetch, requests } = mockFetch(() =>
      json({ properties: { status: "Restoring", percentCompleted: 0 } })
    );
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    const response = await server.callTool(
      "sql_manageddatabases_managed_database_restore_details_get",
      { path: { ...databasePath, restoreDetailsName: "Default" } }
    );
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname).toBe(`${BASE_PATHNAME}/db-1/restoreDetails/Default`);
    expect(requests[0]?.method).toBe("GET");
    expect((response.data as { properties: { status: string } }).properties.status).toBe(
      "Restoring"
    );
  });

  it("posts the complete restore body to the completeRestore action", async () => {
    const { fetch, requests } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    await server.callTool("sql_manageddatabases_managed_databases_complete_restore", {
      path: databasePath,
      body: { lastBackupName: "full_0" },
    });
    const request = requests[0];
    expect(request?.method).toBe("POST");
    expect(new URL(request?.url ?? "").pathname).toBe(`${BASE_PATHNAME}/db-1/completeRestore`);
    expect(JSON.parse(request?.body ?? "{}")).toEqual({ lastBackupName: "full_0" });
  });

  it("rejects unknown tools and malformed tool input", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer({ fetch });
    await expect(server.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
    const getTool = MCP_TOOLS.find((tool) => tool.operationId === "ManagedDatabases_Get");
    expect(getTool).toBeDefined();
    await expect(
      getTool?.handler({ path: { ...basePath, databaseName: 7 }, unexpected: true })
    ).rejects.toThrow();
  });

  it("keeps response headers available for long-running operation polling", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response(null, {
          status: 202,
          headers: { "azure-asyncoperation": "https://example.test/operations/1" },
        })
    );
    const server = createMcpServer({ fetch });
    const response = await server.callTool("sql_manageddatabases_managed_databases_delete", {
      path: databasePath,
    });
    expect(response.status).toBe(202);
    expect(response.headers.get("azure-asyncoperation")).toBe("https://example.test/operations/1");
    expect(response.data).toBeUndefined();
  });

  it("lists tool metadata for MCP discovery", () => {
    const server = createMcpServer();
    const listed = server.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed[0]?.name.startsWith("sql_manageddatabases_")).toBe(true);
    expect(listed.every((tool) => tool.description.length > 0)).toBe(true);
  });
});
