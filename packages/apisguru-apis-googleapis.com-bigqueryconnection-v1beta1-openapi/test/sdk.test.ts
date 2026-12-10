import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BigQueryConnectionClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "DELETE /v1beta1/{name}",
      "GET /v1beta1/{name}",
      "PATCH /v1beta1/{name}",
      "GET /v1beta1/{parent}/connections",
      "POST /v1beta1/{parent}/connections",
      "POST /v1beta1/{resource}:getIamPolicy",
      "POST /v1beta1/{resource}:setIamPolicy",
      "POST /v1beta1/{resource}:testIamPermissions",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("bigqueryconnection."))).toBe(true);
  });
});

describe("BigQueryConnectionClient", () => {
  test("getConnection encodes the resource name and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/locations/l/connections/c" }));
    const client = new BigQueryConnectionClient({ fetch, accessToken: "token-1" });
    const connection = await client.getConnection("projects/p/locations/l/connections/c");
    expect(connection.name).toBe("projects/p/locations/l/connections/c");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://bigqueryconnection.googleapis.com/v1beta1/projects/p/locations/l/connections/c"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deleteConnection issues DELETE and returns the empty body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    const result = await client.deleteConnection("projects/p/locations/l/connections/c");
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("updateCredential PATCHes the credential body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BigQueryConnectionClient({ fetch });
    await client.updateCredential("projects/p/locations/l/connections/c/credential", {
      cloudSql: { username: "u", password: "p" },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ cloudSql: { username: "u", password: "p" } });
  });

  test("listConnections passes maxResults, pageToken and global query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ connections: [], nextPageToken: "n" }));
    const client = new BigQueryConnectionClient({ fetch });
    const page = await client.listConnections("projects/p/locations/l", {
      maxResults: 5,
      pageToken: "t0",
      prettyPrint: false,
      quotaUser: "user-1",
    });
    expect(page.nextPageToken).toBe("n");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/p/locations/l/connections");
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t0");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("quotaUser")).toBe("user-1");
    expect(url.searchParams.has("alt")).toBe(false);
  });

  test("createConnection posts the connection body with connectionId", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "created" }));
    const client = new BigQueryConnectionClient({ fetch });
    const created = await client.createConnection(
      "projects/p/locations/l",
      { friendlyName: "conn", cloudSql: { instanceId: "a:b:c", type: "POSTGRES" } },
      { connectionId: "conn-1" }
    );
    expect(created.name).toBe("created");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("connectionId")).toBe("conn-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      friendlyName: "conn",
      cloudSql: { instanceId: "a:b:c", type: "POSTGRES" },
    });
  });

  test("getIamPolicy, setIamPolicy and testIamPermissions target their custom verbs", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith(":getIamPolicy")) return json({ bindings: [], version: 1 });
      if (url.pathname.endsWith(":setIamPolicy")) return json({ bindings: [{ role: "roles/viewer" }] });
      return json({ permissions: ["bigquery.connections.get"] });
    });
    const client = new BigQueryConnectionClient({ fetch });
    const resource = "projects/p/locations/l/connections/c";

    const policy = await client.getIamPolicy(resource, { options: { requestedPolicyVersion: 3 } });
    expect(policy.version).toBe(1);

    const updated = await client.setIamPolicy(resource, { policy: { version: 3 }, updateMask: "bindings" });
    expect(updated.bindings?.[0]?.role).toBe("roles/viewer");

    const tested = await client.testIamPermissions(resource, { permissions: ["bigquery.connections.get"] });
    expect(tested.permissions).toEqual(["bigquery.connections.get"]);

    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/v1beta1/${resource}:getIamPolicy`,
      `/v1beta1/${resource}:setIamPolicy`,
      `/v1beta1/${resource}:testIamPermissions`,
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ options: { requestedPolicyVersion: 3 } });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ policy: { version: 3 }, updateMask: "bindings" });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "rate limited" } }, 429, { "Retry-After": "0" }) : json({ name: "ok" })
    );
    const client = new BigQueryConnectionClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getConnection("projects/p/locations/l/connections/c")).resolves.toEqual({ name: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "backend down" } }, 503));
    const client = new BigQueryConnectionClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.deleteConnection("projects/p/locations/l/connections/c").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "backend down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const client = new BigQueryConnectionClient({ fetch, maxRetries: 3 });
    await expect(client.getConnection("projects/p/locations/l/connections/c")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new BigQueryConnectionClient({ fetch, maxRetries: 0 });
    await expect(client.getConnection("projects/p/locations/l/connections/c")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects empty path parameters, non-HTTP bases and CRLF header injection", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new BigQueryConnectionClient({ fetch });
    await expect(client.getConnection("")).rejects.toThrow("Missing path parameter: name");
    expect(calls).toHaveLength(0);

    expect(() => new BigQueryConnectionClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1beta1/x")).toThrow(
      "Unsupported protocol"
    );

    const injected = new BigQueryConnectionClient({ fetch, headers: { "X-Test": "a\r\nX-Evil: 1" } });
    await expect(injected.getConnection("projects/p/locations/l/connections/c")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new BigQueryConnectionClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getConnection("projects/p/locations/l/connections/c", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("get_connection handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "projects/p/locations/l/connections/c" }));
    const tools = createMcpTools(new BigQueryConnectionClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_connection");
    if (!tool) {
      throw new Error("get_connection tool missing");
    }
    const result = await tool.handler({ name: "projects/p/locations/l/connections/c" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      name: "projects/p/locations/l/connections/c",
    });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new BigQueryConnectionClient({ fetch }));
    const invalid = await server.callTool("list_connections", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_connections", { parent: "projects/p/locations/l" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("set_iam_policy forwards policy content to the API", async () => {
    let received = "";
    const { fetch } = mockFetch((_url, init) => {
      received = typeof init?.body === "string" ? init.body : "";
      return json({ version: 3 });
    });
    const server = createMcpServer(new BigQueryConnectionClient({ fetch }));
    const result = await server.callTool("set_iam_policy", {
      resource: "projects/p/locations/l/connections/c",
      body: { policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@b.c"] }] } },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(received)).toEqual({
      policy: { version: 3, bindings: [{ role: "roles/viewer", members: ["user:a@b.c"] }] },
    });
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new BigQueryConnectionClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
    expect(server.name).toBe("apisguru-apis-googleapis.com-bigqueryconnection-v1beta1-openapi");
    expect(server.version).toBe("0.0.1");
  });
});
