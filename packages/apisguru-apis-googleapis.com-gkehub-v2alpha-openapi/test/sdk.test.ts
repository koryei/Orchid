import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { GkeHubClient, GkeHubApiError, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): GkeHubClient {
  return new GkeHubClient({
    baseUrl: "https://gkehub.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const OP_NAME = "projects/demo/locations/global/operations/op-1";

describe("GkeHubClient", () => {
  test("getOperation issues a bearer-authenticated GET on the operation resource", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: OP_NAME, done: true }));
    const client = makeClient(fetch);
    const op = await client.getOperation(OP_NAME);
    expect(op.name).toBe(OP_NAME);
    expect(op.done).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://gkehub.googleapis.com/v2alpha/${OP_NAME}`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("listLocations forwards filter and paging query parameters", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { locations: [{ locationId: "global", displayName: "Global" }], nextPageToken: "tok-2" })
    );
    const client = makeClient(fetch);
    const page = await client.listLocations("projects/demo", {
      filter: "displayName=tokyo",
      pageSize: 25,
      pageToken: "tok-1",
      prettyPrint: true,
    });
    expect(page.locations?.[0]?.locationId).toBe("global");
    expect(page.nextPageToken).toBe("tok-2");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://gkehub.googleapis.com/v2alpha/projects/demo/locations?filter=displayName%3Dtokyo&pageSize=25&pageToken=tok-1&prettyPrint=true"
    );
  });

  test("listOperations returns the operations envelope for a parent resource", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { operations: [{ name: OP_NAME, done: false }], nextPageToken: "" })
    );
    const client = makeClient(fetch);
    const result = await client.listOperations("projects/demo/locations/global", { filter: "done=true" });
    expect(result.operations).toHaveLength(1);
    expect(result.operations?.[0]?.done).toBe(false);
    expect(calls[0]?.url).toBe(
      "https://gkehub.googleapis.com/v2alpha/projects/demo/locations/global/operations?filter=done%3Dtrue"
    );
  });

  test("cancelOperation posts an empty JSON body to the cancel verb", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const result = await client.cancelOperation(OP_NAME, {});
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://gkehub.googleapis.com/v2alpha/${OP_NAME}:cancel`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({});
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { name: OP_NAME })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const op = await client.getOperation(OP_NAME);
    expect(op.name).toBe(OP_NAME);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 response before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { error: { code: 429 } }, { "Retry-After": "1" }) : jsonResponse(200, { done: true })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    const op = await client.getOperation(OP_NAME);
    expect(op.done).toBe(true);
    expect(calls).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("surfaces a GkeHubApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Operation not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.getOperation(OP_NAME).catch((thrown: unknown) => thrown);
    expect(err instanceof GkeHubApiError).toBe(true);
    const apiError = err as GkeHubApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Operation not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new GkeHubClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listLocations("projects/demo");
    await client.listOperations("projects/demo");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("preserves slash-separated resource names and appends query strings", () => {
    const url = buildUrl(
      "https://gkehub.googleapis.com",
      "/v2alpha/{name}/locations",
      { name: "projects/demo/locations/global" },
      { pageSize: 10, pageToken: undefined }
    );
    expect(url).toBe("https://gkehub.googleapis.com/v2alpha/projects/demo/locations/global/locations?pageSize=10");
  });

  test("percent-encodes reserved characters inside a path value", () => {
    const url = buildUrl("https://gkehub.googleapis.com", "/v2alpha/{name}", { name: "projects/a b/operations/x?y=1" });
    expect(url).toBe("https://gkehub.googleapis.com/v2alpha/projects/a%20b/operations/x%3Fy%3D1");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://gkehub.googleapis.com", "/v2alpha/{name}", { name: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v2alpha/{name}", { name: "projects/demo" })).toThrow();
  });

  test("rejects header injection through path values", () => {
    expect(() => buildUrl("https://gkehub.googleapis.com", "/v2alpha/{name}", { name: "a\r\nX-Injected: 1" })).toThrow();
  });

  test("missing path parameters are rejected", () => {
    expect(() => buildUrl("https://gkehub.googleapis.com", "/v2alpha/{name}", {})).toThrow();
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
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

  test("get_operation handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: OP_NAME, done: true }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_operation", { name: OP_NAME }, client);
    expect(result).toEqual({ name: OP_NAME, done: true });
    expect(calls[0]?.url).toBe(`https://gkehub.googleapis.com/v2alpha/${OP_NAME}`);
  });

  test("list_locations handler validates and forwards paging options", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { locations: [] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_locations", { name: "projects/demo", pageSize: 5 }, client);
    expect(result).toEqual({ locations: [] });
    expect(calls[0]?.url).toBe("https://gkehub.googleapis.com/v2alpha/projects/demo/locations?pageSize=5");
  });

  test("cancel_operation handler posts the validated body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const result = await callMcpTool("cancel_operation", { name: OP_NAME }, client);
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://gkehub.googleapis.com/v2alpha/${OP_NAME}:cancel`);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_operation");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: OP_NAME, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: OP_NAME }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ name: OP_NAME, alt: "xml" }).success).toBe(false);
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
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-gkehub-v2alpha-openapi", "test"))).toBe(true);
  });
});
