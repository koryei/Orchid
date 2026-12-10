import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const SUB_ID = "291bba3f-e0a5-47bc-a099-3bdcb2a50a05";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /providers/Microsoft.Resources/operations",
      "GET /subscriptions",
      "GET /subscriptions/{subscriptionId}",
      "GET /subscriptions/{subscriptionId}/locations",
      "GET /tenants",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("tenantsList decodes the tenant payload and sends api-version", async () => {
    const payload = { nextLink: "", value: [{ tenantId: "t-1", id: "/tenants/t-1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.tenantsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://management.azure.com/tenants?api-version=2019-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("subscriptionsGet interpolates the subscription id and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ subscriptionId: SUB_ID, state: "Enabled" }));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const subscription = await client.subscriptionsGet({ subscriptionId: SUB_ID, apiVersion: "2019-11-01" });
    expect(subscription.subscriptionId).toBe(SUB_ID);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB_ID}`);
    expect(url.searchParams.get("api-version")).toBe("2019-11-01");
  });

  test("subscriptionsListLocations hits the nested locations path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "centralus" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.subscriptionsListLocations({ subscriptionId: SUB_ID });
    expect(result.value?.[0]?.name).toBe("centralus");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB_ID}/locations`);
    expect(url.searchParams.get("api-version")).toBe("2019-11-01");
  });

  test("subscriptionsList and operationsList use their documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ nextLink: "", value: [] }));
    const client = new OrchidClient({ fetch });
    await client.subscriptionsList();
    await client.operationsList();
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual(["/subscriptions", "/providers/Microsoft.Resources/operations"]);
  });

  test("sends a bearer token when configured and rejects CRLF injection", async () => {
    const { fetch, calls } = mockFetch(() => json({ nextLink: "", value: [] }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.tenantsList();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    const hostile = new OrchidClient({ fetch, accessToken: "a\r\nX-Evil: 1" });
    await expect(hostile.tenantsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ nextLink: "" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tenantsList()).resolves.toEqual({ nextLink: "" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.subscriptionsList().catch((err: unknown) => err);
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
    await expect(client.subscriptionsGet({ subscriptionId: SUB_ID })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.tenantsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.tenantsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/tenants")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.Resources/operations",
      "GET /subscriptions",
      "GET /subscriptions/{subscriptionId}",
      "GET /subscriptions/{subscriptionId}/locations",
      "GET /tenants",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tenants_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ nextLink: "", value: [{ tenantId: "t-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tenants_list");
    if (!tool) {
      throw new Error("tenants_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"nextLink":"","value":[{"tenantId":"t-1"}]}');
  });

  test("subscriptions_get handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subscriptions_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("subscriptions_get", { subscriptionId: SUB_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("subscriptions_list_locations handler reaches the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "eastasia" }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("subscriptions_list_locations", {
      subscriptionId: SUB_ID,
      apiVersion: "2019-11-01",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/subscriptions/${SUB_ID}/locations`);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
