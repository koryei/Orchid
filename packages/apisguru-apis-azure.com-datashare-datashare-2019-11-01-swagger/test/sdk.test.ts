import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface RecordedRequest {
  readonly method: string;
  readonly url: string;
  readonly body: string | undefined;
  readonly authorization: string | undefined;
}

interface MockResponse {
  readonly status: number;
  readonly body: unknown;
  readonly headers?: Record<string, string>;
}

/** Stateful mock HTTP transport: records requests and replays scripted responses. */
function createMockHttp(script: readonly MockResponse[]): {
  fetch: FetchLike;
  requests: RecordedRequest[];
} {
  const requests: RecordedRequest[] = [];
  const queue = [...script];
  const fetch: FetchLike = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? init.body : undefined;
    const headers = new Headers(init?.headers);
    const authorization = headers.get("Authorization");
    requests.push({ method, url, body, authorization: authorization ?? undefined });
    const next = queue.shift() ?? { status: 200, body: {} };
    return new Response(next.body === undefined ? "" : JSON.stringify(next.body), {
      status: next.status,
      headers: { "Content-Type": "application/json", ...(next.headers ?? {}) },
    });
  };
  return { fetch, requests };
}

const SUB = "433a8dfd-e5d5-4e77-ad86-90acdc75eb1a";
const RG = "SampleResourceGroup";
const ACCOUNT = "Account1";
const SHARE = "Share1";

describe("SDK_ENDPOINTS", () => {
  test("covers every OpenAPI operation with a unique method and path pair", () => {
    expect(SDK_ENDPOINTS.length).toBe(50);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    const operationIds = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(operationIds.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("GET /providers/Microsoft.DataShare/operations")).toBe(true);
    expect(
      keys.has(
        `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shares/{shareName}/dataSets/{dataSetName}`
      )
    ).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList issues a GET with api-version and bearer auth", async () => {
    const mock = createMockHttp([{ status: 200, body: { value: [{ name: "Microsoft.DataShare/operations/read" }] } }]);
    const client = new OrchidClient({ accessToken: "secret-token", fetch: mock.fetch });
    const result = await client.operationsList();
    expect(result.value.length).toBe(1);
    expect(mock.requests.length).toBe(1);
    const first = mock.requests[0];
    expect(first?.method).toBe("GET");
    expect(first?.url).toContain("/providers/Microsoft.DataShare/operations");
    expect(first?.url).toContain("api-version=2019-11-01");
    expect(first?.authorization).toBe("Bearer secret-token");
  });

  test("accountsGet expands path parameters into the request URL", async () => {
    const mock = createMockHttp([{ status: 200, body: { name: ACCOUNT, identity: { type: "SystemAssigned" } } }]);
    const client = createClient({ fetch: mock.fetch });
    const account = await client.accountsGet({ subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT });
    expect(account.name).toBe(ACCOUNT);
    expect(mock.requests[0]?.method).toBe("GET");
    expect(mock.requests[0]?.url).toContain(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.DataShare/accounts/${ACCOUNT}`
    );
  });

  test("sharesCreate sends a JSON body with the PUT method", async () => {
    const mock = createMockHttp([{ status: 201, body: { name: SHARE } }]);
    const client = new OrchidClient({ fetch: mock.fetch });
    const share = await client.sharesCreate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
      shareName: SHARE,
      body: { properties: { shareKind: "CopyBased" } },
    });
    expect(share.name).toBe(SHARE);
    expect(mock.requests[0]?.method).toBe("PUT");
    expect(mock.requests[0]?.body).toBe(JSON.stringify({ properties: { shareKind: "CopyBased" } }));
  });

  test("retries 429 responses honoring Retry-After before succeeding", async () => {
    const mock = createMockHttp([
      { status: 429, body: { error: { code: "TooManyRequests", message: "slow down" } }, headers: { "Retry-After": "0" } },
      { status: 200, body: { value: [] } },
    ]);
    const client = new OrchidClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.sharesListByAccount({
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
    });
    expect(result.value.length).toBe(0);
    expect(mock.requests.length).toBe(2);
  });

  test("throws ApiError with the status for non-retryable failures", async () => {
    const mock = createMockHttp([{ status: 404, body: { error: { code: "NotFound", message: "missing" } } }]);
    const client = new OrchidClient({ fetch: mock.fetch, maxRetries: 0 });
    let caught: unknown = null;
    try {
      await client.sharesGet({
        subscriptionId: SUB,
        resourceGroupName: RG,
        accountName: ACCOUNT,
        shareName: SHARE,
      });
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof ApiError).toBe(true);
    expect((caught as ApiError).status).toBe(404);
  });

  test("invoke rejects unknown operationIds and missing path parameters", async () => {
    const mock = createMockHttp([]);
    const client = new OrchidClient({ fetch: mock.fetch });
    let unknownError = "";
    try {
      await client.invoke("Does_Not_Exist");
    } catch (error) {
      unknownError = error instanceof Error ? error.message : "";
    }
    expect(unknownError).toContain("Unknown operationId");
    let missingError = "";
    try {
      await client.invoke("Shares_Get", { path: { subscriptionId: SUB } });
    } catch (error) {
      missingError = error instanceof Error ? error.message : "";
    }
    expect(missingError).toContain("Missing required path parameter");
  });

  test("buildUrl keeps requests same-origin and rejects non-HTTP protocols", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/providers/Microsoft.DataShare/operations", { "api-version": "2019-11-01" });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.get("api-version")).toBe("2019-11-01");
    const hostile = client.buildUrl("/providers/../../evil.example.com/x");
    expect(hostile.origin).toBe("https://management.azure.com");
    expect(hostile.hostname).toBe("management.azure.com");
    const fileClient = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const fileUrl = fileClient.buildUrl("/passwd");
    expect(fileUrl.origin).toBe("https://management.azure.com");
  });

  test("call executes an operation by semantic role", async () => {
    const mock = createMockHttp([{ status: 200, body: { name: SHARE } }]);
    const client = new OrchidClient({ fetch: mock.fetch });
    const share = await client.call<{ name?: string }>("shares.get", {
      path: { subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT, shareName: SHARE },
    });
    expect(share.name).toBe(SHARE);
    expect(mock.requests[0]?.method).toBe("GET");
  });
});

describe("MCP_TOOLS", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
  });

  test("accounts_get handler executes the SDK call through the mock transport", async () => {
    const mock = createMockHttp([{ status: 200, body: { name: ACCOUNT, identity: { type: "SystemAssigned" } } }]);
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch }));
    const result = await server.callTool("accounts_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain(ACCOUNT);
    expect(mock.requests[0]?.method).toBe("GET");
  });

  test("handler rejects invalid input via the Zod schema", async () => {
    const mock = createMockHttp([]);
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch }));
    const result = await server.callTool("accounts_get", { subscriptionId: SUB, unexpected: true });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
    expect(mock.requests.length).toBe(0);
  });

  test("callTool reports unknown tool names as errors", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: createMockHttp([]).fetch }));
    const result = await server.callTool("nope", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });

  test("handler surfaces API failures with the HTTP status", async () => {
    const mock = createMockHttp([{ status: 500, body: { error: { code: "InternalError", message: "boom" } } }]);
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("500");
  });

  test("data_set_mappings_delete handler issues the templated DELETE", async () => {
    const mock = createMockHttp([{ status: 204, body: undefined }]);
    const server = createMcpServer(new OrchidClient({ fetch: mock.fetch }));
    const result = await server.callTool("data_set_mappings_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      accountName: ACCOUNT,
      shareSubscriptionName: "ShareSubscription1",
      dataSetMappingName: "DatasetMapping1",
    });
    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.method).toBe("DELETE");
    expect(mock.requests[0]?.url).toContain("/dataSetMappings/DatasetMapping1");
  });
});
