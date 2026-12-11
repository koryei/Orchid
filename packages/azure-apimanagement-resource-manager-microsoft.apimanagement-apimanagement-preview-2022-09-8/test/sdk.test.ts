import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Hit {
  method: string;
  path: string;
  query: URLSearchParams;
  auth: string | null;
}

const hits: Hit[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

let issueListCalls = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      hits.push({
        method: request.method,
        path: url.pathname,
        query: url.searchParams,
        auth: request.headers.get("authorization"),
      });
      const prefix =
        "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/issues";

      if (url.pathname === prefix) {
        issueListCalls += 1;
        if (issueListCalls === 1) {
          return new Response(JSON.stringify({ error: { message: "throttled" } }), {
            status: 429,
            headers: { "Retry-After": "0", "Content-Type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({
            value: [{ id: "/issues/1", name: "issue-1", properties: { state: "open" } }],
            count: 1,
            nextLink: "https://next.example.test/issues?page=2",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.pathname === `${prefix}/issue-1`) {
        return new Response(
          JSON.stringify({ id: "/issues/1", name: "issue-1", properties: { title: "Upstream 502" } }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.pathname === `${prefix}/bad-json`) {
        return new Response("{not-json", { status: 200 });
      }

      if (url.pathname === `${prefix}/missing`) {
        return new Response(JSON.stringify({ error: { code: "NotFound" } }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ error: { code: "Unhandled" } }), { status: 500 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

const pathParams = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/issues",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/issues/{issueId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("issueListByService retries 429 then decodes the collection", async () => {
    issueListCalls = 0;
    hits.length = 0;
    const client = new OrchidClient({
      baseUrl,
      accessToken: "test-token",
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const collection = await client.issueListByService({
      ...pathParams,
      filter: "state eq 'open'",
      top: 5,
      skip: 0,
    });
    expect(collection.count).toBe(1);
    expect(collection.value?.[0]?.name).toBe("issue-1");
    expect(collection.nextLink).toContain("page=2");
    expect(hits).toHaveLength(2);
    const last = hits[hits.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toContain("/providers/Microsoft.ApiManagement/service/apim-1/issues");
    expect(last?.query.get("$filter")).toBe("state eq 'open'");
    expect(last?.query.get("$top")).toBe("5");
    expect(last?.query.get("$skip")).toBe("0");
    expect(last?.query.get("api-version")).toBe("2022-09-01-preview");
    expect(last?.auth).toBe("Bearer test-token");
  });

  test("issueGet requests the issue id path segment", async () => {
    hits.length = 0;
    const client = new OrchidClient({ baseUrl });
    const issue = await client.issueGet({ ...pathParams, issueId: "issue-1" });
    expect(issue.properties?.title).toBe("Upstream 502");
    expect(hits[0]?.path.endsWith("/issues/issue-1")).toBe(true);
    expect(hits[0]?.auth).toBeNull();
  });

  test("surfaces ApiError with the status for non-retryable responses", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 3 });
    const error = await client
      .issueGet({ ...pathParams, issueId: "missing" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
  });

  test("rejects malformed JSON on a successful response", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    await expect(client.issueGet({ ...pathParams, issueId: "bad-json" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects path traversal segments and unsafe base URLs", async () => {
    const client = new OrchidClient({ baseUrl });
    await expect(client.issueGet({ ...pathParams, issueId: "../secrets" })).rejects.toThrow(
      "Invalid issueId path segment"
    );
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/issues",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/issues/{issueId}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("issue_get handler executes the SDK call", async () => {
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const tool = tools.find((entry) => entry.name === "issue_get");
    if (!tool) {
      throw new Error("issue_get tool missing");
    }
    const result = await tool.handler({ ...pathParams, issueId: "issue-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("Upstream 502");
  });

  test("issue_list_by_service validates input and reports HTTP failures", async () => {
    const serverInstance = createMcpServer(new OrchidClient({ baseUrl }));
    const invalid = await serverInstance.callTool("issue_list_by_service", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await serverInstance.callTool("issue_get", { ...pathParams, issueId: "missing" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    const unknown = await serverInstance.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(serverInstance.listTools()).toHaveLength(2);
  });
});
