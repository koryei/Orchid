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

const databasePath = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "group1",
  serverName: "testServer",
  databaseName: "testDatabase",
};

const expectedPath =
  "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/group1/providers/Microsoft.Sql/servers/testServer/databases/testDatabase/failover";

describe("SDK client", () => {
  it("exposes a single POST failover endpoint in the manifest", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("POST");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Databases_Failover");
    expect(SDK_ENDPOINTS[0]?.path.endsWith("/databases/{databaseName}/failover")).toBe(true);
  });

  it("posts the failover request with api-version, replica type and bearer auth", async () => {
    const { fetch, requests } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ baseUrl: "https://example.test/", fetch, token: "token-1" });
    const response = await client.Databases_Failover({
      path: databasePath,
      query: { replicaType: "Primary" },
    });
    expect(response.status).toBe(202);
    expect(response.data).toBeUndefined();
    const request = requests[0];
    expect(request?.method).toBe("POST");
    expect(request?.headers.get("authorization")).toBe("Bearer token-1");
    const url = new URL(request?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(expectedPath);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(url.searchParams.get("replicaType")).toBe("Primary");
  });

  it("rejects a call with a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.call("Databases_Failover", { path: { ...databasePath, databaseName: "" } })
    ).rejects.toThrow(/Missing path parameter "databaseName"/);
  });

  it("retries on 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, requests } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) return json({ error: "throttled" }, 429, { "retry-after": "0" });
      return new Response(null, { status: 200 });
    });
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.Databases_Failover({ path: databasePath });
    expect(response.ok).toBe(true);
    expect(requests).toHaveLength(2);
  });

  it("surfaces conflict errors with status metadata after retries", async () => {
    const { fetch, requests } = mockFetch(() =>
      json({ error: { code: "DatabaseNotInStateToFailover" } }, 409)
    );
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 0 });
    const failure = client.Databases_Failover({ path: databasePath });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 409, retryAfter: null });
    expect(requests).toHaveLength(1);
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
    await expect(client.Databases_Failover({ path: databasePath })).rejects.toThrow(
      /timed out after 5ms/
    );
  });

  it("resolves async token providers once per in-flight batch", async () => {
    let calls = 0;
    const { fetch, requests } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({
      fetch,
      token: async () => {
        calls += 1;
        return `token-${calls}`;
      },
    });
    await Promise.all([
      client.Databases_Failover({ path: databasePath }),
      client.Databases_Failover({ path: databasePath }),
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
    const tool = MCP_TOOLS[0];
    expect(tool?.name).toBe("sql_databases_failover");
    expect(tool?.method).toBe("POST");
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(tool?.inputSchema.safeParse({ path: {} }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ path: databasePath, extra: true }).success).toBe(false);
  });

  it("invokes the failover tool handler through the SDK client", async () => {
    const { fetch, requests } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    const response: SdkResponse = await server.callTool("sql_databases_failover", {
      path: databasePath,
      query: { replicaType: "ReadableSecondary" },
    });
    expect(response.status).toBe(200);
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname).toBe(expectedPath);
    expect(url.searchParams.get("replicaType")).toBe("ReadableSecondary");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  it("rejects unknown tools and malformed tool input", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer({ fetch });
    await expect(server.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
    const tool = MCP_TOOLS[0];
    await expect(
      tool?.handler({ path: databasePath, query: { replicaType: "Secondary" } })
    ).rejects.toThrow();
  });

  it("lists tool metadata for MCP discovery", () => {
    const server = createMcpServer();
    const listed = server.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed[0]?.name.startsWith("sql_")).toBe(true);
    expect(listed.every((tool) => tool.description.length > 0)).toBe(true);
  });
});
