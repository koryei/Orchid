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

const ISSUES_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/issues";
const ISSUE_TEMPLATE = `${ISSUES_TEMPLATE}/{issueId}`;
const ISSUES_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/issues";
const ISSUE_PATH = `${ISSUES_PATH}/57d2ef278aa04f0ad01d6cdc`;

const SAMPLE_PAGE = {
  nextLink: "",
  value: [
    {
      id: `${ISSUE_PATH}`,
      name: "57d2ef278aa04f0ad01d6cdc",
      properties: {
        apiId: "/apis/echo",
        createdDate: "2018-02-01T22:21:20.467Z",
        description: "New API issue description",
        state: "open",
        title: "New API issue",
        userId: "/users/1",
      },
      type: "Microsoft.ApiManagement/service/issues",
    },
  ],
};

const SAMPLE_ISSUE = {
  id: ISSUE_PATH,
  name: "57d2ef278aa04f0ad01d6cdc",
  properties: {
    apiId: "/apis/echo",
    createdDate: "2018-02-01T22:21:20.467Z",
    description: "New API issue description",
    state: "open",
    title: "New API issue",
    userId: "/users/1",
  },
  type: "Microsoft.ApiManagement/service/issues",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${ISSUES_TEMPLATE}`,
      `GET ${ISSUE_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "Issue_ListByService",
      "Issue_Get",
    ]);
  });
});

describe("OrchidClient", () => {
  test("issueListByService decodes the paged payload and hits the template path", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_PAGE));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", accessToken: "token-abc" });
    const page = await client.issueListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
    });
    expect(page).toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(ISSUES_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("issueListByService forwards $filter, $top and $skip", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: "subid" });
    await client.issueListByService({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      filter: "state eq 'open'",
      top: 10,
      skip: 5,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("state eq 'open'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
  });

  test("issueGet resolves the issueId segment and returns the contract", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_ISSUE));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const issue = await client.issueGet({
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      issueId: "57d2ef278aa04f0ad01d6cdc",
    });
    expect(issue).toEqual(SAMPLE_ISSUE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(ISSUE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
  });

  test("encodes path segments and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_ISSUE));
    const client = new OrchidClient({
      fetch,
      baseUrl: "https://example.test/",
      subscriptionId: "s/1",
    });
    await client.issueGet({ resourceGroupName: "rg one", serviceName: "svc", issueId: "a b" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toContain("/subscriptions/s%2F1/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/issues/a%20b")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_PAGE)
    );
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const page = await client.issueListByService({ resourceGroupName: "rg1", serviceName: "svc" });
    expect(page).toEqual(SAMPLE_PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client
      .issueGet({ resourceGroupName: "rg1", serviceName: "svc", issueId: "id1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(
      client.issueListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.issueGet({ resourceGroupName: "rg1", serviceName: "svc", issueId: "id1" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(
      client.issueListByService(
        { resourceGroupName: "rg1", serviceName: "svc" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => client.buildUrl("/issues")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json({ value: [] }));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(
      injected.issueListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${ISSUES_TEMPLATE}`,
      `GET ${ISSUE_TEMPLATE}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("issue_list_by_service handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "issue_list_by_service");
    if (!tool) {
      throw new Error("issue_list_by_service tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", serviceName: "apimService1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_PAGE);
  });

  test("issue_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_ISSUE));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("issue_get", {
      resourceGroupName: "rg1",
      serviceName: "apimService1",
      issueId: "57d2ef278aa04f0ad01d6cdc",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_ISSUE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ISSUE_PATH);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("issue_get", { resourceGroupName: "rg1", serviceName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("issue_get", {
      resourceGroupName: "rg1",
      serviceName: "svc",
      issueId: "id1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
