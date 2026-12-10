import { describe, expect, test } from "bun:test";
import spec from "../../../specs/valid/apisguru-apis-azure.com-resources-2017-05-10-swagger.json";
import {
  ApiError,
  OPERATIONS,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  createOperationMethods,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, pathParamNames } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

interface SpecDocument {
  readonly paths: Record<string, Record<string, unknown>>;
}

const SPEC: SpecDocument = spec as unknown as SpecDocument;

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: init?.body === undefined ? null : String(init.body),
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

function specEndpoints(): string[] {
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const keys: string[] = [];
  for (const [path, operations] of Object.entries(SPEC.paths)) {
    for (const method of methods) {
      if (operations[method] !== undefined) {
        keys.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return keys;
}

describe("endpoint manifests", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    const expected = specEndpoints();
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(expected.length).toBeGreaterThan(0);
    expect([...actual].sort()).toEqual([...expected].sort());
    expect(new Set(actual).size).toBe(actual.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("MCP_TOOLS covers 100% of the OpenAPI operations with strict schemas", () => {
    const expected = specEndpoints();
    const actual = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect([...actual].sort()).toEqual([...expected].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });
});

describe("OrchidClient URL handling", () => {
  test("fills path placeholders and keeps the default api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.call("ResourceGroups_List", { pathParams: { subscriptionId: "sub-1" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/resourcegroups");
    expect(url.searchParams.get("api-version")).toBe("2017-05-10");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes regular segments but leaves skip-url-encoding segments raw", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.call("Resources_Get", {
      pathParams: {
        subscriptionId: "sub 1",
        resourceGroupName: "rg one",
        resourceProviderNamespace: "Microsoft.Network",
        parentResourcePath: "virtualNetworkGateways/gw",
        resourceType: "Microsoft.Network/virtualNetworkGateways",
        resourceName: "gw/one",
      },
      query: { "api-version": "2017-05-10" },
    });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname.startsWith("/subscriptions/sub%201/resourcegroups/rg%20one/providers/")).toBe(true);
    expect(pathname).toContain("/virtualNetworkGateways/gw/Microsoft.Network/virtualNetworkGateways/gw%2Fone");
  });

  test("sends bearer auth, JSON bodies, and honours query overrides", async () => {
    const { fetch, calls } = mockFetch(() => json({ templateHash: "1" }));
    const client = createClient({ fetch, token: "token-1" });
    await client.call("Deployments_CalculateTemplateHash", {
      body: { key: "value" },
      query: { "api-version": "2020-01-01" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/providers/Microsoft.Resources/calculateTemplateHash");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ key: "value" });
  });

  test("rejects missing path parameters and unknown operations", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("ResourceGroups_Get", { pathParams: {} })).rejects.toThrow("Missing path parameter");
    await expect(client.call("Nope_Operation")).rejects.toThrow("Unknown operationId");
  });

  test("rejects cross-origin and non-http base URLs", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const spoofed = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => spoofed.buildUrl("//evil.test/x")).toThrow("URL origin mismatch");
  });
});

describe("OrchidClient retries and errors", () => {
  test("retries 429 with Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("Tags_List", { pathParams: { subscriptionId: "s" } })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("Tags_List", { pathParams: { subscriptionId: "s" } }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("Providers_List", { pathParams: { subscriptionId: "s" } })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("Tags_List", { pathParams: { subscriptionId: "s" } })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.call("Tags_List", { pathParams: { subscriptionId: "s" }, signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("operation methods are generated for every operation", async () => {
    const { fetch } = mockFetch(() => json({ ok: true }));
    const methods = createOperationMethods(new OrchidClient({ fetch }));
    expect(Object.keys(methods).length).toBe(OPERATIONS.length);
    const getResourceGroup = methods["ResourceGroups_Get"];
    if (!getResourceGroup) {
      throw new Error("ResourceGroups_Get method missing");
    }
    await expect(getResourceGroup({ pathParams: { subscriptionId: "s", resourceGroupName: "rg" } })).resolves.toEqual({
      ok: true,
    });
  });
});

describe("MCP server", () => {
  test("path parameters are derived from the path template", () => {
    expect(pathParamNames("/subscriptions/{subscriptionId}/tagNames/{tagName}")).toEqual(["subscriptionId", "tagName"]);
    expect(pathParamNames("/{resourceId}")).toEqual(["resourceId"]);
  });

  test("tool handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "rg" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "ResourceGroups_List");
    if (!tool) {
      throw new Error("ResourceGroups_List tool missing");
    }
    const result = await tool.handler({ pathParams: { subscriptionId: "sub-1" }, query: { $top: 5 } });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual({ value: [{ name: "rg" }] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("invalid input and HTTP failures become tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("resource_groups_get", { pathParams: { subscriptionId: "" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("resource_groups_get", {
      pathParams: { subscriptionId: "s", resourceGroupName: "rg" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools are reported and listTools exposes every operation", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(OPERATIONS.length);
  });
});
