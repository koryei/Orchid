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

const scope = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
  authsid: "oauth2-server",
};

const templateServicePath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers";
const templateServerPath = `${templateServicePath}/{authsid}`;
const servicePath =
  "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service/apim-orchid/authorizationServers";
const serverPath = `${servicePath}/oauth2-server`;

const expectedOperations = [
  `GET ${templateServicePath}`,
  `HEAD ${templateServerPath}`,
  `GET ${templateServerPath}`,
  `PUT ${templateServerPath}`,
  `PATCH ${templateServerPath}`,
  `DELETE ${templateServerPath}`,
  `POST ${templateServerPath}/listSecrets`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(expectedOperations);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAuthorizationServers forwards OData query options and api-version", async () => {
    const payload = { value: [{ name: "oauth2-server" }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, bearerToken: "token-123" });
    const result = await client.listAuthorizationServers({ ...scope, filter: "name eq 'oauth2'", top: 5, skip: 2 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(servicePath);
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'oauth2'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAuthorizationServerEntityTag performs a HEAD and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"abc\"" } }));
    const client = createClient({ fetch });
    const result = await client.getAuthorizationServerEntityTag(scope);
    expect(result.etag).toBe("\"abc\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(serverPath);
  });

  test("getAuthorizationServer percent-encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "server" }));
    const client = new OrchidClient({ fetch });
    await client.getAuthorizationServer({ ...scope, authsid: "a/b c" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${servicePath}/a%2Fb%20c`);
  });

  test("createOrUpdateAuthorizationServer sends a JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "server" }, 201));
    const client = new OrchidClient({ fetch });
    const body = { properties: { displayName: "Server" } };
    await client.createOrUpdateAuthorizationServer({ ...scope, body, ifMatch: "\"etag-1\"" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag-1\"");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateAuthorizationServer patches with the required If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "server" }));
    const client = new OrchidClient({ fetch });
    await client.updateAuthorizationServer({ ...scope, body: { properties: {} }, ifMatch: "*" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("deleteAuthorizationServer resolves on 204 and sends If-Match", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteAuthorizationServer({ ...scope, ifMatch: "\"etag\"" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag\"");
  });

  test("listAuthorizationServerSecrets posts to listSecrets", async () => {
    const { fetch, calls } = mockFetch(() => json({ clientSecret: "s3cr3t" }));
    const client = new OrchidClient({ fetch });
    const secrets = await client.listAuthorizationServerSecrets(scope);
    expect(secrets.clientSecret).toBe("s3cr3t");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${serverPath}/listSecrets`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAuthorizationServers(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getAuthorizationServer(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAuthorizationServer(scope)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getAuthorizationServer(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAuthorizationServer(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/anything")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(injected.getAuthorizationServer(scope)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getAuthorizationServer({ ...scope, authsid: "" })).rejects.toThrow("Missing path parameter");
  });
});

describe("MCP server", () => {
  const listScope = {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
  };

  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(expectedOperations);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("authorization_server_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "oauth2-server" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "authorization_server_get");
    if (!tool) {
      throw new Error("authorization_server_get tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"oauth2-server\"}");
  });

  test("authorization_server_list_by_service validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("authorization_server_list_by_service", { subscriptionId: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("authorization_server_list_by_service", listScope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("authorization_server_delete reports success and unknown tools fail", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("authorization_server_delete", { ...scope, ifMatch: "*" });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("{\"deleted\":true}");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
