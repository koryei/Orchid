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

const SPEC_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tagResources";

const PAGE: TagResourceCollection = {
  value: [
    { id: "/apis/petstore", name: "petstore", type: "api", tag: { name: "prod" } },
    { id: "/products/basic", name: "basic", type: "product" },
  ],
  nextLink: "https://management.azure.com/next",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SPEC_PATH}`,
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("TagResource_ListByService");
  });
});

describe("OrchidClient", () => {
  test("listTagResources expands path parameters and decodes the page", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const page = await client.listTagResources({ resourceGroupName: "rg-1", serviceName: "apim-1" });
    expect(page).toEqual(PAGE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/tagResources"
    );
    expect(url.searchParams.get("api-version")).toBe("2022-04-01-preview");
  });

  test("forwards OData filter, top, skip and api version overrides", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listTagResources({
      subscriptionId: "sub-2",
      resourceGroupName: "rg-2",
      serviceName: "apim-2",
      filter: "name eq 'prod'",
      top: 25,
      skip: 50,
      apiVersion: "2021-08-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'prod'");
    expect(url.searchParams.get("$top")).toBe("25");
    expect(url.searchParams.get("$skip")).toBe("50");
    expect(url.searchParams.get("api-version")).toBe("2021-08-01");
  });

  test("percent-encodes path parameters", () => {
    const client = new OrchidClient();
    const url = client.buildUrl(SPEC_PATH, {
      subscriptionId: "sub/1",
      resourceGroupName: "rg 1",
      serviceName: "apim#1",
    });
    expect(url.pathname).toContain("/subscriptions/sub%2F1/resourceGroups/rg%201/");
    expect(url.pathname).toContain("/service/apim%231/tagResources");
  });

  test("requires a subscription id and every path parameter", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch });
    await expect(
      client.listTagResources({ subscriptionId: "", resourceGroupName: "rg", serviceName: "apim" })
    ).rejects.toThrow("subscriptionId is required");
    expect(() =>
      client.buildUrl(SPEC_PATH, {
        subscriptionId: "sub",
        resourceGroupName: "",
        serviceName: "apim",
      })
    ).toThrow("Missing path parameter");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PAGE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listTagResources({ subscriptionId: "s", resourceGroupName: "r", serviceName: "a" })
    ).resolves.toEqual(PAGE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listTagResources({ subscriptionId: "s", resourceGroupName: "r", serviceName: "a" })
      .catch((err: unknown) => err);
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
    await expect(
      client.listTagResources({ subscriptionId: "s", resourceGroupName: "r", serviceName: "a" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listTagResources({ subscriptionId: "s", resourceGroupName: "r", serviceName: "a" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({ value: [] })).fetch,
      headers: { "x-ms-client": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(
      client.listTagResources({ subscriptionId: "s", resourceGroupName: "r", serviceName: "a" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listTagResources(
        { subscriptionId: "s", resourceGroupName: "r", serviceName: "a" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http(s) base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(SPEC_PATH)).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${SPEC_PATH}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "tag_resource_list_by_service");
    if (!tool) {
      throw new Error("tag_resource_list_by_service tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      serviceName: "apim",
      top: 10,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(PAGE);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("10");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("tag_resource_list_by_service", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("tag_resource_list_by_service", {
      subscriptionId: "s",
      resourceGroupName: "r",
      serviceName: "a",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
