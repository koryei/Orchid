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
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v1/shoppers/subaccount",
      "DELETE /v1/shoppers/{shopperId}",
      "GET /v1/shoppers/{shopperId}",
      "POST /v1/shoppers/{shopperId}",
      "PUT /v1/shoppers/{shopperId}/factors/password",
      "GET /v1/shoppers/{shopperId}/status",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getShopper sends GET with encoded path and includes query", async () => {
    const payload = {
      shopperId: "1234567890",
      nameFirst: "Ada",
      nameLast: "Lovelace",
      email: "ada@example.com",
      marketId: "en-US",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "k", apiSecret: "s" });
    const shopper = await client.getShopper("1234 567", { includes: ["customerId"] });
    expect(shopper).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/shoppers/1234%20567");
    expect(url.searchParams.get("includes")).toBe("customerId");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("sso-key k:s");
  });

  test("createSubaccount posts the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ shopperId: "9988776655", customerId: "uuid" }));
    const client = createClient({ fetch });
    const result = await client.createSubaccount({
      email: "new@example.com",
      password: "P@55w0rd+",
      nameFirst: "Grace",
      nameLast: "Hopper",
      marketId: "en-GB",
    });
    expect(result.shopperId).toBe("9988776655");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      email: "new@example.com",
      password: "P@55w0rd+",
      nameFirst: "Grace",
      nameLast: "Hopper",
      marketId: "en-GB",
    });
  });

  test("updateShopper posts the mutable profile fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ shopperId: "1234567890" }));
    const client = new OrchidClient({ fetch });
    await client.updateShopper("1234567890", { email: "a@b.co", nameFirst: "Alan" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/shoppers/1234567890");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ email: "a@b.co", nameFirst: "Alan" });
  });

  test("changePassword puts the secret payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ shopperId: "1234567890" }));
    const client = new OrchidClient({ fetch });
    await client.changePassword("1234567890", { secret: "N3w-P@ss" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/shoppers/1234567890/factors/password");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ secret: "N3w-P@ss" });
  });

  test("deleteShopper resolves on 204 and forwards auditClientIp", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteShopper("1234567890", { auditClientIp: "10.0.0.1" })
    ).resolves.toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("auditClientIp")).toBe("10.0.0.1");
  });

  test("getStatus returns the billing state and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({ billingState: "ACTIVE" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const status = await client.getStatus("1234567890", { auditClientIp: "127.0.0.1" });
    expect(status.billingState).toBe("ACTIVE");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/shoppers/1234567890/status");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "RATE_LIMIT", retryAfterSec: 1 }, 429, { "Retry-After": "0" })
        : json({ billingState: "INACTIVE" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getStatus("1234567890", { auditClientIp: "1.1.1.1" })).resolves.toEqual({
      billingState: "INACTIVE",
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "INTERNAL", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getShopper("1234567890").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "INTERNAL", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "INVALID", message: "bad" }, 422));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getShopper("1234567890")).rejects.toThrow("HTTP 422");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getShopper("1234567890")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getShopper("1234567890", {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({ shopperId: "1" }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getShopper("1234567890")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /v1/shoppers/subaccount",
      "DELETE /v1/shoppers/{shopperId}",
      "GET /v1/shoppers/{shopperId}",
      "POST /v1/shoppers/{shopperId}",
      "PUT /v1/shoppers/{shopperId}/factors/password",
      "GET /v1/shoppers/{shopperId}/status",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_shopper handler executes the SDK call", async () => {
    const payload = {
      shopperId: "1234567890",
      nameFirst: "Ada",
      nameLast: "Lovelace",
      email: "ada@example.com",
      marketId: "en-US",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_shopper");
    if (!tool) {
      throw new Error("get_shopper tool missing");
    }
    const result = await tool.handler({ shopperId: "1234567890", includes: ["customerId"] });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("includes")).toBe("customerId");
  });

  test("create_subaccount handler validates input strictly", async () => {
    const { fetch, calls } = mockFetch(() => json({ shopperId: "5554443333" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_subaccount", { email: "nope" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("create_subaccount", {
      email: "ok@example.com",
      password: "P@55w0rd+",
      nameFirst: "Grace",
      nameLast: "Hopper",
    });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("delete_shopper requires the audit client IP", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("delete_shopper", { shopperId: "1234567890" });
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("delete_shopper", {
      shopperId: "1234567890",
      auditClientIp: "10.1.2.3",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("204 No Content");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("auditClientIp")).toBe("10.1.2.3");
  });

  test("reports HTTP failures and unknown tools as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "INTERNAL", message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_shopper_status", {
      shopperId: "1234567890",
      auditClientIp: "1.1.1.1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
