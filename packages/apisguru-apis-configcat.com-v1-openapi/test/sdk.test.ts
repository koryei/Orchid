import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ConfigCatClient, ConfigCatApiError, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { ENDPOINT_PARAMS } from "../src/params";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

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

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): ConfigCatClient {
  return new ConfigCatClient({
    baseUrl: "https://api.configcat.com",
    username: "api-user",
    password: "api-secret",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("ConfigCatClient", () => {
  test("getMe issues a basic-authenticated GET on /v1/me", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { fullName: "Ada", email: "ada@example.com" }));
    const client = makeClient(fetch);
    const me = await client.getMe();
    expect(me["fullName"]).toBe("Ada");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.configcat.com/v1/me");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("api-user:api-secret")}`);
  });

  test("getConfig interpolates the configId path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { configId: "cfg-1", name: "Production" }));
    const client = makeClient(fetch);
    const config = await client.getConfig("cfg-1");
    expect(config["name"]).toBe("Production");
    expect(calls[0]?.url).toBe("https://api.configcat.com/v1/configs/cfg-1");
  });

  test("updateConfig sends a JSON body with the PUT method", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { configId: "cfg-1", name: "Renamed" }));
    const client = makeClient(fetch);
    await client.updateConfig("cfg-1", { name: "Renamed" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: "Renamed" });
  });

  test("deleteEnvironment accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => emptyResponse(204));
    const client = makeClient(fetch);
    await expect(client.deleteEnvironment("env-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.configcat.com/v1/environments/env-1");
  });

  test("updateSettingValue sends JSON Patch operations and the reason query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: true }));
    const client = makeClient(fetch);
    await client.updateSettingValue("env-1", 42, [{ op: "replace", path: "/value", value: true }], {
      reason: "turn on",
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe("https://api.configcat.com/v1/environments/env-1/settings/42/value?reason=turn+on");
    expect(JSON.parse(String(calls[0]?.body))).toEqual([{ op: "replace", path: "/value", value: true }]);
  });

  test("getSettingValueBySdkKey forwards the X-CONFIGCAT-SDKKEY header", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: false }));
    const client = makeClient(fetch);
    await client.getSettingValueBySdkKey("myFlag", "sdk-key-1");
    expect(calls[0]?.url).toBe("https://api.configcat.com/v1/settings/myFlag/value");
    expect(calls[0]?.headers.get("X-CONFIGCAT-SDKKEY")).toBe("sdk-key-1");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { message: "slow down" }, { "Retry-After": "0.01" }) : jsonResponse(200, [])
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const products = await client.getProducts();
    expect(products).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a ConfigCatApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(401, { message: "Unauthorized" }));
    const client = makeClient(fetch);
    const error = await client.getOrganizations().catch((err: unknown) => err);
    expect(error instanceof ConfigCatApiError).toBe(true);
    const apiError = error as ConfigCatApiError;
    expect(apiError.status).toBe(401);
    expect((apiError.body as { message: string }).message).toBe("Unauthorized");
  });

  test("re-resolves credentials through getCredentials for every request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new ConfigCatClient({
      fetch,
      maxRetries: 0,
      getCredentials: () => {
        counter += 1;
        return { username: `user-${counter}`, password: "pw" };
      },
    });
    await client.getMe();
    await client.getMe();
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("user-1:pw")}`);
    expect(calls[1]?.headers.get("Authorization")).toBe(`Basic ${btoa("user-2:pw")}`);
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://api.configcat.com",
      "/v1/products/{productId}/configs",
      { productId: "prod 1" },
      { limit: 5, cursor: undefined }
    );
    expect(url).toBe("https://api.configcat.com/v1/products/prod%201/configs?limit=5");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://api.configcat.com", "/v1/configs/{configId}", { configId: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/me")).toThrow();
  });

  test("keeps CRLF out of appended query values", () => {
    const url = buildUrl("https://api.configcat.com", "/v1/me", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://api.configcat.com", "/v1/configs/{configId}")).toThrow();
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and matching metadata", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.name.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
    const toolNames = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(toolNames).size).toBe(toolNames.length);
  });

  test("get_products handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ productId: "p-1" }]));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_products", {}, client);
    expect(result).toEqual([{ productId: "p-1" }]);
    expect(calls[0]?.url).toBe("https://api.configcat.com/v1/products");
  });

  test("create_config handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { configId: "cfg-9" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("create_config", { productId: "p-1", body: { name: "New Config" } }, client);
    expect(result).toEqual({ configId: "cfg-9" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.configcat.com/v1/products/p-1/configs");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: "New Config" });
  });

  test("get_setting_value coerces the integer settingId path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: true }));
    const client = makeClient(fetch);
    await callMcpTool("get_setting_value", { environmentId: "env-1", settingId: 7 }, client);
    expect(calls[0]?.url).toBe("https://api.configcat.com/v1/environments/env-1/settings/7/value");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_config");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ configId: "cfg-1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ configId: "cfg-1" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("every endpoint declares parameter metadata matching its path template", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      const params = ENDPOINT_PARAMS[`${endpoint.method} ${endpoint.path}`] ?? [];
      const templateNames = [...endpoint.path.matchAll(/\{([^}]+)\}/g)]
        .map((m) => m[1])
        .filter((name): name is string => name !== undefined);
      const pathNames = params.filter((p) => p.in === "path").map((p) => p.name);
      expect(pathNames.sort()).toEqual(templateNames.sort());
    }
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-configcat.com-v1-openapi", "test"))).toBe(true);
  });
});
