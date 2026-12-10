import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlServersClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const subscriptionId = "00000000-1111-2222-3333-444444444444";
const resourceGroupName = "sqlcrudtest-7398";

const sampleServer = {
  id: `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}/providers/Microsoft.Sql/servers/sqlcrudtest-4645`,
  kind: "v12.0",
  location: "Japan East",
  name: "sqlcrudtest-4645",
  properties: {
    administratorLogin: "dummylogin",
    fullyQualifiedDomainName: "sqlcrudtest-4645.database.windows.net",
    state: "Ready",
    version: "12.0",
  },
  type: "Microsoft.Sql/servers",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/servers",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("Servers_"))).toBe(true);
  });
});

describe("SqlServersClient", () => {
  test("listServers sends the api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleServer] }));
    const client = new SqlServersClient({ fetch, token: "token-abc" });
    const result = await client.listServers(subscriptionId);
    expect(result.value[0]?.name).toBe("sqlcrudtest-4645");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${subscriptionId}/providers/Microsoft.Sql/servers`);
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listServersByResourceGroup addresses the resource group scope", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "2014-04-01" });
    const result = await client.listServersByResourceGroup(subscriptionId, resourceGroupName);
    expect(result.value).toEqual([]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}/providers/Microsoft.Sql/servers`
    );
  });

  test("getServer resolves the server path and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleServer));
    const client = new SqlServersClient({ fetch });
    const server = await client.getServer(subscriptionId, resourceGroupName, "sqlcrudtest-4645");
    expect(server.properties?.version).toBe("12.0");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}/providers/Microsoft.Sql/servers/sqlcrudtest-4645`
    );
  });

  test("createOrUpdateServer PUTs the body as JSON and requires a location", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleServer, 201));
    const client = new SqlServersClient({ fetch });
    const created = await client.createOrUpdateServer(subscriptionId, resourceGroupName, "sqlcrudtest-4645", {
      location: "Japan East",
      properties: { administratorLogin: "dummylogin", administratorLoginPassword: "hidden" },
    });
    expect(created.kind).toBe("v12.0");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "Japan East",
      properties: { administratorLogin: "dummylogin", administratorLoginPassword: "hidden" },
    });
    await expect(
      client.createOrUpdateServer(subscriptionId, resourceGroupName, "srv", { location: "  " })
    ).rejects.toThrow("Server location is required");
  });

  test("updateServer PATCHes tags and deleteServer tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch((url, _init, call) => {
      if (call === 1) {
        return json({ ...sampleServer, tags: { env: "test" } });
      }
      expect(url).toBeDefined();
      return new Response("", { status: 200 });
    });
    const client = new SqlServersClient({ fetch });
    const updated = await client.updateServer(subscriptionId, resourceGroupName, "sqlcrudtest-4645", {
      tags: { env: "test" },
    });
    expect(updated.tags?.env).toBe("test");
    await expect(
      client.deleteServer(subscriptionId, resourceGroupName, "sqlcrudtest-4645")
    ).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("rejects path traversal and invalid identifiers", async () => {
    const client = new SqlServersClient({ fetch: mockFetch(() => json({ value: [] })).fetch });
    await expect(client.getServer(subscriptionId, "../escape", "srv")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.listServers("")).rejects.toThrow("Missing path parameter");
    await expect(client.getServer("sub id", resourceGroupName, "srv")).rejects.toThrow(
      "Invalid path parameter"
    );
    await expect(client.getServer(subscriptionId, resourceGroupName, "a/b")).rejects.toThrow(
      "Path traversal segment rejected"
    );
  });

  test("rejects unsupported protocols and appends query values", () => {
    expect(() => new SqlServersClient({ baseUrl: "ftp://example.test" }).buildUrl("/servers")).toThrow(
      "Unsupported protocol"
    );
    const client = new SqlServersClient({ baseUrl: "https://example.test/root/" });
    expect(client.buildUrl("/servers").toString()).toBe("https://example.test/root/servers");
    expect(client.buildUrl("/servers", { a: "1", skip: "" }).toString()).toBe(
      "https://example.test/root/servers?a=1"
    );
  });

  test("retries 429 honouring Retry-After and surfaces exhausted 503 as ApiError", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new SqlServersClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listServers(subscriptionId)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);

    const failing = mockFetch(() => json({ message: "down" }, 503));
    const failingClient = new SqlServersClient({ fetch: failing.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failingClient.listServers(subscriptionId).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(failing.calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ message: "missing" }, 404));
    const client = new SqlServersClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(client.getServer(subscriptionId, resourceGroupName, "nope")).rejects.toThrow(
      "HTTP 404"
    );
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new SqlServersClient({ fetch: broken.fetch, maxRetries: 0 });
    await expect(brokenClient.listServers(subscriptionId)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("forwards custom headers and rejects CRLF header injection", async () => {
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers));
      return json({ value: [] });
    };
    const client = new SqlServersClient({ fetch: fetchImpl, headers: { "X-Trace": "abc" } });
    await client.listServers(subscriptionId);
    expect(seen[0]?.get("X-Trace")).toBe("abc");

    const hostile = new SqlServersClient({
      fetch: fetchImpl,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(hostile.listServers(subscriptionId)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts a request through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new SqlServersClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listServers(subscriptionId, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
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

  test("servers_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [sampleServer] }));
    const tools = createMcpTools(new SqlServersClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "servers_list");
    if (!tool) {
      throw new Error("servers_list tool missing");
    }
    const result = await tool.handler({ subscriptionId });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value[0].name).toBe("sqlcrudtest-4645");
  });

  test("servers_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 401));
    const server = createMcpServer(new SqlServersClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("servers_get", { subscriptionId });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("servers_get", {
      subscriptionId,
      resourceGroupName,
      serverName: "sqlcrudtest-4645",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create, update and delete handlers run end to end", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response("", { status: 204 });
      }
      expect(url.origin).toBe("https://management.azure.com");
      return json(sampleServer);
    });
    const server = createMcpServer(new SqlServersClient({ fetch }));
    const created = await server.callTool("servers_create_or_update", {
      subscriptionId,
      resourceGroupName,
      serverName: "sqlcrudtest-4645",
      body: { location: "Japan East", properties: { administratorLogin: "dummylogin" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe("sqlcrudtest-4645");

    const updated = await server.callTool("servers_update", {
      subscriptionId,
      resourceGroupName,
      serverName: "sqlcrudtest-4645",
      body: { tags: { env: "test" } },
    });
    expect(updated.isError).toBeUndefined();

    const deleted = await server.callTool("servers_delete", {
      subscriptionId,
      resourceGroupName,
      serverName: "sqlcrudtest-4645",
    });
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);

    const invalidBody = await server.callTool("servers_create_or_update", {
      subscriptionId,
      resourceGroupName,
      serverName: "sqlcrudtest-4645",
      body: {},
    });
    expect(invalidBody.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = MCP_SERVER;
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-sql-servers-2014-04-01-swagger");
    expect(server.version).toBe("0.0.1");
  });
});
