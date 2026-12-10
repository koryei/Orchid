import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OPERATIONS,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  findOperation,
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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body: (init?.body as string | null) ?? null });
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
  test("covers every OpenAPI operation with unique operationIds", () => {
    expect(SDK_ENDPOINTS).toHaveLength(67);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(67);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(67);
    expect(findOperation("analyticsadmin.accounts.list")?.method).toBe("GET");
    expect(findOperation("analyticsadmin.accounts.list")?.path).toBe("/v1alpha/accounts");
    expect(findOperation("does.not.exist")).toBeUndefined();
  });

  test("derives path parameters from URL templates", () => {
    const op = OPERATIONS.find((entry) => entry.operationId === "analyticsadmin.properties.subpropertyEventFilters.patch");
    expect(op?.pathParams).toEqual(["name"]);
    expect(op?.query).toEqual(["updateMask"]);
    expect(op?.hasBody).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("accounts.list sends GET to the default Google Analytics Admin host", async () => {
    const { fetch, calls } = mockFetch(() => json({ accounts: [{ name: "accounts/100" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.call<{ accounts: { name: string }[] }>("analyticsadmin.accounts.list", {
      query: { pageSize: 10, showDeleted: true },
    });
    expect(result.accounts[0]?.name).toBe("accounts/100");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://analyticsadmin.googleapis.com");
    expect(url.pathname).toBe("/v1alpha/accounts");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("showDeleted")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("substitutes path parameters and forwards the OAuth bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "properties/123/subpropertyEventFilters/456" }));
    const client = createClient({ fetch, accessToken: "token-abc" });
    await client.call("analyticsadmin.properties.subpropertyEventFilters.get", {
      path: { name: "properties/123/subpropertyEventFilters/456" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/properties/123/subpropertyEventFilters/456");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("PATCH sends a JSON body and updateMask query", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "properties/1/subpropertyEventFilters/2" }));
    const client = new OrchidClient({ fetch });
    await client.call("analyticsadmin.properties.subpropertyEventFilters.patch", {
      path: { name: "properties/1/subpropertyEventFilters/2" },
      query: { updateMask: "displayName" },
      body: { displayName: "Filter" },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "Filter" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("displayName");
  });

  test("appends array query parameters once per item", async () => {
    const { fetch, calls } = mockFetch(() => json({ accessBindings: [] }));
    const client = new OrchidClient({ fetch, apiKey: "key-123" });
    await client.call("analyticsadmin.properties.accessBindings.batchGet", {
      path: { parent: "properties/42" },
      query: { names: ["properties/42/accessBindings/1", "properties/42/accessBindings/2"] },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/properties/42/accessBindings:batchGet");
    expect(url.searchParams.getAll("names")).toEqual([
      "properties/42/accessBindings/1",
      "properties/42/accessBindings/2",
    ]);
    expect(url.searchParams.get("key")).toBe("key-123");
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ properties: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("analyticsadmin.properties.list")).resolves.toEqual({ properties: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("analyticsadmin.properties.list").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("analyticsadmin.accounts.list")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("analyticsadmin.accountSummaries.list")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and cross-origin base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v1alpha/{name}")).toThrow("Missing path parameter: name");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1alpha/accounts")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects path traversal in path parameter values", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v1alpha/{name}", { name: "../../etc/passwd" })).toThrow("Invalid path parameter");
    expect(() => client.buildUrl("/v1alpha/{name}", { name: "a\r\nb" })).toThrow("Invalid path parameter");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("analyticsadmin.accounts.list", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("unknown operationIds are rejected", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("analyticsadmin.unknown.method")).rejects.toThrow("Unknown operation");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(67);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(67);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("accounts_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ accounts: [{ name: "accounts/1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "analyticsadmin.accounts.list");
    if (!tool) {
      throw new Error("accounts.list tool missing");
    }
    const result = await tool.handler({ pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"accounts\":[{\"name\":\"accounts/1\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("5");
  });

  test("subproperty event filter handlers validate input and report HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("properties_subpropertyeventfilters_get", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("properties_subpropertyeventfilters_get", {
      name: "properties/1/subpropertyEventFilters/2",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(67);
  });
});
