import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type TagResourceCollection,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

const TEMPLATE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/productsByTags";
const PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/productsByTags";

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

const collection: TagResourceCollection = {
  value: [
    { tag: { name: "production" }, product: { name: "unlimited", properties: { displayName: "Unlimited" } } },
  ],
  count: 1,
  nextLink: "https://management.azure.com/next",
};

const pathParams = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    expect(`${SDK_ENDPOINTS[0]?.method} ${SDK_ENDPOINTS[0]?.path}`).toBe(`GET ${TEMPLATE_PATH}`);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Product_ListByTags");
  });
});

describe("OrchidClient", () => {
  test("productListByTags hits the templated path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch });
    const result = await client.productListByTags(pathParams);
    expect(result).toEqual(collection);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(PATH);
    expect(url.searchParams.get("api-version")).toBe("2021-04-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("forwards OData filter, paging and includeNotTaggedProducts", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.productListByTags({
      ...pathParams,
      filter: "name eq 'x'",
      top: 10,
      skip: 5,
      includeNotTaggedProducts: true,
      apiVersion: "2020-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/api${PATH}`);
    expect(url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("includeNotTaggedProducts")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("encodes identifiers and blocks path traversal", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.productListByTags({ ...pathParams, serviceName: "apim 1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/service/apim%201/");
    await expect(client.productListByTags({ ...pathParams, subscriptionId: "../other" })).rejects.toThrow(
      "path traversal blocked"
    );
    await expect(client.productListByTags({ ...pathParams, resourceGroupName: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(collection)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.productListByTags(pathParams)).resolves.toEqual(collection);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.productListByTags(pathParams).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.productListByTags(pathParams)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.productListByTags(pathParams)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.productListByTags(pathParams, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.productListByTags(pathParams)).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([`GET ${TEMPLATE_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("product_list_by_tags handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(collection));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "product_list_by_tags");
    if (!tool) {
      throw new Error("product_list_by_tags tool missing");
    }
    const result = await tool.handler(pathParams);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(collection);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("product_list_by_tags", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("product_list_by_tags", pathParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
