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

const SUB = "00000000-0000-0000-0000-000000000000";
const LIST_PATH = `/subscriptions/${SUB}/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/issues`;
const GET_PATH = `${LIST_PATH}/issue-1`;

const collection = {
  value: [
    { id: "issue-1", name: "issue-1", properties: { title: "Rate limit", state: "open" } },
    { id: "issue-2", name: "issue-2", properties: { title: "Latency", state: "closed" } },
  ],
  count: 2,
  nextLink: "https://management.azure.com/next",
};

const issue = { id: "issue-1", name: "issue-1", properties: { title: "Rate limit", state: "open" } };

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
  test("issueListByService hits the issues path with api-version and OData query params", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = createClient({ fetch, subscriptionId: SUB });
    const result = await client.issueListByService({
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
      filter: "state eq 'open'",
      top: 10,
      skip: 5,
    });
    expect(result).toEqual(collection);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(url.searchParams.get("$filter")).toBe("state eq 'open'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("issueGet expands the issueId path parameter and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(issue));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, accessToken: "token-123" });
    const result = await client.issueGet({
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
      issueId: "issue-1",
    });
    expect(result).toEqual(issue);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(GET_PATH);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("path segments are URL-encoded and per-call subscription overrides the default", async () => {
    const { fetch, calls } = mockFetch(() => json(issue));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/", subscriptionId: SUB });
    await client.issueGet({
      subscriptionId: "sub two",
      resourceGroupName: "rg 1",
      serviceName: "apim/1",
      issueId: "issue 1",
      apiVersion: "2022-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20two/resourceGroups/rg%201/providers/Microsoft.ApiManagement/service/apim%2F1/issues/issue%201"
    );
    expect(url.searchParams.get("api-version")).toBe("2022-01-01");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(collection)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.issueListByService({ resourceGroupName: "rg-1", serviceName: "apim-1" })
    ).resolves.toEqual(collection);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError with status and body when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .issueGet({ resourceGroupName: "rg-1", serviceName: "apim-1", issueId: "issue-1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(
      client.issueListByService({ resourceGroupName: "rg-1", serviceName: "apim-1" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(
      client.issueListByService({ resourceGroupName: "rg-1", serviceName: "apim-1" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("requires a subscriptionId and rejects missing path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json(collection)).fetch });
    await expect(
      client.issueListByService({ resourceGroupName: "rg-1", serviceName: "apim-1" })
    ).rejects.toThrow("subscriptionId is required");
    expect(() => client.expandPath("/issues/{issueId}", {})).toThrow("Missing path parameter: issueId");
    expect(() => client.expandPath("/issues/{issueId}", { issueId: "" })).toThrow(
      "Path parameter must not be empty"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(
      client.issueListByService({ resourceGroupName: "rg-1", serviceName: "apim-1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs (SSRF guard)", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/issues", {})).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json(collection)).fetch,
      subscriptionId: SUB,
      headers: { "X-Trace": "a\r\nInjected: 1" },
    });
    await expect(
      client.issueListByService({ resourceGroupName: "rg-1", serviceName: "apim-1" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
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

  test("issue_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "issue_list_by_service");
    if (!tool) {
      throw new Error("issue_list_by_service tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg-1", serviceName: "apim-1", top: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(collection));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("2");
  });

  test("issue_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("issue_get", { resourceGroupName: "rg-1", serviceName: "apim-1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("issue_get", {
      resourceGroupName: "rg-1",
      serviceName: "apim-1",
      issueId: "issue-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(collection)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
