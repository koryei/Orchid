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
  body: string | undefined;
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /{api_key}/balance-transfers",
      "POST /{api_key}/balance-transfers",
      "GET /{api_key}/credit-transfers",
      "POST /{api_key}/credit-transfers",
      "GET /{api_key}/subaccounts",
      "POST /{api_key}/subaccounts",
      "GET /{api_key}/subaccounts/{subaccount_key}",
      "PATCH /{api_key}/subaccounts/{subaccount_key}",
      "POST /{api_key}/transfer-number",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("retrieveSubaccountsList hits the subaccounts path and decodes JSON", async () => {
    const payload = { _embedded: { subaccounts: [{ api_key: "bbe6222f", name: "A" }] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.retrieveSubaccountsList("acc6111f");
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.nexmo.com/accounts/acc6111f/subaccounts");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends Basic authorization when credentials are configured", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, apiKey: "acc6111f", apiSecret: "s3cret" });
    await client.retrieveSubaccount("acc6111f", "bbe6222f");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("acc6111f:s3cret")}`);
  });

  test("retrieveBalanceTransfers forwards query parameters and repeated subaccounts", async () => {
    const { fetch, calls } = mockFetch(() => json({ _embedded: { balance_transfers: [] } }));
    const client = new OrchidClient({ fetch });
    await client.retrieveBalanceTransfers("acc6111f", {
      start_date: "2019-07-15T13:11:44Z",
      end_date: "2019-07-15T14:11:44Z",
      subaccount: ["sub1", "sub2"],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/accounts/acc6111f/balance-transfers");
    expect(url.searchParams.get("start_date")).toBe("2019-07-15T13:11:44Z");
    expect(url.searchParams.get("end_date")).toBe("2019-07-15T14:11:44Z");
    expect(url.searchParams.get("subaccount")).toBe("sub1,sub2");
  });

  test("transferCredit posts a JSON body with the content type header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ credit_transfer_id: "07b5-46e1", amount: 123.45 })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.transferCredit("acc6111f", {
      from: "7c9738e6",
      to: "ad6dc56f",
      amount: 123.45,
      reference: "audit",
    });
    expect(result.credit_transfer_id).toBe("07b5-46e1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      from: "7c9738e6",
      to: "ad6dc56f",
      amount: 123.45,
      reference: "audit",
    });
  });

  test("modifySubaccount uses PATCH and creates a subaccount via POST", async () => {
    const { fetch, calls } = mockFetch(() => json({ api_key: "bbe6222f", suspended: true }));
    const client = new OrchidClient({ fetch });
    await client.modifySubaccount("acc6111f", "bbe6222f", { suspended: true });
    await client.createSubAccount("acc6111f", { name: "Subaccount department A" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/accounts/acc6111f/subaccounts/bbe6222f");
    expect(calls[1]?.method).toBe("POST");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ name: "Subaccount department A" });
  });

  test("encodes path parameters so traversal segments stay inside the path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.retrieveSubaccount("../evil", "a/b");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/accounts/..%2Fevil/subaccounts/a%2Fb");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json({ api_key: "bbe6222f" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.retrieveSubaccount("acc6111f", "bbe6222f")).resolves.toEqual({
      api_key: "bbe6222f",
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.retrieveSubaccountsList("acc6111f").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ title: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "Invalid API Key" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.retrieveSubaccount("acc6111f", "nope")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.retrieveSubaccountsList("acc6111f")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.retrieveSubaccountsList("acc6111f", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects cross-origin and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subaccounts")).toThrow("Unsupported protocol");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.retrieveSubaccountsList("acc6111f")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("retrieve_subaccounts_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ _embedded: { subaccounts: [] } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "retrieve_subaccounts_list");
    if (!tool) {
      throw new Error("retrieve_subaccounts_list tool missing");
    }
    const result = await tool.handler({ api_key: "acc6111f" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"_embedded":{"subaccounts":[]}}');
  });

  test("transfer_balance handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ title: "Invalid credentials" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("transfer_balance", { api_key: "acc6111f", from: "a" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("transfer_balance", {
      api_key: "acc6111f",
      from: "a",
      to: "b",
      amount: 1,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("transfer_number tool forwards its body to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ number: "235077036", to: "ad6dc56f" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("transfer_number", {
      api_key: "acc6111f",
      number: 23507703696,
      to: "ad6dc56f",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/accounts/acc6111f/transfer-number");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ number: 23507703696, to: "ad6dc56f" });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
