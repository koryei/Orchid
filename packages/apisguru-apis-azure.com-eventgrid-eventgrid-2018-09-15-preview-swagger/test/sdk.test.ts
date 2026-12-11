import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Hit {
  method: string;
  path: string;
  query: Record<string, string>;
  body: string;
  auth: string | null;
}

const hits: Hit[] = [];
let slowRequests = 0;
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      hits.push({
        method: request.method,
        path: url.pathname,
        query: Object.fromEntries(url.searchParams.entries()),
        body,
        auth: request.headers.get("authorization"),
      });
      if (url.pathname.includes("/fail/")) {
        return Response.json({ code: 400, message: "bad request" }, { status: 400 });
      }
      if (url.pathname.includes("/slow/")) {
        slowRequests += 1;
        if (slowRequests === 1) {
          return Response.json({ message: "slow down" }, { status: 429, headers: { "Retry-After": "0" } });
        }
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return Response.json({ path: url.pathname, method: request.method, value: [{ name: "ok" }] });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

const TOPIC_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}";
const SUBSCRIPTION_TEMPLATE =
  "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /providers/Microsoft.EventGrid/operations");
    expect(keys).toContain("GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}");
    expect(keys.filter((key) => key.includes("eventSubscriptions")).length).toBeGreaterThan(5);
    expect(keys.every((key) => /^(GET|POST|PUT|PATCH|DELETE) \//.test(key))).toBe(true);
  });
});

describe("OrchidClient against a mock HTTP server", () => {
  test("GET operations fills the path and default api-version", async () => {
    const client = new OrchidClient({ baseUrl });
    const result = await client.call<{ method: string; path: string }>(
      "GET",
      "/providers/Microsoft.EventGrid/operations"
    );
    expect(result.method).toBe("GET");
    expect(result.path).toBe("/providers/Microsoft.EventGrid/operations");
    const hit = hits[hits.length - 1];
    expect(hit?.query["api-version"]).toBe("2018-09-15-preview");
  });

  test("path parameters are interpolated and encoded", async () => {
    const client = createClient({ baseUrl, accessToken: "token-value" });
    await client.call("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics", {
      path: { subscriptionId: "sub id" },
      query: { top: 5 },
    });
    const hit = hits[hits.length - 1];
    expect(hit?.path).toBe("/subscriptions/sub%20id/providers/Microsoft.EventGrid/topics");
    expect(hit?.query["top"]).toBe("5");
    expect(hit?.auth).toBe("Bearer token-value");
  });

  test("PUT sends a JSON body and POST reaches listKeys", async () => {
    const client = new OrchidClient({ baseUrl });
    await client.call("PUT", TOPIC_TEMPLATE, {
      path: { subscriptionId: "s", resourceGroupName: "rg", topicName: "t1" },
      body: { location: "westus2" },
    });
    const putHit = hits[hits.length - 1];
    expect(putHit?.method).toBe("PUT");
    expect(putHit?.body).toBe(JSON.stringify({ location: "westus2" }));
    await client.call("POST", `${TOPIC_TEMPLATE}/listKeys`, {
      path: { subscriptionId: "s", resourceGroupName: "rg", topicName: "t1" },
    });
    const postHit = hits[hits.length - 1];
    expect(postHit?.method).toBe("POST");
    expect(postHit?.path.endsWith("/listKeys")).toBe(true);
  });

  test("callOperation resolves an operationId and rejects unknown ones", async () => {
    const client = new OrchidClient({ baseUrl });
    const result = await client.callOperation<{ path: string }>("TopicTypes_List");
    expect(result.path).toBe("/providers/Microsoft.EventGrid/topicTypes");
    expect(() => client.operation("Nope_Missing")).toThrow("Unknown operation");
    await expect(client.call("GET", "/not/a/real/path")).rejects.toThrow("Unknown endpoint");
  });

  test("retries 429 responses and surfaces ApiError for 4xx", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const retried = await client.call("GET", SUBSCRIPTION_TEMPLATE, {
      path: { scope: "slow", eventSubscriptionName: "e1" },
    });
    expect(retried).toBeDefined();
    const error = await client
      .call("GET", SUBSCRIPTION_TEMPLATE, { path: { scope: "fail", eventSubscriptionName: "e1" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toEqual({ code: 400, message: "bad request" });
    }
  });

  test("tolerates empty 204 bodies and validates path parameters", async () => {
    const client = new OrchidClient({ baseUrl });
    const result = await client.call(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}",
      { path: { subscriptionId: "s", resourceGroupName: "rg", domainName: "d" } }
    );
    expect(result).toBeUndefined();
    expect(() =>
      client.call("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics", { path: {} })
    ).toThrow("Missing required path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const domainTool = MCP_TOOLS.find((tool) => tool.operationId === "Domains_Get");
    expect(domainTool?.name).toBe("domains_get");
    expect(
      domainTool?.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "rg", domainName: "d" }).success
    ).toBe(true);
  });

  test("handlers execute the SDK call and validate input", async () => {
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const tool = tools.find((entry) => entry.operationId === "TopicTypes_Get");
    if (!tool) {
      throw new Error("TopicTypes_Get tool missing");
    }
    const ok = await tool.handler({ topicTypeName: "Microsoft.Storage.StorageAccounts" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toContain("Microsoft.Storage.StorageAccounts");
    const invalid = await tool.handler({ topicTypeName: "" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
  });

  test("server reports HTTP failures and unknown tools", async () => {
    const mcpServer = createMcpServer(new OrchidClient({ baseUrl }));
    const failure = await mcpServer.callTool("event_subscriptions_get", {
      scope: "fail",
      eventSubscriptionName: "e1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
    const unknown = await mcpServer.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(mcpServer.listTools().length).toBe(SDK_ENDPOINTS.length);
  });
});
