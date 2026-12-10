import { describe, expect, test } from "bun:test";
import { ApiError, NowPaymentsClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { json, mockFetch } from "./mock-http";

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
    }
  });

  test("get_estimated_price handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ amount_from: 3999.5, currency_from: "usd", currency_to: "btc", estimated_amount: 0.17 })
    );
    const tools = createMcpTools(new NowPaymentsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_estimated_price");
    if (!tool) {
      throw new Error("get_estimated_price tool missing");
    }
    const result = await tool.handler({
      amount: "3999.5",
      currency_from: "usd",
      currency_to: "btc",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").estimated_amount).toBe(0.17);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("amount")).toBe("3999.5");
  });

  test("verify_payout validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new NowPaymentsClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("verify_payout", { withdrawalsId: "5000000191" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("verify_payout", {
      withdrawalsId: "../secret",
      verification_code: "123456",
    });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("verify_payout", {
      withdrawalsId: "5000000191",
      verification_code: "123456",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("update_plan forwards only provided fields and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: "ok" }));
    const server = createMcpServer(new NowPaymentsClient({ fetch }));
    const result = await server.callTool("update_plan", { planId: "76215585", title: "test plan" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ title: "test plan" });
    expect(calls[0]?.method).toBe("PATCH");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-nowpayments.io-1.0.0-openapi");
  });
});

describe("retry and abort behaviour", () => {
  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ data: [], limit: 10, page: 0, pagesCount: 0, total: 0 })
    );
    const client = new NowPaymentsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const list = await client.getListOfPayments();
    expect(list.total).toBe(0);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new NowPaymentsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMinimumPaymentAmount({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new NowPaymentsClient({ fetch, maxRetries: 3 });
    await expect(client.getTransfer("1")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal and forwards custom headers", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl = (_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new NowPaymentsClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getSubPartners({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new NowPaymentsClient({
      fetch: mockFetch(() => json({ data: [] })).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getListOfPayments()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});
