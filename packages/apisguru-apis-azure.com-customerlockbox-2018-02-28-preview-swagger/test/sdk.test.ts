import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Approval,
  type FetchLike,
  type LockboxRequestResponse,
  type OperationListResult,
  type RequestListResult,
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

const LOCKBOX_REQUEST: LockboxRequestResponse = {
  id: "/subscriptions/sub/providers/Microsoft.CustomerLockbox/requests/req-1",
  name: "LockboxRequest_req-1",
  type: "requests",
  properties: {
    requestId: "req-1",
    status: "Pending",
    subscriptionId: "sub",
    duration: 8,
    resourceType: "Virtual Machine",
    requestedResourceIds: ["SUBSCRIPTIONS/sub/RESOURCEGROUPS/demo"],
    justification: "Troubleshooting",
    supportRequest: "123",
  },
};

const REQUEST_LIST: RequestListResult = { value: [LOCKBOX_REQUEST], nextLink: "https://next" };

const OPERATIONS: OperationListResult = {
  value: [{ name: "Microsoft.CustomerLockbox/register/action", isDataAction: "false" }],
  nextLink: "https://next-operations",
};

const APPROVAL: Approval = { decision: "Approve", reason: "Customer approve" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.CustomerLockbox/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.CustomerLockbox/requests",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.CustomerLockbox/requests/{requestId}",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.CustomerLockbox/requests/{requestId}/UpdateApproval",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.CustomerLockbox/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-02-28-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("requestsList interpolates the subscription and forwards $filter", async () => {
    const { fetch, calls } = mockFetch(() => json(REQUEST_LIST));
    const client = createClient({ fetch });
    const result = await client.requestsList({
      subscriptionId: "sub id",
      filter: "properties/status eq 'Pending'",
    });
    expect(result).toEqual(REQUEST_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.CustomerLockbox/requests");
    expect(url.searchParams.get("$filter")).toBe("properties/status eq 'Pending'");
    expect(url.searchParams.get("api-version")).toBeNull();
  });

  test("requestsList omits $filter when it is not supplied", async () => {
    const { fetch, calls } = mockFetch(() => json(REQUEST_LIST));
    const client = createClient({ fetch });
    await client.requestsList({ subscriptionId: "sub" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.CustomerLockbox/requests");
  });

  test("requestsGet uses GET on the request path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCKBOX_REQUEST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.requestsGet({
      subscriptionId: "sub",
      requestId: "req-1",
      apiVersion: "2018-02-28-preview",
    });
    expect(result).toEqual(LOCKBOX_REQUEST);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.CustomerLockbox/requests/req-1"
    );
  });

  test("requestsUpdateStatus issues POST with the approval body", async () => {
    const { fetch, calls } = mockFetch(() => json(APPROVAL));
    const client = new OrchidClient({ fetch });
    const result = await client.requestsUpdateStatus({
      subscriptionId: "sub",
      requestId: "req-1",
      body: APPROVAL,
    });
    expect(result).toEqual(APPROVAL);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(APPROVAL);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.CustomerLockbox/requests/req-1/UpdateApproval"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LOCKBOX_REQUEST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.requestsGet({ subscriptionId: "s", requestId: "r" })).resolves.toEqual(
      LOCKBOX_REQUEST
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "400" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.CustomerLockbox/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.requestsGet({ subscriptionId: "", requestId: "r" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.requestsGet({ subscriptionId: "s", requestId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(4);
    expect(keys).toContain("GET /providers/Microsoft.CustomerLockbox/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.CustomerLockbox/requests/{requestId}/UpdateApproval"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(OPERATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(OPERATIONS));
  });

  test("requests_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "401" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("requests_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("requests_get", { subscriptionId: "s", requestId: "r" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("requests_list returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(REQUEST_LIST)).fetch }));
    const ok = await server.callTool("requests_list", { subscriptionId: "sub" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(REQUEST_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("requests_update_status posts the approval payload", async () => {
    const { fetch, calls } = mockFetch(() => json(APPROVAL));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "requests_update_status");
    if (!tool) {
      throw new Error("requests_update_status tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      requestId: "req-1",
      body: APPROVAL,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(APPROVAL));
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(APPROVAL);
  });

  test("requests_update_status rejects an invalid decision", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(APPROVAL)).fetch }));
    const result = await server.callTool("requests_update_status", {
      subscriptionId: "sub",
      requestId: "req-1",
      body: { decision: "Maybe" },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});
