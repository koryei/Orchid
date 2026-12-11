import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AuthorizationServerCollection,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const base = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

const item = { ...base, authsid: "auth-1" };

const COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain(`GET ${COLLECTION}`);
    expect(keys).toContain(`HEAD ${COLLECTION}/{authsid}`);
    expect(keys).toContain(`GET ${COLLECTION}/{authsid}`);
    expect(keys).toContain(`PUT ${COLLECTION}/{authsid}`);
    expect(keys).toContain(`PATCH ${COLLECTION}/{authsid}`);
    expect(keys).toContain(`DELETE ${COLLECTION}/{authsid}`);
    expect(keys).toContain(`POST ${COLLECTION}/{authsid}/listSecrets`);
    expect(keys).toHaveLength(7);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("lists authorization servers with paging parameters and bearer auth", async () => {
    const payload = { value: [{ id: "a", name: "auth-1" }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result: AuthorizationServerCollection = await client.authorizationServerListByService({
      ...base,
      filter: "name eq 'a'",
      top: 5,
      skip: 10,
    });
    expect(result.value).toEqual([{ id: "a", name: "auth-1" }]);
    expect(result.count).toBe(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-1");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/authorizationServers"
    );
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(url.searchParams.get("$filter")).toBe("name eq 'a'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("10");
  });

  test("reads the ETag header through the HEAD entity tag call", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"abc123\"" } }));
    const client = createClient({ fetch });
    const result = await client.authorizationServerGetEntityTag(item);
    expect(result.etag).toBe("\"abc123\"");
    expect(result.status).toBe(200);
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/authorizationServers/auth-1")).toBe(true);
  });

  test("gets a single authorization server", async () => {
    const server = { id: "/subscriptions/sub-1/authorizationServers/auth-1", name: "auth-1" };
    const { fetch, calls } = mockFetch(() => json(server));
    const client = new OrchidClient({ fetch });
    const result = await client.authorizationServerGet(item);
    expect(result.id).toBe(server.id);
    expect(result.name).toBe("auth-1");
    expect(calls[0]?.method).toBe("GET");
  });

  test("creates or updates with a JSON body and If-Match header", async () => {
    const body = { properties: { displayName: "Contoso" } };
    const { fetch, calls } = mockFetch(() => json({ id: "created", ...body }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.authorizationServerCreateOrUpdate(item, body, { ifMatch: "etag-1" });
    expect(result.id).toBe("created");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("patches an existing authorization server", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "updated" }));
    const client = new OrchidClient({ fetch });
    const result = await client.authorizationServerUpdate(
      item,
      { properties: { description: "d" } },
      { ifMatch: "e" }
    );
    expect(result.id).toBe("updated");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("e");
  });

  test("deletes and tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.authorizationServerDelete(item)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("lists secrets via POST", async () => {
    const { fetch, calls } = mockFetch(() => json({ clientSecret: "s3cr3t" }));
    const client = new OrchidClient({ fetch });
    const result = await client.authorizationServerListSecrets(item);
    expect(result.clientSecret).toBe("s3cr3t");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/authorizationServers/auth-1/listSecrets")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "throttled" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.authorizationServerListByService(base);
    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.authorizationServerGet(item).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.authorizationServerGet(item)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.authorizationServerGet(item)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.authorizationServerGet(item, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks path traversal in resource identifiers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.authorizationServerGet({ ...item, authsid: "../secrets" })).rejects.toThrow(
      "Invalid authsid"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/authorizationServers")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.authorizationServerGet(item)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(MCP_TOOLS).toHaveLength(7);
    expect(new Set(keys).size).toBe(7);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "auth-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "authorization_server_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(base);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"auth-1\"}]}");
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("authorization_server_get", { ...item, authsid: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("authorization_server_get", item);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("delete tool resolves an ok marker on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("authorization_server_delete", { ...item, ifMatch: "etag-9" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-9");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
