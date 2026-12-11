import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "rg-orchid";
const SERVICE_NAME = "apim-orchid";

const TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/productsByTags";

const TAG_PAGE = {
  value: [
    {
      product: { name: "Starter", state: "published" as const },
      tag: { name: "starter" },
    },
  ],
  nextLink: "https://management.azure.com/next-page",
};

interface Recorded {
  url: URL;
  method: string;
  authorization: string | null;
  accept: string | null;
  body: string;
}

let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
const recorded: Recorded[] = [];
let failuresRemaining = 0;
let lastStatus = 200;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      recorded.push({
        url,
        method: request.method,
        authorization: request.headers.get("authorization"),
        accept: request.headers.get("accept"),
        body: await request.text(),
      });
      if (failuresRemaining > 0) {
        failuresRemaining -= 1;
        return new Response(JSON.stringify({ error: { code: "TooManyRequests" } }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        });
      }
      if (lastStatus !== 200) {
        return new Response(JSON.stringify({ error: { code: "NotFound", message: "missing" } }), {
          status: lastStatus,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify(TAG_PAGE), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function reset(options: { failures?: number; status?: number } = {}): void {
  recorded.length = 0;
  failuresRemaining = options.failures ?? 0;
  lastStatus = options.status ?? 200;
}

const BASE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([`GET ${TEMPLATE}`]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Product_ListByTags");
  });
});

describe("OrchidClient against a live mock server", () => {
  test("productListByTags calls the productsByTags route with api-version and auth", async () => {
    reset();
    const client = new OrchidClient({ baseUrl, accessToken: "token-123", maxRetries: 0 });
    const page = await client.productListByTags(BASE_PARAMS);
    expect(page).toEqual(TAG_PAGE);
    expect(recorded).toHaveLength(1);
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/productsByTags`
    );
    expect(recorded[0]?.url.searchParams.get("api-version")).toBe("2023-05-01-preview");
    expect(recorded[0]?.authorization).toBe("Bearer token-123");
    expect(recorded[0]?.accept).toBe("application/json");
  });

  test("forwards $filter, $top, $skip and includeNotTaggedProducts", async () => {
    reset();
    const client = createClient({ baseUrl, apiVersion: "custom-version", maxRetries: 0 });
    await client.productListByTags({
      ...BASE_PARAMS,
      filter: "name eq 'starter'",
      top: 10,
      skip: 5,
      includeNotTaggedProducts: true,
    });
    const params = recorded[0]?.url.searchParams;
    expect(params?.get("$filter")).toBe("name eq 'starter'");
    expect(params?.get("$top")).toBe("10");
    expect(params?.get("$skip")).toBe("5");
    expect(params?.get("includeNotTaggedProducts")).toBe("true");
    expect(params?.get("api-version")).toBe("custom-version");
  });

  test("omits undefined optional query parameters", async () => {
    reset();
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    await client.productListByTags(BASE_PARAMS);
    const params = recorded[0]?.url.searchParams;
    expect(params?.has("$filter")).toBe(false);
    expect(params?.has("$top")).toBe(false);
    expect(params?.has("$skip")).toBe(false);
    expect(params?.has("includeNotTaggedProducts")).toBe(false);
  });

  test("retries a 429 response honouring Retry-After before succeeding", async () => {
    reset({ failures: 1 });
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 2 });
    const page = await client.productListByTags(BASE_PARAMS);
    expect(page).toEqual(TAG_PAGE);
    expect(recorded).toHaveLength(2);
  });

  test("surfaces ApiError with the response body after retries are exhausted", async () => {
    reset({ status: 503 });
    const client = new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.productListByTags(BASE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "NotFound", message: "missing" } });
    }
    expect(recorded).toHaveLength(2);
  });

  test("does not retry client errors such as 404", async () => {
    reset({ status: 404 });
    const client = new OrchidClient({ baseUrl, maxRetries: 3 });
    await expect(client.productListByTags(BASE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(recorded).toHaveLength(1);
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl(TEMPLATE, { ...BASE_PARAMS, resourceGroupName: "../other" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl(TEMPLATE, { subscriptionId: SUB_ID })).toThrow(
      "Missing required path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(TEMPLATE, BASE_PARAMS)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF injection in configured header values", async () => {
    reset();
    const client = new OrchidClient({ baseUrl, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.productListByTags(BASE_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([`GET ${TEMPLATE}`]);
    for (const tool of MCP_TOOLS) {
      expect(tool.operationId).toBe("Product_ListByTags");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("product_list_by_tags handler executes the SDK call", async () => {
    reset();
    const serverless = createMcpServer(new OrchidClient({ baseUrl, maxRetries: 0 }));
    const result = await serverless.callTool("product_list_by_tags", { ...BASE_PARAMS, top: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(TAG_PAGE));
    expect(recorded[0]?.url.searchParams.get("$top")).toBe("5");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    reset({ status: 404 });
    const mcp = createMcpServer(new OrchidClient({ baseUrl, maxRetries: 0 }));
    const invalid = await mcp.callTool("product_list_by_tags", {
      ...BASE_PARAMS,
      serviceName: "bad name!",
    });
    expect(invalid.isError).toBe(true);
    const failure = await mcp.callTool("product_list_by_tags", BASE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const mcp = createMcpServer(new OrchidClient({ baseUrl }));
    const result = await mcp.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
