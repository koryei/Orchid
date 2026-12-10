import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SecurityCenterClient,
  createClient,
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

const operationPage = {
  operations: [
    { name: "organizations/123/operations/abc", done: false, metadata: { verb: "create" } },
    { name: "organizations/123/operations/def", done: true, response: { ok: true } },
  ],
  nextPageToken: "token-2",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "DELETE /v1p1alpha1/{name}",
      "GET /v1p1alpha1/{name}",
      "POST /v1p1alpha1/{name}:cancel",
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "securitycenter.organizations.operations.delete",
      "securitycenter.organizations.operations.list",
      "securitycenter.organizations.operations.cancel",
    ]);
  });
});

describe("SecurityCenterClient", () => {
  test("listOperations hits the operation collection and decodes the page", async () => {
    const { fetch, calls } = mockFetch(() => json(operationPage));
    const client = new SecurityCenterClient({ fetch });
    const page = await client.listOperations("organizations/123");
    expect(page.nextPageToken).toBe("token-2");
    expect(page.operations).toHaveLength(2);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://securitycenter.googleapis.com/v1p1alpha1/organizations/123");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listOperations forwards filter, pageSize and pageToken as query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [] }));
    const client = createClient({ fetch });
    await client.listOperations("organizations/123", {
      filter: "done=true",
      pageSize: 25,
      pageToken: "next",
      prettyPrint: false,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("filter")).toBe("done=true");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("next");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
  });

  test("deleteOperation issues DELETE on the operation name", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SecurityCenterClient({ fetch });
    const result = await client.deleteOperation("organizations/123/operations/abc");
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1p1alpha1/organizations/123/operations/abc"
    );
  });

  test("cancelOperation POSTs to the :cancel verb suffix", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SecurityCenterClient({ fetch });
    await client.cancelOperation("organizations/123/operations/abc", { quotaUser: "tester" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/v1p1alpha1/organizations/123/operations/abc:cancel");
    expect(url.searchParams.get("quotaUser")).toBe("tester");
  });

  test("sends bearer token and api key headers when configured", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SecurityCenterClient({ fetch, accessToken: "tkn", apiKey: "key-1" });
    await client.deleteOperation("organizations/1/operations/2");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tkn");
    expect(calls[0]?.headers.get("X-Goog-Api-Key")).toBe("key-1");
  });

  test("rejects path traversal and control characters in resource names", async () => {
    const client = new SecurityCenterClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/v1p1alpha1/{name}", { name: "../secret" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/v1p1alpha1/{name}", { name: "a\r\nb" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/v1p1alpha1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps the configured base path", () => {
    expect(() =>
      new SecurityCenterClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1p1alpha1/x")
    ).toThrow("Unsupported protocol");
    const client = new SecurityCenterClient({ baseUrl: "https://example.test/api/" });
    expect(client.buildUrl("/v1p1alpha1/name").toString()).toBe(
      "https://example.test/api/v1p1alpha1/name"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" })
        : json({ operations: [] })
    );
    const client = new SecurityCenterClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations("organizations/1")).resolves.toEqual({ operations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new SecurityCenterClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations("organizations/1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "missing" } }, 404));
    const client = new SecurityCenterClient({ fetch, maxRetries: 3 });
    await expect(client.deleteOperation("organizations/1/operations/2")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new SecurityCenterClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations("organizations/1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new SecurityCenterClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations("organizations/1", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new SecurityCenterClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.deleteOperation("organizations/1/operations/2")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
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
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("organizations_operations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(operationPage));
    const tools = createMcpTools(new SecurityCenterClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "organizations_operations_list");
    if (!tool) {
      throw new Error("organizations_operations_list tool missing");
    }
    const result = await tool.handler({ name: "organizations/123", pageSize: 10 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(operationPage);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("10");
  });

  test("organizations_operations_cancel maps xgafv to the $.xgafv query name", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new SecurityCenterClient({ fetch }));
    const result = await server.callTool("organizations_operations_cancel", {
      name: "organizations/123/operations/abc",
      xgafv: "2",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$.xgafv")).toBe("2");
  });

  test("validates inputs and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "nope" } }, 401));
    const server = createMcpServer(new SecurityCenterClient({ fetch, maxRetries: 0 }));
    const missingName = await server.callTool("organizations_operations_delete", {});
    expect(missingName.isError).toBe(true);
    const injected = await server.callTool("organizations_operations_delete", {
      name: "../../etc/passwd",
    });
    expect(injected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("organizations_operations_delete", {
      name: "organizations/123/operations/abc",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new SecurityCenterClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-securitycenter-v1p1alpha1-openapi");
  });
});
