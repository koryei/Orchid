import { describe, expect, test } from "bun:test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OpaApiError, OpaClient, SDK_ENDPOINTS, buildUrl, encodePath } from "../src/client";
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

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number; token?: string } = {}
): OpaClient {
  return new OpaClient({
    baseUrl: "http://openpolicy.local",
    token: extra.token,
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("OpaClient", () => {
  test("getHealth issues a GET on /health with the status query flags", async () => {
    const { fetch, calls } = mockTransport(() => new Response("", { status: 200 }));
    const client = makeClient(fetch);
    await client.getHealth({ bundles: true, plugins: false });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("http://openpolicy.local/health?bundles=true&plugins=false");
  });

  test("postSimpleQuery posts the input document to the root path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, "hello, alice"));
    const client = makeClient(fetch, { token: "secret-token" });
    const result = await client.postSimpleQuery({ user: ["alice"] }, { pretty: true });
    expect(result).toBe("hello, alice");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("http://openpolicy.local/?pretty=true");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ user: ["alice"] });
  });

  test("getDocument reads a nested path and serialises the input query parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { result: { allow: true } }));
    const client = makeClient(fetch);
    const response = await client.getDocument("opa/examples/allow", { input: { flag: true } });
    expect(response.result).toEqual({ allow: true });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      `http://openpolicy.local/v1/data/opa/examples/allow?input=${encodeURIComponent(JSON.stringify({ flag: true }))}`
    );
  });

  test("putDocument sends If-None-Match and accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(
      client.putDocument("users/user-id-1", { isAdmin: true }, { ifNoneMatch: "*" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-None-Match")).toBe("*");
    expect(calls[0]?.url).toBe("http://openpolicy.local/v1/data/users/user-id-1");
  });

  test("patchDocument sends the JSON patch operations and tolerates a 204", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await client.patchDocument("servers/s1", [{ op: "add", path: "/-", value: { id: "s5" } }]);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(String(calls[0]?.body))).toEqual([{ op: "add", path: "/-", value: { id: "s5" } }]);
  });

  test("putPolicyModule sends the Rego source as text/plain", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "example1", raw: "package x" }));
    const client = makeClient(fetch);
    const module = await client.putPolicyModule("example1", "package x", { metrics: true });
    expect(module.id).toBe("example1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("http://openpolicy.local/v1/policies/example1?metrics=true");
    expect(calls[0]?.headers.get("Content-Type")).toBe("text/plain");
    expect(calls[0]?.body).toBe("package x");
  });

  test("getQuery encodes the ad-hoc query in the q parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { result: [{ name: "p2" }] }));
    const client = makeClient(fetch);
    const response = await client.getQuery("data.servers[i].name = name");
    expect(response.result).toEqual([{ name: "p2" }]);
    expect(calls[0]?.url).toContain("q=data.servers%5Bi%5D.name+%3D+name");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { code: "unavailable", message: "try later" }) : jsonResponse(200, { result: {} })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const response = await client.getConfig();
    expect(response.result).toEqual({});
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { code: "rate_limited", message: "slow down" }, { "Retry-After": "0" })
        : jsonResponse(200, { result: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const response = await client.getPolicies();
    expect(response.result).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an OpaApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { code: "resource_not_found", message: "storage_not_found_error: policy id \"partial\"" })
    );
    const client = makeClient(fetch);
    const err = await client.getPolicyModule("partial").catch((caught: unknown) => caught);
    expect(err instanceof OpaApiError).toBe(true);
    const apiError = err as OpaApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { code: string }).code).toBe("resource_not_found");
  });
});

describe("buildUrl", () => {
  test("joins the base URL with the API path", () => {
    expect(buildUrl("http://openpolicy.local", "/v1/health")).toBe("http://openpolicy.local/v1/health");
  });

  test("preserves a base path and normalises trailing slashes", () => {
    expect(buildUrl("https://opa.example.com/opa/", "/v1/config")).toBe("https://opa.example.com/opa/v1/config");
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/config")).toThrow();
  });

  test("rejects relative API paths", () => {
    expect(() => buildUrl("http://openpolicy.local", "v1/config")).toThrow();
  });

  test("encodePath keeps separators but escapes segments", () => {
    expect(encodePath("a b/c?d")).toBe("a%20b/c%3Fd");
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

  test("get_health handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => new Response("", { status: 200 }));
    const client = makeClient(fetch);
    await callMcpTool("get_health", { bundles: true }, client);
    expect(calls[0]?.url).toBe("http://openpolicy.local/health?bundles=true");
  });

  test("put_policy_module handler forwards the validated Rego source", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "example1", raw: "package a" }));
    const client = makeClient(fetch);
    const module = (await callMcpTool("put_policy_module", { id: "example1", module: "package a" }, client)) as {
      id: string;
    };
    expect(module.id).toBe("example1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("http://openpolicy.local/v1/policies/example1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("text/plain");
  });

  test("patch_document handler forwards the JSON patch list", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await callMcpTool(
      "patch_document",
      { path: "servers/s1", patches: [{ op: "replace", path: "/name", value: { name: "job" } }] },
      client
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe("http://openpolicy.local/v1/data/servers/s1");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("delete_document");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ path: "" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ path: "a/b", extra: 1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ path: "a/b" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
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
    expect(here.endsWith(path.join("packages", "apisguru-apis-openpolicy.local-0.28.0-openapi", "test"))).toBe(true);
  });
});
