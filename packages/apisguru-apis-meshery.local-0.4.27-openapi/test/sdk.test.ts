import { describe, expect, test } from "bun:test";
import { MesheryApiError, MesheryClient, SDK_ENDPOINTS, buildUrl, pathSegment } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import { ENDPOINTS } from "../src/endpoints";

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
  extra: { maxRetries?: number; baseDelayMs?: number; token?: string } = {}
): MesheryClient {
  return new MesheryClient({
    baseUrl: "http://meshery.local",
    token: extra.token ?? "session-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const VERSION = ENDPOINTS.find((row) => row.path === "/api/system/version")!;
const PROVIDERS = ENDPOINTS.find((row) => row.path === "/api/providers")!;
const APPLICATION = ENDPOINTS.find((row) => row.sdk === "getMesheryApplication")!;
const PATTERN_POST = ENDPOINTS.find((row) => row.path === "/api/pattern" && row.method === "POST")!;
const PROVIDER_SELECT = ENDPOINTS.find((row) => row.path === "/api/provider")!;
const K8S = ENDPOINTS.find((row) => row.path === "/api/system/kubernetes" && row.method === "DELETE")!;
const SCHEDULES = ENDPOINTS.find((row) => row.path === "/api/user/schedules" && row.method === "GET")!;
const FILTER = ENDPOINTS.find((row) => row.sdk === "getMesheryFilter")!;

describe("MesheryClient", () => {
  test("getSystemVersion issues a GET on /api/system/version", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { build: "abc", outdated: false }));
    const client = makeClient(fetch);
    const version = (await client.call(VERSION)) as { build: string };
    expect(version.build).toBe("abc");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("http://meshery.local/api/system/version");
  });

  test("getProvidersList returns the provider map and sends the token cookie", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { Meshery: { provider_name: "Meshery", provider_type: "local" } })
    );
    const client = makeClient(fetch);
    const providers = (await client.call(PROVIDERS)) as Record<string, { provider_name: string }>;
    expect(providers.Meshery?.provider_name).toBe("Meshery");
    expect(calls[0]?.headers.get("Cookie")).toBe("token=session-token");
  });

  test("getMesheryApplication encodes the id path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "app" }));
    const client = makeClient(fetch);
    await client.call(APPLICATION, { params: { id: "3f0a6b0e-4a1b-4d6c" } });
    expect(calls[0]?.url).toBe("http://meshery.local/api/application/3f0a6b0e-4a1b-4d6c");
  });

  test("postPatternFile sends a JSON body with the right content type", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "pattern" }));
    const client = makeClient(fetch);
    await client.call(PATTERN_POST, { body: { name: "pattern", pattern_file: "name: demo" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: "pattern", pattern_file: "name: demo" });
  });

  test("choiceProvider forwards query parameters", async () => {
    const { fetch, calls } = mockTransport(() => new Response("", { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.call(PROVIDER_SELECT, { query: { provider: "Meshery" } })).resolves.toBeUndefined();
    expect(calls[0]?.url).toBe("http://meshery.local/api/provider?provider=Meshery");
  });

  test("accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.call(K8S)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { build: "ok" })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const version = (await client.call(VERSION)) as { build: string };
    expect(version.build).toBe("ok");
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, [])
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    await expect(client.call(SCHEDULES)).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a MesheryApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { message: "Filter not found" }));
    const client = makeClient(fetch);
    const err = await client.call(FILTER, { params: { id: "missing" } }).catch((caught: unknown) => caught);
    expect(err instanceof MesheryApiError).toBe(true);
    const apiError = err as MesheryApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("Filter not found");
  });
});

describe("buildUrl and pathSegment", () => {
  test("joins the base URL with the API path", () => {
    expect(buildUrl("http://meshery.local", "/api/system/version")).toBe(
      "http://meshery.local/api/system/version"
    );
  });

  test("normalises trailing slashes on the base URL", () => {
    expect(buildUrl("http://meshery.local/", "/provider")).toBe("http://meshery.local/provider");
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/api")).toThrow();
  });

  test("rejects relative API paths", () => {
    expect(() => buildUrl("http://meshery.local", "api/system/version")).toThrow();
  });

  test("rejects path traversal in path parameters", () => {
    expect(() => pathSegment("../../etc/passwd")).toThrow();
    expect(() => pathSegment("")).toThrow();
    expect(pathSegment("abc-123")).toBe("abc-123");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, description and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_system_version handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { build: "abc" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_system_version", {}, client);
    expect(result).toEqual({ build: "abc" });
    expect(calls[0]?.url).toBe("http://meshery.local/api/system/version");
  });

  test("get_application handler forwards the validated id", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "app" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_application", { id: "app-1" }, client);
    expect(result).toEqual({ name: "app" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("http://meshery.local/api/application/app-1");
  });

  test("run_adapter_operation forwards query parameters", async () => {
    const { fetch, calls } = mockTransport(() => new Response("", { status: 200 }));
    const client = makeClient(fetch);
    await callMcpTool("run_adapter_operation", { adapter: "istio", namespace: "default" }, client);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "http://meshery.local/api/system/adapter/operation?adapter=istio&namespace=default"
    );
  });

  test("select_provider forwards the optional provider query", async () => {
    const { fetch, calls } = mockTransport(() => new Response("", { status: 200 }));
    const client = makeClient(fetch);
    await callMcpTool("select_provider", { provider: "Meshery" }, client);
    expect(calls[0]?.url).toBe("http://meshery.local/api/provider?provider=Meshery");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_application");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "app-1", extra: 1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "app-1" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS covers every spec operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(75);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "DELETE"]).toContain(ep.method);
    }
  });
});
