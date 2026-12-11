import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, MCP_TOOLS, OrchidClient, SDK_ENDPOINTS, createMcpServer } from "../src/index";
import { last, startMockServer, type MockServer } from "./head.tmp";

let mock: MockServer;

beforeAll(() => {
  mock = startMockServer();
});

afterAll(() => {
  mock.stop();
});

function client(): OrchidClient {
  return new OrchidClient({ baseUrl: mock.baseUrl, token: "test-token", maxRetries: 1, baseDelayMs: 1 });
}

function decodedQuery(raw: string | undefined): string {
  return decodeURIComponent((raw ?? "").replace(/\+/g, " "));
}

describe("SDK endpoint parity", () => {
  test("every endpoint row is unique and complete", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(80);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
      expect(entry.path.startsWith("/")).toBe(true);
    }
  });

  test("MCP tools cover every endpoint with a strict schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const entry of SDK_ENDPOINTS) {
      expect(keys.has(`${entry.method} ${entry.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });
});

describe("customer-facing behaviour", () => {
  test("call() executes an operation by operationId and sets auth", async () => {
    const result = await client().call("Operations_List");
    expect(Array.isArray((result as { value: unknown[] }).value)).toBe(true);
    const request = last(mock.recorded);
    expect(request?.method).toBe("GET");
    expect(request?.path).toBe("/providers/Microsoft.DocumentDB/operations");
    expect(request?.authorization).toBe("Bearer test-token");
    expect(request?.query).toContain("api-version=2019-08-01");
  });

  test("path parameters are encoded into the request path", async () => {
    await client().getAccount("sub 1", "rg/1", "ddb1");
    expect(last(mock.recorded)?.path).toBe(
      "/subscriptions/sub%201/resourceGroups/rg%2F1/providers/Microsoft.DocumentDB/databaseAccounts/ddb1"
    );
  });

  test("query parameters are forwarded for metrics collection", async () => {
    await client().call(
      "DatabaseAccounts_ListMetrics",
      { subscriptionId: "sub", resourceGroupName: "rg", accountName: "ddb1" },
      { query: { $filter: "name.value eq 'Total Requests'" } }
    );
    const request = last(mock.recorded);
    expect(request?.query).toContain("api-version=2019-08-01");
    expect(decodedQuery(request?.query)).toContain("$filter=name.value eq 'Total Requests'");
  });

  test("429 responses surface as ApiError when retries are exhausted", async () => {
    const failing = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0, baseDelayMs: 1 });
    let error: unknown = null;
    try {
      await failing.call("DatabaseAccounts_FailoverPriorityChange", {
        subscriptionId: "sub",
        resourceGroupName: "rg",
        accountName: "ddb1",
      });
    } catch (caught) {
      error = caught;
    }
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(429);
  });

  test("429 responses are retried before failing", async () => {
    const failing = new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 2, baseDelayMs: 1 });
    const before = mock.recorded.length;
    await expect(
      failing.call("DatabaseAccounts_FailoverPriorityChange", {
        subscriptionId: "sub",
        resourceGroupName: "rg",
        accountName: "ddb1",
      })
    ).rejects.toThrow("429");
    expect(mock.recorded.length - before).toBe(3);
  });

  test("buildUrl rejects protocol-relative and cross-origin paths", () => {
    const c = new OrchidClient({ baseUrl: "http://127.0.0.1:1" });
    expect(() => c.buildUrl("//evil.example.com/steal")).toThrow();
    expect(() => c.buildUrl("/ok/../relative")).not.toThrow();
  });

  test("HEAD operations are supported and return no body", async () => {
    const result = await client().checkAccountNameExists("ddb1");
    const request = last(mock.recorded);
    expect(request?.method).toBe("HEAD");
    expect(request?.path).toBe("/providers/Microsoft.DocumentDB/databaseAccountNames/ddb1");
    expect(result).toBeUndefined();
  });
});

describe("MCP tool handlers", () => {
  test("handler validates input and performs the request", async () => {
    const mcp = createMcpServer(client());
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "DatabaseAccounts_ListUsages");
    expect(tool).toBeDefined();
    const ok = await mcp.callTool(tool?.name ?? "", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "ddb1",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toContain("currentValue");
  });

  test("handler rejects missing path parameters", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "DatabaseAccounts_ListUsages");
    const result = await tool?.handler({ subscriptionId: "sub" });
    expect(result?.isError).toBe(true);
  });

  test("handler reports HTTP errors as tool errors", async () => {
    const failing = createMcpServer(new OrchidClient({ baseUrl: mock.baseUrl, maxRetries: 0, baseDelayMs: 1 }));
    const result = await failing.callTool("database_accounts_failover_priority_change", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "ddb1",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("429");
  });

  test("unknown tool names are reported", async () => {
    const mcp = createMcpServer(client());
    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(mcp.listTools().length).toBe(SDK_ENDPOINTS.length);
  });
});
