import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  operationSpec,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, TOOL_INPUT_SCHEMA, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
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

const RESOURCE_GROUPS = "/subscriptions/{subscriptionId}/resourcegroups";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(40);
    expect(new Set(keys).size).toBe(40);
    expect(keys).toContain(`GET ${RESOURCE_GROUPS}/{resourceGroupName}`);
    expect(keys).toContain(`HEAD ${RESOURCE_GROUPS}/{resourceGroupName}`);
    expect(keys).toContain("POST /providers/Microsoft.Resources/calculateTemplateHash");
    expect(keys).toContain("PATCH /{resourceId}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("operationSpec resolves ids back to their method and path", () => {
    const spec = operationSpec("Tags_CreateOrUpdateValue");
    expect(spec.method).toBe("PUT");
    expect(spec.path).toBe("/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}");
  });
});

describe("OrchidClient", () => {
  test("fills path parameters, defaults api-version and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "rg-1" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", accessToken: "token-1" });
    const result = await client.operation("ResourceGroups_List", { query: { $top: 5 } });
    expect(result).toEqual({ value: [{ name: "rg-1" }] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/resourcegroups");
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("percent-encodes path segments and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, subscriptionId: "sub/2" });
    await client.call("GET", `${RESOURCE_GROUPS}/{resourceGroupName}`, { resourceGroupName: "rg 1/../x" }, {
      query: { $filter: "tagName eq 'env'" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%2F2/resourcegroups/rg%201%2F..%2Fx");
    expect(url.searchParams.get("$filter")).toBe("tagName eq 'env'");
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
  });

  test("keeps slashes for x-ms-skip-url-encoding path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "res-1" }));
    const client = new OrchidClient({ fetch });
    await client.operation("Resources_GetById", {
      pathParams: { resourceId: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Resources/tags/t1" },
      query: { "api-version": "2016-09-01" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Resources/tags/t1"
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("rejects path traversal inside raw path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.operation("Resources_DeleteById", { pathParams: { resourceId: "/subscriptions/../../etc/passwd" } })
    ).rejects.toThrow("Unsafe path parameter: resourceId");
  });

  test("serializes JSON bodies for PUT operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "rg-1", location: "westeurope" }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const payload = { location: "westeurope", tags: { env: "prod" } };
    const result = await client.call("PUT", `${RESOURCE_GROUPS}/{resourceGroupName}`, { resourceGroupName: "rg-1" }, {
      body: payload,
    });
    expect(result).toEqual({ name: "rg-1", location: "westeurope" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operation("ResourceGroups_List")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operation("ResourceGroups_List").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects missing path parameters and cross-origin base URLs", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("GET", RESOURCE_GROUPS)).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1", maxRetries: 0 });
    await expect(client.operation("ResourceGroups_List")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF sequences in caller supplied header values", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: "sub-1" });
    await expect(
      client.operation("ResourceGroups_List", { headers: { "x-trace": "a\r\nSet-Cookie: evil=1" } })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(40);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(40);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ surprise: true }).success).toBe(false);
    }
  });

  test("tool names are unique and derived from operationIds", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(40);
    expect(names).toContain("resource_groups_list");
    expect(names).toContain("resources_get_by_id");
    expect(names).toContain("deployments_calculate_template_hash");
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "rg-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const tool = tools.find((entry) => entry.name === "resource_groups_get");
    if (!tool) {
      throw new Error("resource_groups_get tool missing");
    }
    const result = await tool.handler({ pathParams: { resourceGroupName: "rg-1" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "rg-1" }] }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/subscriptions/sub-1/resourcegroups/rg-1");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-1" }));
    const invalid = await server.callTool("resource_groups_list", { pathParams: 7 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("resource_groups_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

    test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(40);
    expect(TOOL_INPUT_SCHEMA.safeParse({ query: { $top: 3 } }).success).toBe(true);
  });
});
