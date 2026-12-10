import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ISSUE,
  ISSUE_ID,
  ISSUE_PATH,
  ISSUE_TEMPLATE,
  ISSUES,
  ISSUES_PATH,
  ISSUES_TEMPLATE,
  RESOURCE_GROUP,
  SERVICE_NAME,
  SERVICE_PATH,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    calls.push({ url, method: init?.method ?? "GET", headers });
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

const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${ISSUES_TEMPLATE}`,
      `GET ${ISSUE_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("issuesListByService hits the issues path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(ISSUES));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.issuesListByService(SERVICE_PARAMS);
    expect(result).toEqual(ISSUES);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(ISSUES_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("issuesListByService forwards OData paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(ISSUES));
    const client = createClient({ fetch });
    await client.issuesListByService({ ...SERVICE_PARAMS, filter: "state eq 'open'", top: 10, skip: 5 });
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("state eq 'open'");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("5");
  });

  test("omits paging query parameters when they are not supplied", async () => {
    const { fetch, calls } = mockFetch(() => json(ISSUES));
    const client = new OrchidClient({ fetch });
    await client.issuesListByService(SERVICE_PARAMS);
    expect(calls[0]?.url.searchParams.has("$filter")).toBe(false);
    expect(calls[0]?.url.searchParams.has("$top")).toBe(false);
    expect(calls[0]?.url.searchParams.has("$skip")).toBe(false);
  });

  test("issueGet interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(ISSUE));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.issueGet({ ...SERVICE_PARAMS, resourceGroupName: "rg name", issueId: ISSUE_ID });
    expect(result).toEqual(ISSUE);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/rg%20name/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/issues/${ISSUE_ID}`
    );
    expect(calls[0]?.url.pathname).not.toBe(ISSUE_PATH);
  });

  test("issueGet resolves a lazily refreshed access token once per call", async () => {
    const { fetch, calls } = mockFetch(() => json(ISSUE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.issueGet({ ...SERVICE_PARAMS, issueId: ISSUE_ID });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" }) : json(ISSUES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.issuesListByService(SERVICE_PARAMS)).resolves.toEqual(ISSUES);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.issuesListByService(SERVICE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.issueGet({ ...SERVICE_PARAMS, issueId: ISSUE_ID })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.issuesListByService(SERVICE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for a 204 No Content response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.issueGet({ ...SERVICE_PARAMS, issueId: ISSUE_ID })).resolves.toBeUndefined();
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.issuesListByService(SERVICE_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${ISSUES_TEMPLATE}`, `GET ${ISSUE_TEMPLATE}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("issue_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(ISSUE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "issue_get");
    if (!tool) {
      throw new Error("issue_get tool missing");
    }
    const result = await tool.handler({ ...SERVICE_PARAMS, issueId: ISSUE_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ISSUE));
  });

  test("issue_list_by_service validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("issue_list_by_service", { ...SERVICE_PARAMS, top: -4 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("issue_list_by_service", SERVICE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
