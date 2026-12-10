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

const BUDGET_NAME = "billingAccounts/012345-6789AB-CDEF01/budgets/budget-1";
const PARENT = "billingAccounts/012345-6789AB-CDEF01";
const BUDGET = {
  name: BUDGET_NAME,
  displayName: "Monthly spend",
  amount: { specifiedAmount: { currencyCode: "USD", units: "100", nanos: 500_000_000 } },
  thresholdRules: [{ thresholdPercent: 0.9, spendBasis: "CURRENT_SPEND" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "DELETE /v1beta1/{name}",
      "GET /v1beta1/{name}",
      "PATCH /v1beta1/{name}",
      "GET /v1beta1/{parent}/budgets",
      "POST /v1beta1/{parent}/budgets",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("billingbudgets."))).toBe(
      true
    );
  });
});

describe("OrchidClient", () => {
  test("getBudget resolves the path template and decodes the budget", async () => {
    const { fetch, calls } = mockFetch(() => json(BUDGET));
    const client = new OrchidClient({ fetch });
    const budget = await client.getBudget(BUDGET_NAME);
    expect(budget).toEqual(BUDGET);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      `https://billingbudgets.googleapis.com/v1beta1/${BUDGET_NAME}`
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listBudgets forwards paging, scope and system query parameters", async () => {
    const payload = { budgets: [BUDGET], nextPageToken: "next-token" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listBudgets(PARENT, {
      pageSize: 25,
      pageToken: "prev-token",
      scope: "projects/my-project",
      prettyPrint: true,
      quotaUser: "tester",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta1/${PARENT}/budgets`);
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("prev-token");
    expect(url.searchParams.get("scope")).toBe("projects/my-project");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("tester");
  });

  test("createBudget posts a JSON body and returns the created budget", async () => {
    const { fetch, calls } = mockFetch(() => json(BUDGET));
    const client = new OrchidClient({ fetch });
    const created = await client.createBudget(PARENT, { budget: BUDGET });
    expect(created).toEqual(BUDGET);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ budget: BUDGET });
  });

  test("patchBudget sends the update mask and merges the etag header", async () => {
    const { fetch, calls } = mockFetch(() => json(BUDGET));
    const client = new OrchidClient({ fetch, headers: { "X-Goog-Api-Client": "orchid" } });
    const updated = await client.patchBudget(BUDGET_NAME, {
      budget: BUDGET,
      updateMask: "displayName",
    });
    expect(updated).toEqual(BUDGET);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("X-Goog-Api-Client")).toBe("orchid");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ budget: BUDGET, updateMask: "displayName" });
  });

  test("deleteBudget returns the empty payload", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteBudget(BUDGET_NAME)).resolves.toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json(BUDGET)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getBudget(BUDGET_NAME)).resolves.toEqual(BUDGET);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBudget(BUDGET_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "permission denied" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deleteBudget(BUDGET_NAME)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getBudget(BUDGET_NAME)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listBudgets(PARENT, {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://billingbudgets.googleapis.com" });
    expect(() => client.buildUrl("/v1beta1/{name}")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({
      headers: { Authorization: "Bearer token\r\nX-Evil: 1" },
      fetch: mockFetch(() => json({})).fetch,
    });
    await expect(injected.getBudget(BUDGET_NAME)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("buildPath encodes reserved characters per segment", () => {
    const client = new OrchidClient();
    expect(client.buildPath("/v1beta1/{name}", { name: "a/b c" })).toBe("/v1beta1/a/b%20c");
    expect(() => client.buildPath("/v1beta1/{name}", {})).toThrow("Missing path parameter: name");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v1beta1/{name}",
      "DELETE /v1beta1/{name}",
      "PATCH /v1beta1/{name}",
      "GET /v1beta1/{parent}/budgets",
      "POST /v1beta1/{parent}/budgets",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_budget handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(BUDGET));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_budget");
    if (!tool) {
      throw new Error("get_budget tool missing");
    }
    const result = await tool.handler({ name: BUDGET_NAME, prettyPrint: true });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(BUDGET);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("prettyPrint")).toBe("true");
  });

  test("list_budgets validates paging input", async () => {
    const { fetch } = mockFetch(() => json({ budgets: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_budgets", { parent: PARENT, pageSize: 500 });
    expect(invalid.isError).toBe(true);
    const valid = await server.callTool("list_budgets", { parent: PARENT, pageSize: 10 });
    expect(valid.isError).toBeUndefined();
    expect(valid.content[0]?.text).toBe("{\"budgets\":[]}");
  });

  test("create_budget and patch_budget enforce the strict budget schema", async () => {
    const { fetch, calls } = mockFetch(() => json(BUDGET));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const rejected = await server.callTool("create_budget", {
      parent: PARENT,
      budget: { displayName: "ok", unknownField: true },
    });
    expect(rejected.isError).toBe(true);
    const created = await server.callTool("create_budget", { parent: PARENT, budget: BUDGET });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    const patched = await server.callTool("patch_budget", {
      name: BUDGET_NAME,
      budget: BUDGET,
      updateMask: "amount",
    });
    expect(patched.isError).toBeUndefined();
    expect(calls[1]?.method).toBe("PATCH");
  });

  test("reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("delete_budget", { name: BUDGET_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
