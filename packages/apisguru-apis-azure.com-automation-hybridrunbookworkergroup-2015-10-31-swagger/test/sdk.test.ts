import { describe, expect, test } from "bun:test";
import {
  ApiError,
  HybridRunbookWorkerGroupClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type HybridRunbookWorkerGroupUpdateParameters,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const SCOPE = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: "rg",
  automationAccountName: "testaccount",
} as const;
const GROUP = "TestHybridGroup";
const KEY = { ...SCOPE, hybridRunbookWorkerGroupName: GROUP } as const;
const COLLECTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation" +
  "/automationAccounts/{automationAccountName}/hybridRunbookWorkerGroups";
const ITEM_TEMPLATE = `${COLLECTION_TEMPLATE}/{hybridRunbookWorkerGroupName}`;
const COLLECTION =
  `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg/providers/Microsoft.Automation` +
  `/automationAccounts/testaccount/hybridRunbookWorkerGroups`;
const ITEM = `${COLLECTION}/${GROUP}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${COLLECTION_TEMPLATE}`,
      `DELETE ${ITEM_TEMPLATE}`,
      `GET ${ITEM_TEMPLATE}`,
      `PATCH ${ITEM_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("HybridRunbookWorkerGroupClient", () => {
  test("listByAutomationAccount targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ id: ITEM, name: GROUP }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new HybridRunbookWorkerGroupClient({ fetch, token: "secret-token" });
    const result = await client.listByAutomationAccount(SCOPE, { filter: "name eq 'TestHybridGroup'" });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(COLLECTION);
    expect(url.searchParams.get("api-version")).toBe("2015-10-31");
    expect(url.searchParams.get("$filter")).toBe("name eq 'TestHybridGroup'");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get returns the worker group and encodes every path segment", async () => {
    const payload = {
      credential: { name: "myRunAsCredentialName" },
      hybridRunbookWorkers: [{ ip: "100.1.1.1", name: "TestHybridWorker" }],
      id: ITEM,
      name: GROUP,
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    await expect(client.get(KEY)).resolves.toEqual(payload);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM);
  });

  test("update sends a PATCH JSON body and returns the updated group", async () => {
    const body: HybridRunbookWorkerGroupUpdateParameters = { credential: { name: "rotatedCredential" } };
    const updated = { id: ITEM, name: GROUP, credential: { name: "rotatedCredential" } };
    const { fetch, calls } = mockFetch(() => json(updated));
    const client = createClient({ fetch });
    await expect(client.update(KEY, body)).resolves.toEqual(updated);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM);
  });

  test("delete resolves to undefined on an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = createClient({ fetch });
    await expect(client.delete(KEY)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [{ name: GROUP }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new HybridRunbookWorkerGroupClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listByAutomationAccount(SCOPE)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new HybridRunbookWorkerGroupClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.get(KEY).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and unsafe base URLs", async () => {
    const traversal = new HybridRunbookWorkerGroupClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get({ ...KEY, hybridRunbookWorkerGroupName: ".." })).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.get({ ...KEY, automationAccountName: "" })).rejects.toThrow(
      "Missing path parameter: automationAccountName"
    );

    const malformed = new HybridRunbookWorkerGroupClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.get(KEY)).rejects.toThrow("Malformed JSON response");

    expect(() => new HybridRunbookWorkerGroupClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );

    const crlf = new HybridRunbookWorkerGroupClient({ headers: { "X-Test": "a\r\nb" } });
    await expect(crlf.get(KEY)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call and returns JSON text", async () => {
    const payload = { value: [{ name: GROUP }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new HybridRunbookWorkerGroupClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "hybrid_runbook_worker_group_list_by_automation_account");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new HybridRunbookWorkerGroupClient({ fetch }));
    const invalid = await server.callTool("hybrid_runbook_worker_group_get", { ...KEY, subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("hybrid_runbook_worker_group_get", KEY);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("update tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: ITEM }));
    const server = createMcpServer(new HybridRunbookWorkerGroupClient({ fetch }));
    const result = await server.callTool("hybrid_runbook_worker_group_update", {
      ...KEY,
      body: { credential: { name: "myRunAsCredentialName" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ credential: { name: "myRunAsCredentialName" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
