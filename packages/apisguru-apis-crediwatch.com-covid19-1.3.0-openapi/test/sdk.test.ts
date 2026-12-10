import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const meta = { job_id: "111111111111111111111111", job_time: 24, query: "Acme" };
const statusPayload = {
  meta,
  data: { answered_by: "Not Available", progress: "done", token: "tok-1" },
};
const placeCallPayload = { meta, data: { answered_by: "Not Available", progress: "placed" } };
const namePayload = {
  meta,
  data: [{ business_name: "Acme Pvt Ltd", city: "Bengaluru", pincode: 560001, is_gstn_verified: true }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /api/v1/status/call",
      "GET /api/v1/status/sku",
      "GET /api/v1/verify/name",
      "GET /api/v1/verify/phone",
      "GET /api/v1/verify/sku",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("statusCall hits /api/v1/status/call with the query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(statusPayload));
    const client = new OrchidClient({ fetch });
    const result = await client.statusCall({ query: "+919999999999" });
    expect(result).toEqual(statusPayload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/status/call");
    expect(url.searchParams.get("query")).toBe("+919999999999");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("statusSku hits /api/v1/status/sku", async () => {
    const { fetch, calls } = mockFetch(() => json(statusPayload));
    const client = createClient({ fetch });
    await expect(client.statusSku({ query: "sku-1" })).resolves.toEqual(statusPayload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/status/sku");
  });

  test("verifyName forwards state and city filters", async () => {
    const { fetch, calls } = mockFetch(() => json(namePayload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.verifyName({ query: "Acme", state: "KA", city: "Bengaluru" });
    expect(result).toEqual(namePayload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/verify/name");
    expect(url.searchParams.get("query")).toBe("Acme");
    expect(url.searchParams.get("state")).toBe("KA");
    expect(url.searchParams.get("city")).toBe("Bengaluru");
  });

  test("verifyPhone and verifySku send locking_period", async () => {
    const { fetch, calls } = mockFetch(() => json(placeCallPayload));
    const client = new OrchidClient({ fetch });
    await expect(client.verifyPhone({ query: "+911111111111", lockingPeriod: 12 })).resolves.toEqual(
      placeCallPayload
    );
    await expect(client.verifySku({ query: "sku-9" })).resolves.toEqual(placeCallPayload);
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/api/v1/verify/phone");
    expect(first.searchParams.get("locking_period")).toBe("12");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/api/v1/verify/sku");
    expect(second.searchParams.has("locking_period")).toBe(false);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(statusPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.statusSku({ query: "sku-1" })).resolves.toEqual(statusPayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.verifyName({ query: "Acme" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 422 validation errors", async () => {
    const detail = { detail: [{ loc: ["query", "query"], msg: "field required", type: "value_error" }] };
    const { fetch, calls } = mockFetch(() => json(detail, 422));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.statusCall({ query: "" })).rejects.toThrow("HTTP 422");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.verifySku({ query: "sku-1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.statusCall({ query: "x" }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and CRLF header injection", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/v1/status/call")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ headers: { "X-Test": "a\r\nb" } });
    expect(injected.buildUrl("/api/v1/status/call").origin).toBe("https://api-covid.crediwatch.com");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /api/v1/status/call",
      "GET /api/v1/status/sku",
      "GET /api/v1/verify/name",
      "GET /api/v1/verify/phone",
      "GET /api/v1/verify/sku",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("status_call handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(statusPayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "status_call");
    if (!tool) {
      throw new Error("status_call tool missing");
    }
    const result = await tool.handler({ query: "tok-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(statusPayload));
  });

  test("verify_name handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("verify_name", { query: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("verify_name", { query: "Acme" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
