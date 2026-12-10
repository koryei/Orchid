import { describe, expect, test } from "bun:test";
import {
  AppStoreConnectClient,
  AppStoreConnectError,
  ENDPOINTS_BY_OPERATION_ID,
  SDK_ENDPOINTS,
  buildUrl,
} from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool, pathParamNames, toolName } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): AppStoreConnectClient {
  return new AppStoreConnectClient({
    baseUrl: "https://api.appstoreconnect.apple.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("AppStoreConnectClient", () => {
  test("call() issues a bearer-authenticated GET for apps-get_collection", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: [{ id: "app-1", type: "apps" }] }));
    const client = makeClient(fetch);
    const result = await client.call<{ data: { id: string }[] }>("apps-get_collection", {
      query: { limit: 10, "filter[platform]": ["IOS", "MAC_OS"] },
    });
    expect(result.data[0]?.id).toBe("app-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://api.appstoreconnect.apple.com/v1/apps?limit=10&filter%5Bplatform%5D=IOS%2CMAC_OS"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("request() interpolates path parameters and returns a single resource", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: { id: "123", type: "apps" } }));
    const client = makeClient(fetch);
    const app = await client.request<{ data: { id: string } }>("GET", "/v1/apps/{id}", {
      pathParams: { id: "123" },
      query: { "fields[apps]": ["name", "sku"] },
    });
    expect(app.data.id).toBe("123");
    expect(calls[0]?.url).toBe(
      "https://api.appstoreconnect.apple.com/v1/apps/123?fields%5Bapps%5D=name%2Csku"
    );
  });

  test("PATCH operations send a JSON body with the correct content type", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: { id: "app-1" } }));
    const client = makeClient(fetch);
    const body = { data: { id: "app-1", type: "apps", attributes: { name: "Renamed" } } };
    await client.call("apps-update_instance", { pathParams: { id: "app-1" }, body });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("DELETE operations accept a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(
      client.call("betaTesters-delete_instance", { pathParams: { id: "tester-1" } })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.appstoreconnect.apple.com/v1/betaTesters/tester-1");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { errors: [{ status: "503" }] }) : jsonResponse(200, { data: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.call<{ data: unknown[] }>("apps-get_collection");
    expect(result.data).toHaveLength(0);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { errors: [{ status: "429" }] }, { "Retry-After": "0" })
        : jsonResponse(200, { data: { id: "build-1" } })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.call<{ data: { id: string } }>("builds-get_instance", {
      pathParams: { id: "build-1" },
    });
    expect(result.data.id).toBe("build-1");
    expect(calls).toHaveLength(2);
  });

  test("surfaces an AppStoreConnectError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, {
        errors: [{ status: "404", code: "NOT_FOUND", title: "The specified resource does not exist" }],
      })
    );
    const client = makeClient(fetch);
    const caught = await client
      .call("apps-get_instance", { pathParams: { id: "missing" } })
      .catch((error: unknown) => error);
    expect(caught instanceof AppStoreConnectError).toBe(true);
    const apiError = caught as AppStoreConnectError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { errors: { code: string }[] }).errors[0]?.code).toBe("NOT_FOUND");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new AppStoreConnectClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.call("users-get_collection");
    await client.call("users-get_collection");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("rejects unknown operationIds", () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    expect(() => client.call("nope-instance")).toThrow("Unknown operationId: nope-instance");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://api.appstoreconnect.apple.com",
      "/v1/bundleIds/{id}/app",
      { id: "b 1" },
      { include: "app", limit: 10, cursor: undefined }
    );
    expect(url).toBe("https://api.appstoreconnect.apple.com/v1/bundleIds/b%201/app?include=app&limit=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://api.appstoreconnect.apple.com", "/v1/apps/{id}", { id: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/apps")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://api.appstoreconnect.apple.com", "/v1/apps/{id}/builds")).toThrow(
      "Missing required path parameter: id"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://api.appstoreconnect.apple.com", "/v1/apps", undefined, {
      q: "a\r\nX-Injected: 1",
    });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/")).toBe(true);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("apps_get_collection handler reaches the SDK client with query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: [{ id: "app-1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("apps_get_collection", { query: { limit: 5 } }, client);
    expect(result).toEqual({ data: [{ id: "app-1" }] });
    expect(calls[0]?.url).toBe("https://api.appstoreconnect.apple.com/v1/apps?limit=5");
  });

  test("apps_update_instance handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: { id: "app-1" } }));
    const client = makeClient(fetch);
    const body = { data: { id: "app-1", type: "apps", attributes: { primaryLocale: "en-US" } } };
    await callMcpTool("apps_update_instance", { id: "app-1", body }, client);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("handlers interpolate every path parameter of the template", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    const name = toolName("betaTesters-betaGroups-create_to_many_relationship");
    expect(MCP_TOOLS_BY_NAME.get(name)?.path).toBe("/v1/betaTesters/{id}/relationships/betaGroups");
    await callMcpTool(
      name,
      { id: "tester-1", body: { data: [{ id: "group-1", type: "betaGroups" }] } },
      client
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://api.appstoreconnect.apple.com/v1/betaTesters/tester-1/relationships/betaGroups"
    );
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("apps_get_instance");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "app-1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "app-1" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("pathParamNames and toolName derive names deterministically", () => {
    expect(pathParamNames("/v1/appStoreVersions/{id}/relationships/build")).toEqual(["id"]);
    expect(pathParamNames("/v1/apps")).toEqual([]);
    expect(toolName("appStoreVersions-build-update_to_one_relationship")).toBe(
      "appstoreversions_build_update_to_one_relationship"
    );
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(ENDPOINTS_BY_OPERATION_ID.size).toBe(SDK_ENDPOINTS.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/v1/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });
});
