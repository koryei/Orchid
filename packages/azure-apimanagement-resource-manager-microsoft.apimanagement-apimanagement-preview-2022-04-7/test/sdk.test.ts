import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const ISSUES_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1/issues";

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

function client(fetch: FetchLike, extra: ClientOptions = {}): OrchidClient {
  return new OrchidClient({
    fetch,
    subscriptionId: "sub-1",
    resourceGroupName: "rg-1",
    serviceName: "svc-1",
    ...extra,
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/issues`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/issues/{issueId}`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual(["Issue_ListByService", "Issue_Get"]);
  });
});

describe("OrchidClient", () => {
  test("listIssuesByService builds the ARM path with api-version", async () => {
    const payload = { value: [{ name: "issue-1", properties: { title: "Broken backend" } }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const result = await client(fetch).listIssuesByService();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(ISSUES_PATH);
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
  });

  test("listIssuesByService forwards $filter, $top and $skip", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await createClient({
      fetch,
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      serviceName: "svc-1",
      apiVersion: "2022-04-01-preview",
    }).listIssuesByService({ filter: "state eq 'open'", top: 12, skip: 3 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("state eq 'open'");
    expect(url.searchParams.get("$top")).toBe("12");
    expect(url.searchParams.get("$skip")).toBe("3");
  });

  test("getIssue resolves the issueId segment and honours a custom baseUrl", async () => {
    const payload = { id: "/issues/42", name: "42", properties: { state: "open" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const result = await client(fetch, { baseUrl: "https://example.test/" }).getIssue("42");
    expect(result.name).toBe("42");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`${ISSUES_PATH}/42`);
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
  });

  test("requires subscription, resource group, service and issue identifiers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const incomplete = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    await expect(incomplete.listIssuesByService()).rejects.toThrow(
      "Missing required parameter: resourceGroupName"
    );
    await expect(client(fetch).getIssue("")).rejects.toThrow("Missing required parameter: issueId");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const result = await client(fetch, { baseDelayMs: 1, maxRetries: 2 }).listIssuesByService();
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const error = await client(fetch, { baseDelayMs: 1, maxRetries: 1 })
      .listIssuesByService()
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    await expect(client(fetch, { maxRetries: 3 }).getIssue("7")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(client(fetch, { maxRetries: 0 }).listIssuesByService()).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    await expect(
      client(fetchImpl, { maxRetries: 0 }).listIssuesByService({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/issues")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const injected = client(fetch, { headers: { "X-Evil": "a\r\nb" } });
    await expect(injected.listIssuesByService()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/issues`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/issues/{issueId}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_issues_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "1" }], count: 1 }));
    const tools = createMcpTools(client(fetch));
    const tool = tools.find((entry) => entry.name === "list_issues_by_service");
    if (!tool) {
      throw new Error("list_issues_by_service tool missing");
    }
    const result = await tool.handler({ top: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"1"}],"count":1}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");
  });

  test("get_issue handler validates input", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "9" }));
    const server = createMcpServer(client(fetch));
    const invalid = await server.callTool("get_issue", { issueId: 9 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("get_issue", { issueId: "9" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ISSUES_PATH}/9`);
  });

  test("handlers report HTTP failures and unknown tools as errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "InternalError", message: "boom" }, 500));
    const server = createMcpServer(client(fetch, { maxRetries: 0 }));
    const failure = await server.callTool("list_issues_by_service", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
