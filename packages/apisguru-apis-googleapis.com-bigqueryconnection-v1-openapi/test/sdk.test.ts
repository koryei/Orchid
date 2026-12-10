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

const SPEC_ENDPOINTS = [
  "DELETE /v1/{name}",
  "GET /v1/{name}",
  "PATCH /v1/{name}",
  "GET /v1/{parent}/connections",
  "POST /v1/{parent}/connections",
  "POST /v1/{resource}:getIamPolicy",
  "POST /v1/{resource}:setIamPolicy",
  "POST /v1/{resource}:testIamPermissions",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(SPEC_ENDPOINTS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("bigqueryconnection."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getConnection hits /v1/{name} with bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/locations/us/connections/c" }));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const connection = await client.getConnection("projects/p/locations/us/connections/c");
    expect(connection.name).toBe("projects/p/locations/us/connections/c");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://bigqueryconnection.googleapis.com/v1/projects/p/locations/us/connections/c"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listConnections forwards pagination and common query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ connections: [{ name: "a" }], nextPageToken: "n" }));
    const client = createClient({ fetch, apiKey: "api-key" });
    const page = await client.listConnections("projects/p/locations/us", { pageSize: 5, pageToken: "t", prettyPrint: true });
    expect(page.nextPageToken).toBe("n");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p/locations/us/connections");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  test("createConnection posts a JSON body and connectionId", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "created" }));
    const client = new OrchidClient({ fetch });
    const created = await client.createConnection("projects/p/locations/us", {
      connectionId: "conn-1",
      body: { friendlyName: "demo", cloudSql: { database: "db", instanceId: "p:us:inst" } },
    });
    expect(created.name).toBe("created");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      friendlyName: "demo",
      cloudSql: { database: "db", instanceId: "p:us:inst" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("connectionId")).toBe("conn-1");
  });

  test("patchConnection sends PATCH with updateMask and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "patched" }));
    const client = new OrchidClient({ fetch });
    const result = await client.patchConnection("projects/p/locations/us/connections/c", {
      updateMask: "friendlyName",
      body: { friendlyName: "renamed" },
    });
    expect(result.name).toBe("patched");
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("friendlyName");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ friendlyName: "renamed" });
  });

  test("deleteConnection returns an empty payload", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteConnection("projects/p/locations/us/connections/c");
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("IAM helpers post request bodies to the resource action paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith(":getIamPolicy")) return json({ etag: "abc", version: 3 });
      if (url.pathname.endsWith(":setIamPolicy")) return json({ etag: "def", version: 3 });
      return json({ permissions: ["bigquery.connections.get"] });
    });
    const client = new OrchidClient({ fetch });
    const resource = "projects/p/locations/us/connections/c";
    const policy = await client.getIamPolicy(resource, { body: { options: { requestedPolicyVersion: 3 } } });
    expect(policy.etag).toBe("abc");
    const updated = await client.setIamPolicy(resource, { body: { policy: { version: 3 } } });
    expect(updated.etag).toBe("def");
    const perms = await client.testIamPermissions(resource, { body: { permissions: ["bigquery.connections.get"] } });
    expect(perms.permissions).toEqual(["bigquery.connections.get"]);
    expect(calls.map((c) => c.method)).toEqual(["POST", "POST", "POST"]);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`/v1/${resource}:testIamPermissions`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ name: "ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getConnection("projects/p/locations/us/connections/c")).resolves.toEqual({ name: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getConnection("projects/p/locations/us/connections/c").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listConnections("projects/p/locations/us")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getConnection("projects/p/locations/us/connections/c")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getConnection("projects/p/locations/us/connections/c", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("blocks path traversal and cross-origin base URLs", async () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v1/x", {})).not.toThrow();
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new OrchidClient({ fetch }).getConnection("projects/p/../locations/us/connections/c")
    ).rejects.toThrow("Invalid path segment");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SPEC_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("connections_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "projects/p/locations/us/connections/c" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "connections_get");
    if (!tool) {
      throw new Error("connections_get tool missing");
    }
    const result = await tool.handler({ name: "projects/p/locations/us/connections/c" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"projects/p/locations/us/connections/c"}');
  });

  test("connections_list handler validates input and passes pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ connections: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("connections_list", { parent: "projects/p/locations/us", pageSize: -1 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("connections_list", { parent: "projects/p/locations/us", pageSize: 2 });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("2");
  });

  test("HTTP failures are reported as tool errors with status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("connections_delete", { name: "projects/p/locations/us/connections/c" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_ENDPOINTS.length);
  });
});
