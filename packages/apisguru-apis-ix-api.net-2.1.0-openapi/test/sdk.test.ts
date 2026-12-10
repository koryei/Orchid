import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IxApiClient,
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

const sampleAccount = {
  id: "IX:Account:42",
  name: "Moonpeer Inc.",
  state: "production",
  metro_area_network_presence: ["14021"],
  address: {
    country: "US",
    locality: "Mountain View",
    postal_code: "9409",
    street_address: "1600 Amphitheatre Pkwy.",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(78);
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.path.startsWith("/") && entry.method.length > 0)).toBe(
      true
    );
    expect(SDK_ENDPOINTS.filter((entry) => entry.method === "GET")).toHaveLength(43);
    expect(
      SDK_ENDPOINTS.some((entry) => entry.operationId === "network_service_config_cancellation_policy_read")
    ).toBe(true);
  });
});

describe("IxApiClient", () => {
  test("accountsList hits /accounts with filters and a bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json([sampleAccount]));
    const client = new IxApiClient({ fetch, accessToken: "jwt-token" });
    const result = await client.accountsList({ state: "production", id: ["a", "b"] });
    expect(Array.isArray(result)).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/accounts");
    expect(url.searchParams.get("state")).toBe("production");
    expect(url.searchParams.get("id")).toBe("a,b");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer jwt-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("accountsRead encodes the id path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleAccount));
    const client = new IxApiClient({ fetch });
    const account = await client.accountsRead("IX:Account:42");
    expect((account as { state?: string }).state).toBe("production");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v2/accounts/IX%3AAccount%3A42");
  });

  test("accountsCreate sends a JSON body and PATCH uses merge-patch content type", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleAccount, 201));
    const client = new IxApiClient({ fetch });
    await client.accountsCreate({ name: "Moonpeer Inc." });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe("{\"name\":\"Moonpeer Inc.\"}");
    await client.accountsPartialUpdate("42", { name: "Renamed" });
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/merge-patch+json");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/v2/accounts/42");
  });

  test("authTokenCreate returns a token pair", async () => {
    const { fetch, calls } = mockFetch(() => json({ access_token: "a", refresh_token: "r" }, 201));
    const client = createClient({ fetch });
    const token = await client.authTokenCreate({ api_key: "k", api_secret: "s" });
    expect(token.access_token).toBe("a");
    expect(token.refresh_token).toBe("r");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v2/auth/token");
  });

  test("cancellation policy endpoints resolve nested service paths", async () => {
    const policy = { decommission_at: "2024-06-01", charged_until: "2024-06-30" };
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = new IxApiClient({ fetch });
    const service = await client.networkServiceCancellationPolicyRead("12", {
      decommission_at: "2024-06-01",
    });
    expect(service.charged_until).toBe("2024-06-30");
    await client.networkServiceConfigCancellationPolicyRead("34");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/v2/network-services/12/cancellation-policy",
      "/api/v2/network-service-configs/34/cancellation-policy",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("decommission_at")).toBe("2024-06-01");
  });

  test("role assignments use the assignment_id path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "ra-1" }));
    const client = new IxApiClient({ fetch });
    await client.roleAssignmentsRead("ra-1");
    await client.roleAssignmentsDestroy("ra-1");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /api/v2/role-assignments/ra-1",
      "DELETE /api/v2/role-assignments/ra-1",
    ]);
  });

  test("requestOperation dispatches by operationId and rejects unknown ids", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "pass" }));
    const client = new IxApiClient({ fetch });
    const health = await client.requestOperation("api_health_read");
    expect(health).toEqual({ status: "pass" });
    expect(calls).toHaveLength(1);
    await expect(client.requestOperation("does_not_exist")).rejects.toThrow("Unknown operationId");
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new IxApiClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.accountsRead("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.accountsRead("a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/accounts/{id}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and honours a custom base path", () => {
    expect(() => new IxApiClient({ baseUrl: "ftp://example.test" }).buildUrl("/health")).toThrow(
      "Unsupported protocol"
    );
    const client = new IxApiClient({ baseUrl: "https://example.test/api/v2" });
    expect(client.buildUrl("/health").toString()).toBe("https://example.test/api/v2/health");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json([sampleAccount])
    );
    const client = new IxApiClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.accountsList()).resolves.toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "down" }, 503));
    const client = new IxApiClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.accountsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ title: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "Not found." }, 404));
    const client = new IxApiClient({ fetch, maxRetries: 3 });
    await expect(client.accountsRead("missing")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new IxApiClient({ fetch, maxRetries: 0 });
    await expect(client.accountsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const client = new IxApiClient({
      fetch: mockFetch(() => json([])).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.accountsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("health tool executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ status: "pass", releaseId: "2.1.0" }));
    const tools = createMcpTools(new IxApiClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "api_health_read");
    if (!tool) {
      throw new Error("api_health_read tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"status\":\"pass\",\"releaseId\":\"2.1.0\"}");
  });

  test("accounts_read validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ title: "Authentication Credentials Invalid" }, 401)
    );
    const server = createMcpServer(new IxApiClient({ fetch, maxRetries: 0 }));
    const missing = await server.callTool("accounts_read", {});
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const injected = await server.callTool("accounts_read", { id: "../secret" });
    expect(injected.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const failure = await server.callTool("accounts_read", { id: "42" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("network_service_change_request_create posts through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ capacity: 20000 }, 202));
    const server = createMcpServer(new IxApiClient({ fetch }));
    const result = await server.callTool("network_service_change_request_create", {
      id: "12",
      body: { capacity: 20000 },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v2/network-services/12/change-request");
    expect(calls[0]?.body).toBe("{\"capacity\":20000}");
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new IxApiClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-ix-api.net-2.1.0-openapi");
  });
});
