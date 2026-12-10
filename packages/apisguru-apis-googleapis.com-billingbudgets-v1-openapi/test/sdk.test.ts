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

const ACCOUNT = "billingAccounts/012345-6789AB-CDEF01";
const BUDGET_NAME = `${ACCOUNT}/budgets/b1`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "GET /v1/{parent}/budgets",
      "POST /v1/{parent}/budgets",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("billingbudgets."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getBudget encodes the resource name and sends auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: BUDGET_NAME, displayName: "Ops" }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const budget = await client.getBudget(BUDGET_NAME, { prettyPrint: true });
    expect(budget.name).toBe(BUDGET_NAME);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe(
      "https://billingbudgets.googleapis.com/v1/billingAccounts/012345-6789AB-CDEF01/budgets/b1?prettyPrint=true"
    );
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("listBudgets forwards paging, scope and API key query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ budgets: [], nextPageToken: "next" }));
    const client = createClient({ fetch, apiKey: "client-key" });
    const page = await client.listBudgets(ACCOUNT, {
      pageSize: 25,
      pageToken: "cursor",
      scope: "projects/demo",
    });
    expect(page.nextPageToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/billingAccounts/012345-6789AB-CDEF01/budgets");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("cursor");
    expect(url.searchParams.get("scope")).toBe("projects/demo");
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("createBudget posts a JSON body with content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: BUDGET_NAME, displayName: "New" }));
    const client = new OrchidClient({ fetch });
    const created = await client.createBudget(ACCOUNT, {
      displayName: "New",
      amount: { specifiedAmount: { currencyCode: "USD", units: "100" } },
    });
    expect(created.displayName).toBe("New");
    expect(calls[0]?.method).toBe("POST");
    const call = calls[0];
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    const sent: unknown = JSON.parse(call?.body ?? "{}");
    expect(sent).toEqual({
      displayName: "New",
      amount: { specifiedAmount: { currencyCode: "USD", units: "100" } },
    });
  });

  test("updateBudget sends PATCH with the update mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: BUDGET_NAME, displayName: "Patched" }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateBudget(BUDGET_NAME, { displayName: "Patched" }, { updateMask: "displayName" });
    expect(updated.displayName).toBe("Patched");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.pathname).toBe("/v1/billingAccounts/012345-6789AB-CDEF01/budgets/b1");
    expect(url.searchParams.get("updateMask")).toBe("displayName");
    expect(calls[0]?.body).toBe('{"displayName":"Patched"}');
  });

  test("deleteBudget issues DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteBudget(BUDGET_NAME);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(
      "https://billingbudgets.googleapis.com/v1/billingAccounts/012345-6789AB-CDEF01/budgets/b1"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "rate limited" } }, 429, { "Retry-After": "0" }) : json({ name: BUDGET_NAME })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getBudget(BUDGET_NAME)).resolves.toEqual({ name: BUDGET_NAME });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBudgets(ACCOUNT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "permission denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getBudget(BUDGET_NAME)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listBudgets(ACCOUNT)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getBudget(BUDGET_NAME, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP base URLs and protocol-relative paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient().buildUrl("//evil.test/v1/x")).toThrow("Protocol-relative path blocked");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getBudget(BUDGET_NAME)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("requires every path parameter to be supplied", async () => {
    const client = new OrchidClient();
    await expect(client.getBudget("")).rejects.toThrow("Missing path parameter");
    await expect(client.listBudgets("")).rejects.toThrow("Missing path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "GET /v1/{parent}/budgets",
      "POST /v1/{parent}/budgets",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_budget handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: BUDGET_NAME, displayName: "Ops" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_budget");
    if (!tool) {
      throw new Error("get_budget tool missing");
    }
    const result = await tool.handler({ name: BUDGET_NAME });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: BUDGET_NAME, displayName: "Ops" });
    expect(calls).toHaveLength(1);
  });

  test("list_budgets handler forwards paging options", async () => {
    const { fetch, calls } = mockFetch(() => json({ budgets: [{ name: BUDGET_NAME }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("list_budgets", { parent: ACCOUNT, pageSize: 5 });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ budgets: [{ name: BUDGET_NAME }] });
  });

  test("create_budget validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad request" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_budget", { parent: ACCOUNT });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_budget", { parent: ACCOUNT, budget: { displayName: "X" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("update_budget and delete_budget handlers reach the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/b1") ? json({ name: BUDGET_NAME }) : json({})
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const update = tools.find((entry) => entry.name === "update_budget");
    const remove = tools.find((entry) => entry.name === "delete_budget");
    if (!update || !remove) {
      throw new Error("update/delete tools missing");
    }
    const updated = await update.handler({ name: BUDGET_NAME, budget: { displayName: "Y" }, updateMask: "displayName" });
    expect(updated.isError).toBeUndefined();
    const deleted = await remove.handler({ name: BUDGET_NAME });
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[1]?.url).toBe(
      "https://billingbudgets.googleapis.com/v1/billingAccounts/012345-6789AB-CDEF01/budgets/b1"
    );
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-billingbudgets-v1-openapi");
  });
});

describe("OrchidClient path encoding", () => {
  test("encodes path parameters while preserving resource separators", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.getBudget("billingAccounts/a b/budgets/c?d");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/billingAccounts/a%20b/budgets/c%3Fd");
  });
});
