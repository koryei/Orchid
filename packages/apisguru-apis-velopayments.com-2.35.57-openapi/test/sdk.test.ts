import { describe, expect, it } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface RecordedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

interface MockOptions {
  readonly status?: number;
  readonly body?: string;
  readonly contentType?: string;
  readonly headers?: Record<string, string>;
  readonly queue?: readonly { status: number; body?: string; headers?: Record<string, string> }[];
}

function mockFetch(options: MockOptions = {}): { fetch: typeof fetch; requests: RecordedRequest[] } {
  const requests: RecordedRequest[] = [];
  const queue = [...(options.queue ?? [])];
  const fetchImpl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers);
    requests.push({
      url,
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
    });
    const next = queue.shift();
    const status = next?.status ?? options.status ?? 200;
    const body = next?.body ?? options.body ?? "{}";
    return new Response(status === 204 ? null : body, {
      status,
      headers: {
        "Content-Type": options.contentType ?? "application/json",
        ...(options.headers ?? {}),
        ...(next?.headers ?? {}),
      },
    });
  };
  return { fetch: fetchImpl as unknown as typeof fetch, requests };
}

describe("SDK_ENDPOINTS", () => {
  it("covers every OpenAPI operation exactly once with unique operation ids", () => {
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(90);
    const key = `${SDK_ENDPOINTS[0]?.method} ${SDK_ENDPOINTS[0]?.path}`;
    expect(key).toBe("POST /v1/authenticate");
    expect(SDK_ENDPOINTS.some((e) => e.method === "GET" && e.path === "/v4/payees")).toBe(true);
  });
});

describe("OrchidClient", () => {
  it("performs GET requests with query parameters and bearer auth", async () => {
    const mock = mockFetch({ body: JSON.stringify({ content: [] }) });
    const client = new OrchidClient({ accessToken: "token-123", fetch: mock.fetch });
    const result = await client.call<{ content: unknown[] }>("listPayeesV4", {
      query: { payorId: "0a818933-087d-47f2-ad83-2f986ed087eb", pageSize: 25, empty: "" },
    });
    expect(result.content).toEqual([]);
    expect(mock.requests).toHaveLength(1);
    const request = mock.requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.url).toContain("/v4/payees?payorId=0a818933-087d-47f2-ad83-2f986ed087eb&pageSize=25");
    expect(request?.url).not.toContain("empty=");
    expect(request?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  it("substitutes and encodes path parameters", async () => {
    const mock = mockFetch({ body: JSON.stringify({ payeeId: "abc" }) });
    const client = new OrchidClient({ fetch: mock.fetch });
    await client.call("getPayeeByIdV4", { path: { payeeId: "2aa5d7e0" }, query: { sensitive: true } });
    expect(mock.requests[0]?.url).toBe(
      "https://api.sandbox.velopayments.com/v4/payees/2aa5d7e0?sensitive=true"
    );
  });

  it("throws when a path parameter is missing", async () => {
    const mock = mockFetch();
    const client = new OrchidClient({ fetch: mock.fetch });
    await expect(client.call("getPayeeByIdV4")).rejects.toThrow(/Missing path parameter: payeeId/);
    expect(mock.requests).toHaveLength(0);
  });

  it("sends JSON bodies for POST operations", async () => {
    const mock = mockFetch({ status: 204, body: "" });
    const client = new OrchidClient({ fetch: mock.fetch });
    const result = await client.call("withdrawPayment", {
      path: { paymentId: "b39264fc" },
      body: { reason: "payment submitted in error" },
    });
    expect(result).toBeUndefined();
    const request = mock.requests[0];
    expect(request?.method).toBe("POST");
    expect(request?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(request?.body ?? "{}")).toEqual({ reason: "payment submitted in error" });
  });

  it("retries 429 responses honouring Retry-After and then succeeds", async () => {
    const mock = mockFetch({
      queue: [
        { status: 429, body: JSON.stringify({ error: "slow down" }), headers: { "Retry-After": "0" } },
        { status: 200, body: JSON.stringify({ ok: true }) },
      ],
    });
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.call<{ ok: boolean }>("getSelf");
    expect(result.ok).toBe(true);
    expect(mock.requests).toHaveLength(2);
  });

  it("surfaces non-retryable failures as ApiError with status and body", async () => {
    const mock = mockFetch({ status: 404, body: JSON.stringify({ message: "not found" }) });
    const client = new OrchidClient({ fetch: mock.fetch });
    try {
      await client.call("getPayeeByIdV4", { path: { payeeId: "missing" } });
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(404);
      expect(apiError.body).toEqual({ message: "not found" });
    }
  });

  it("rejects header values containing CRLF sequences", async () => {
    const mock = mockFetch();
    const client = new OrchidClient({ fetch: mock.fetch });
    await expect(
      client.request("GET", "/v2/users/self", { headers: { "X-Test": "a\r\nInjected: 1" } })
    ).rejects.toThrow(/CRLF/);
    expect(mock.requests).toHaveLength(0);
  });
});

describe("MCP tools", () => {
  it("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "withdrawPayment");
    expect(tool).toBeDefined();
    expect(tool?.method).toBe("POST");
    expect(tool?.path).toBe("/v1/payments/{paymentId}/withdraw");
    const parsed = tool?.inputSchema.safeParse({ path: { paymentId: "abc" }, body: { reason: "x" } });
    expect(parsed?.success).toBe(true);
    const rejected = tool?.inputSchema.safeParse({ path: { paymentId: "abc" }, unknownField: 1 });
    expect(rejected?.success).toBe(false);
  });

  it("executes the handler through the SDK client", async () => {
    const mock = mockFetch({ body: JSON.stringify({ users: [] }) });
    const client = new OrchidClient({ accessToken: "t", fetch: mock.fetch });
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.operationId === "listUsers");
    const result = await tool?.handler({ query: { status: "DISABLED", pageSize: 2 } });
    expect(result?.isError).toBeUndefined();
    expect(result?.content[0]?.text).toBe(JSON.stringify({ users: [] }));
    expect(mock.requests[0]?.url).toContain("/v2/users?status=DISABLED&pageSize=2");
  });

  it("returns an error result for invalid input and for HTTP failures", async () => {
    const mock = mockFetch({ status: 401, body: JSON.stringify({ message: "unauthorized" }) });
    const client = new OrchidClient({ fetch: mock.fetch });
    const server = createMcpServer(client);
    const invalid = await server.callTool("getPayeeByIdV4", { path: {} });
    expect(invalid.isError).toBe(true);
    const failed = await server.callTool("getPayeeByIdV4", { path: { payeeId: "abc" } });
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text).toContain("401");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools().length).toBe(SDK_ENDPOINTS.length);
  });
});
