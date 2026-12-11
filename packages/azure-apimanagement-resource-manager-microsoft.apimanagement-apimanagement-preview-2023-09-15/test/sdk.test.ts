import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  pathname: string;
  search: URLSearchParams;
  method: string;
  accept: string | null;
}

const calls: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let responseQueue: number[] = [];

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      calls.push({
        pathname: url.pathname,
        search: url.searchParams,
        method: request.method,
        accept: request.headers.get("Accept"),
      });
      if (!url.pathname.endsWith("/productsByTags")) {
        return Response.json({ error: { code: "NotFound", message: "no route" } }, { status: 404 });
      }
      if (url.pathname.includes("/service/missing/")) {
        return Response.json(
          { error: { code: "ResourceNotFound", message: "service missing" } },
          { status: 404 }
        );
      }
      const status = responseQueue.shift() ?? 200;
      if (status !== 200) {
        return Response.json(
          { error: { code: "ServiceUnavailable", message: "try later" } },
          { status, headers: { "Retry-After": "0" } }
        );
      }
      return Response.json({
        value: [
          {
            tag: { id: "/tags/t1", name: "t1" },
            product: { id: "/products/p1", name: "starter", properties: { displayName: "Starter" } },
          },
        ],
        count: 1,
        nextLink: "https://management.azure.com/next",
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

const ids = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/productsByTags",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Product_ListByTags");
  });
});

describe("OrchidClient.productsByTags", () => {
  test("expands path parameters and sends the default api-version", async () => {
    calls.length = 0;
    const client = createClient({ baseUrl });
    const page = await client.productsByTags(ids);
    expect(page.value?.[0]?.product?.name).toBe("starter");
    expect(page.count).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.accept).toBe("application/json");
    expect(calls[0]?.pathname).toBe(
      `/subscriptions/${ids.subscriptionId}/resourceGroups/${ids.resourceGroupName}/providers/Microsoft.ApiManagement/service/${ids.serviceName}/productsByTags`
    );
    expect(calls[0]?.search.get("api-version")).toBe("2023-09-01-preview");
    expect([...(calls[0]?.search.keys() ?? [])]).toEqual(["api-version"]);
  });

  test("forwards OData filter, top, skip and includeNotTaggedProducts", async () => {
    calls.length = 0;
    const client = new OrchidClient({ baseUrl });
    await client.productsByTags(ids, {
      filter: "name eq 'starter'",
      top: 10,
      skip: 5,
      includeNotTaggedProducts: true,
      apiVersion: "2023-09-01-preview",
    });
    const search = calls[0]?.search;
    expect(search?.get("$filter")).toBe("name eq 'starter'");
    expect(search?.get("$top")).toBe("10");
    expect(search?.get("$skip")).toBe("5");
    expect(search?.get("includeNotTaggedProducts")).toBe("true");
  });

  test("encodes path segments so traversal cannot escape the base path", async () => {
    calls.length = 0;
    const client = createClient({ baseUrl });
    await client.productsByTags({ ...ids, resourceGroupName: "../evil" });
    expect(calls[0]?.pathname).toBe(
      `/subscriptions/${ids.subscriptionId}/resourceGroups/..%2Fevil/providers/Microsoft.ApiManagement/service/${ids.serviceName}/productsByTags`
    );
  });

  test("surfaces ApiError with the ARM error body for non-retryable failures", async () => {
    const client = createClient({ baseUrl });
    const error = await client
      .productsByTags({ ...ids, serviceName: "missing" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect((error.body as { error?: { code?: string } }).error?.code).toBe("ResourceNotFound");
    }
  });

  test("retries a 503 response and then succeeds", async () => {
    calls.length = 0;
    responseQueue = [503];
    const client = createClient({ baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const page = await client.productsByTags(ids);
    expect(page.count).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("throws ApiError once retries are exhausted", async () => {
    calls.length = 0;
    responseQueue = [503, 503];
    const client = createClient({ baseUrl, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.productsByTags(ids).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects a missing path parameter before any request", async () => {
    calls.length = 0;
    const client = createClient({ baseUrl });
    await expect(client.productsByTags({ ...ids, serviceName: "" })).rejects.toThrow(
      "Missing path parameter: serviceName"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF header injection", async () => {
    const client = createClient({ baseUrl, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.productsByTags(ids)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = createClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/productsByTags",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse(ids).success).toBe(true);
    }
  });

  test("handler executes the SDK call and returns text content", async () => {
    calls.length = 0;
    const tools = createMcpTools(createClient({ baseUrl }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("MCP tool catalogue is empty");
    }
    const result = await tool.handler({ ...ids, top: 1 });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as { count?: number };
    expect(payload.count).toBe(1);
    expect(calls[0]?.search.get("$top")).toBe("1");
  });

  test("callTool rejects invalid input without hitting the network", async () => {
    calls.length = 0;
    const mcp = createMcpServer(createClient({ baseUrl }));
    const invalid = await mcp.callTool("list_products_by_tags", { subscriptionId: 5 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result", async () => {
    const mcp = createMcpServer(createClient({ baseUrl }));
    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(1);
  });
});
