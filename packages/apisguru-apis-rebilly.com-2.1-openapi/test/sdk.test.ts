import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MissingParameterError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /customers");
    expect(keys).toContain("POST /transactions/{id}/refund");
    expect(keys).toContain("PATCH /tags/{tag}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/customers/{id}/timeline/{messageId}", { id: "abc", messageId: "m 1" })).toBe(
      "/customers/abc/timeline/m%201"
    );
    expect(() => fillPath("/customers/{id}")).toThrow(MissingParameterError);
  });
});

describe("OrchidClient", () => {
  test("call() sends the API key header and resolves the templated path", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "cust-1", primaryAddress: { firstName: "John" } }));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const customer = await client.call<{ id: string }>("GetCustomer", { path: { id: "cust-1" } });
    expect(customer.id).toBe("cust-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.rebilly.com/customers/cust-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("REB-API-KEY")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "inv-1" }, 201));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.call("PostInvoiceItem", {
      path: { id: "inv-1" },
      query: { limit: 20, expand: "customer", empty: "" },
      body: { type: "debit", unitPrice: 5 },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/invoices/inv-1/items");
    expect(url.searchParams.get("limit")).toBe("20");
    expect(url.searchParams.get("expand")).toBe("customer");
    expect(url.searchParams.has("empty")).toBe(false);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ type: "debit", unitPrice: 5 });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("GetCustomerCollection")).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("GetPlanCollection").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("GetToken", { path: { token: "t" } })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("GetTag", { path: { tag: "vip" } })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("GetSearch", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unknown operations", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/customers")).toThrow("Unsupported protocol");
    await expect(client.call("NoSuchOperation")).rejects.toThrow("Unknown operation");
  });

  test("send() dispatches by method and path", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.send("DELETE", "/customers/{id}", { path: { id: "c-1" }, query: { targetCustomerId: "c-2" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/customers/c-1");
    expect(url.searchParams.get("targetCustomerId")).toBe("c-2");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const customerTool = MCP_TOOLS.find((tool) => tool.operationId === "GetCustomer");
    expect(customerTool?.inputSchema.safeParse({ id: "c-1" }).success).toBe(true);
    expect(customerTool?.inputSchema.safeParse({}).success).toBe(false);
  });

  test("handler executes the SDK call for a path operation", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "plan-1", name: "Gold" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "GetPlan");
    if (!tool) {
      throw new Error("GetPlan tool missing");
    }
    const result = await tool.handler({ id: "plan-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":\"plan-1\",\"name\":\"Gold\"}");
    expect(calls[0]?.url).toBe("https://api.rebilly.com/plans/plan-1");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_plan", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_plan", { id: "plan-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
