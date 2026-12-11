import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly pathname: string;
  readonly search: string;
  readonly method: string;
  readonly authorization: string | null;
  readonly accept: string | null;
}

interface Queued {
  readonly status: number;
  readonly body: unknown;
  readonly headers?: Record<string, string>;
}

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const ISSUE_ID = "57d2ef278aa04f0ad01d6cdc";
const ISSUES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/issues";
const SERVICE_ROOT = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}`;
const REAL_ISSUES = `${SERVICE_ROOT}/issues`;
const API_VERSION = "2023-05-01-preview";

const ISSUE = {
  id: `${REAL_ISSUES}/${ISSUE_ID}`,
  name: ISSUE_ID,
  type: "Microsoft.ApiManagement/service/issues",
  properties: {
    apiId: `${SERVICE_ROOT}/apis/57d1f7558aa04f15146d9d8a`,
    createdDate: "2018-02-01T22:21:20.467Z",
    description: "New API issue description",
    state: "open",
    title: "New API issue",
    userId: `${SERVICE_ROOT}/users/1`,
  },
};
const PAGE = { nextLink: "", value: [ISSUE] };

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
const recorded: Recorded[] = [];
let listQueue: Queued[] = [];
let getQueue: Queued[] = [];

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      recorded.push({
        pathname: url.pathname,
        search: url.search,
        method: request.method,
        authorization: request.headers.get("authorization"),
        accept: request.headers.get("accept"),
      });
      const send = (status: number, body: unknown, headers: Record<string, string> = {}): Response =>
        new Response(JSON.stringify(body), {
          status,
          headers: { "Content-Type": "application/json", ...headers },
        });

      if (url.pathname === REAL_ISSUES) {
        const next = listQueue.shift();
        if (next === undefined) {
          return send(200, PAGE);
        }
        return send(next.status, next.body, next.headers);
      }
      if (url.pathname === `${REAL_ISSUES}/${ISSUE_ID}`) {
        const next = getQueue.shift();
        if (next === undefined) {
          return send(200, ISSUE, { ETag: "AAAAAAAACdc=" });
        }
        return send(next.status, next.body, next.headers);
      }
      return send(404, { error: { code: "NotFound" } });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

beforeEach(() => {
  recorded.length = 0;
  listQueue = [];
  getQueue = [];
});

afterAll(() => {
  server.stop(true);
});

function client(options: Partial<ConstructorParameters<typeof OrchidClient>[0]> = {}): OrchidClient {
  return new OrchidClient({ baseUrl, maxRetries: 0, ...options });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${ISSUES}`,
      `GET ${ISSUES}/{issueId}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Issue_ListByService",
      "Issue_Get",
    ]);
  });
});

describe("OrchidClient against a live mock server", () => {
  test("listByService performs GET with headers and api-version", async () => {
    const result = await client({ accessToken: "token-1" }).listByService({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
    });
    expect(result.value?.[0]?.properties?.state).toBe("open");
    expect(recorded).toHaveLength(1);
    const call = recorded[0];
    expect(call?.method).toBe("GET");
    expect(call?.pathname).toBe(REAL_ISSUES);
    expect(new URLSearchParams(call?.search).get("api-version")).toBe(API_VERSION);
    expect(call?.authorization).toBe("Bearer token-1");
    expect(call?.accept).toBe("application/json");
  });

  test("forwards OData filter and paging query parameters", async () => {
    await createClient({ baseUrl, maxRetries: 0 }).listByService({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      filter: "state eq 'open'",
      top: 10,
      skip: 5,
    });
    const params = new URLSearchParams(recorded[0]?.search);
    expect(params.get("$filter")).toBe("state eq 'open'");
    expect(params.get("$top")).toBe("10");
    expect(params.get("$skip")).toBe("5");
  });

  test("get returns the issue together with its ETag", async () => {
    const result = await client().get({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      issueId: ISSUE_ID,
    });
    expect(result.issue.name).toBe(ISSUE_ID);
    expect(result.etag).toBe("AAAAAAAACdc=");
    expect(recorded[0]?.pathname).toBe(`${REAL_ISSUES}/${ISSUE_ID}`);
    expect(new URLSearchParams(recorded[0]?.search).get("api-version")).toBe(API_VERSION);
  });

  test("honours a per-call api-version override", async () => {
    await client().listByService(
      { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE },
      { apiVersion: "2023-05-01" }
    );
    expect(new URLSearchParams(recorded[0]?.search).get("api-version")).toBe("2023-05-01");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    listQueue = [
      { status: 429, body: { error: { code: "TooManyRequests" } }, headers: { "Retry-After": "0" } },
      { status: 200, body: PAGE },
    ];
    const retrying = new OrchidClient({ baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const result = await retrying.listByService({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
    });
    expect(result.value).toHaveLength(1);
    expect(recorded).toHaveLength(2);
  });

  test("surfaces ApiError with status when retries are exhausted", async () => {
    getQueue = [
      { status: 503, body: { error: { code: "ServiceUnavailable" } } },
      { status: 503, body: { error: { code: "ServiceUnavailable" } } },
    ];
    const error = await client({ maxRetries: 1, baseDelayMs: 1 })
      .get({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, issueId: ISSUE_ID })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toMatchObject({ error: { code: "ServiceUnavailable" } });
    }
    expect(recorded).toHaveLength(2);
  });

  test("rejects path traversal and invalid service names before any request", async () => {
    await expect(
      client().listByService({ subscriptionId: SUB, resourceGroupName: "../other", serviceName: SERVICE })
    ).rejects.toThrow("Invalid resourceGroupName");
    await expect(
      client().get({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE, issueId: "../../x" })
    ).rejects.toThrow("Invalid issueId");
    await expect(
      client().listByService({ subscriptionId: SUB, resourceGroupName: RG, serviceName: "-bad-" })
    ).rejects.toThrow("Invalid serviceName");
    expect(recorded).toHaveLength(0);
  });

  test("rejects CRLF header injection and unsupported protocols", async () => {
    const injected = new OrchidClient({ baseUrl, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(
      injected.listByService({ subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.name === "issue_list_by_service");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      top: 1,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(new URLSearchParams(recorded[0]?.search).get("$top")).toBe("1");
  });

  test("get tool handler returns the ETag and issue payload", async () => {
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.name === "issue_get");
    if (!tool) {
      throw new Error("get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      issueId: ISSUE_ID,
    });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload.etag).toBe("AAAAAAAACdc=");
    expect(payload.issue.name).toBe(ISSUE_ID);
    expect(recorded[0]?.pathname).toBe(`${REAL_ISSUES}/${ISSUE_ID}`);
  });

  test("handler rejects invalid input without calling the API", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("issue_list_by_service", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: "-bad-",
    });
    expect(result.isError).toBe(true);
    expect(recorded).toHaveLength(0);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    getQueue = [{ status: 500, body: { error: { code: "InternalServerError" } } }];
    const mcp = createMcpServer(client());
    const failure = await mcp.callTool("issue_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      issueId: ISSUE_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(2);
  });
});
