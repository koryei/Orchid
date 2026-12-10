import { describe, expect, test } from "bun:test";
import {
  ApiManagementClient,
  ApiManagementError,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const APIS_BY_TAGS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apisByTags";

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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const paged = { value: [{ id: "/apis/echo", name: "echo-api", type: "Microsoft.ApiManagement/service/apis" }], count: 1 };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([`GET ${APIS_BY_TAGS}`]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("Api_ListByTags");
  });
});

describe("ApiManagementClient", () => {
  test("listApisByTags hits the templated path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(paged));
    const client = createClient({ fetch, token: "aad-token", subscriptionId: "sub-1" });
    const result = await client.listApisByTags({ resourceGroupName: "rg", serviceName: "svc" });
    expect(result).toEqual(paged);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.ApiManagement/service/svc/apisByTags"
    );
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer aad-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listApisByTags forwards OData filter, paging and includeNotTaggedApis", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ApiManagementClient({ fetch, subscriptionId: "sub-2", apiVersion: "2023-01-01" });
    await client.listApisByTags({
      resourceGroupName: "rg",
      serviceName: "svc",
      filter: "name eq 'echo'",
      top: 10,
      skip: 5,
      includeNotTaggedApis: true,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.startsWith("/subscriptions/sub-2/resourceGroups/rg/")).toBe(true);
    expect(url.searchParams.get("$filter")).toBe("name eq 'echo'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("includeNotTaggedApis")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe("2023-01-01");
  });

  test("omits optional query parameters when they are not supplied", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: "sub-3" });
    await client.listApisByTags({ resourceGroupName: "rg", serviceName: "svc" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(url.searchParams.has("$top")).toBe(false);
    expect(url.searchParams.has("includeNotTaggedApis")).toBe(false);
  });

  test("resolves async token suppliers on every request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    let issued = 0;
    const client = createClient({
      fetch,
      subscriptionId: "sub-4",
      getToken: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await client.listApisByTags({ resourceGroupName: "rg", serviceName: "svc" });
    await client.listApisByTags({ resourceGroupName: "rg", serviceName: "svc" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("retries 429 responses before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(paged)
    );
    const client = createClient({ fetch, subscriptionId: "sub-5", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listApisByTags({ resourceGroupName: "rg", serviceName: "svc" });
    expect(result).toEqual(paged);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiManagementError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = createClient({ fetch, subscriptionId: "sub-6", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listApisByTags({ resourceGroupName: "rg", serviceName: "svc" }).catch((err: unknown) => err);
    expect(error instanceof ApiManagementError).toBe(true);
    if (error instanceof ApiManagementError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = createClient({ fetch, subscriptionId: "sub-7", maxRetries: 3 });
    await expect(client.listApisByTags({ resourceGroupName: "rg", serviceName: "svc" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("returns raw text for non-JSON success payloads", async () => {
    const { fetch } = mockFetch(() => new Response("accepted", { status: 200 }));
    const client = createClient({ fetch, subscriptionId: "sub-8" });
    const result = await client.listApisByTags({ resourceGroupName: "rg", serviceName: "svc" });
    expect(result as unknown).toBe("accepted");
  });

  test("requires a subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json(paged));
    const client = createClient({ fetch });
    await expect(client.listApisByTags({ resourceGroupName: "rg", serviceName: "svc" })).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects path traversal and CRLF injection in path parameters", () => {
    const base = "https://management.azure.com";
    const pathParams = { subscriptionId: "sub", resourceGroupName: "rg", serviceName: "svc" };
    expect(() => buildUrl(base, APIS_BY_TAGS, { ...pathParams, resourceGroupName: "../../secrets" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => buildUrl(base, APIS_BY_TAGS, { ...pathParams, serviceName: "svc\r\nX-Injected: 1" })).toThrow(
      "must not contain CR or LF"
    );
    expect(() => buildUrl("ftp://management.azure.com", APIS_BY_TAGS, pathParams)).toThrow("Unsupported protocol");
    expect(() => buildUrl(base, APIS_BY_TAGS, { ...pathParams, serviceName: "" })).toThrow(
      "Path parameter must not be empty"
    );
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json(paged));
    const client = createClient({
      fetch,
      subscriptionId: "sub-9",
      headers: { "X-Trace": "ok\r\nX-Evil: 1" },
    });
    await expect(client.listApisByTags({ resourceGroupName: "rg", serviceName: "svc" })).rejects.toThrow(
      "Refusing to send a header value containing CR or LF"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = createClient({ fetch: fetchImpl, subscriptionId: "sub-10", maxRetries: 0 });
    await expect(
      client.listApisByTags({ resourceGroupName: "rg", serviceName: "svc" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([`GET ${APIS_BY_TAGS}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.operationId).toBe("Api_ListByTags");
    }
  });

  test("api_list_by_tags handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(paged));
    const tools = createMcpTools(createClient({ fetch, subscriptionId: "sub-11" }));
    const tool = tools.find((entry) => entry.name === "api_list_by_tags");
    if (!tool) {
      throw new Error("api_list_by_tags tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg", serviceName: "svc", top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(paged));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(createClient({ fetch, subscriptionId: "sub-12" }));
    const invalid = await server.callTool("api_list_by_tags", { serviceName: "svc" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("api_list_by_tags", { resourceGroupName: "rg", serviceName: "svc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reflects the catalogue", async () => {
    const server = createMcpServer(createClient({ fetch: mockFetch(() => json(paged)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("api_list_by_tags");
    expect(server.version).toBe("2022-09-01-preview");
  });
});
