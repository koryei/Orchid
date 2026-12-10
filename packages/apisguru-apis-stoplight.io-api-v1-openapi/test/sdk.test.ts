import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { StoplightClient, StoplightApiError, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
): StoplightClient {
  return new StoplightClient({
    baseUrl: "https://api.stoplight.io/v1",
    token: "test-api-key",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("StoplightClient", () => {
  test("publishAnonymous POSTs the inline spec data and returns the published URL", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { url: "https://stoplight.api-docs.io/api-v1" })
    );
    const client = makeClient(fetch);
    const result = await client.publishAnonymous({ specData: { swagger: "2.0", info: { title: "T" } } });
    expect(result).toEqual({ url: "https://stoplight.api-docs.io/api-v1" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.stoplight.io/v1/versions/publish/anon");
    expect(calls[0]?.headers.get("Authorization")).toBe("test-api-key");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ specData: { swagger: "2.0", info: { title: "T" } } });
  });

  test("exportVersion interpolates versionId and format into the path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { info: { title: "Test API", version: "1.0" }, paths: {} }));
    const client = makeClient(fetch);
    const spec = await client.exportVersion("wDcMCTKXwn8X4ynL9", "oas.json");
    expect(spec).toEqual({ info: { title: "Test API", version: "1.0" }, paths: {} });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.stoplight.io/v1/versions/wDcMCTKXwn8X4ynL9/export/oas.json");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("exportVersion tolerates a YAML text response", async () => {
    const { fetch } = mockTransport(
      () => new Response("swagger: '2.0'\ninfo:\n  title: Test\n", { status: 200, headers: { "Content-Type": "text/yaml" } })
    );
    const client = makeClient(fetch);
    const spec = await client.exportVersion("123", "oas.yaml");
    expect(typeof spec).toBe("string");
    expect(String(spec)).toContain("swagger");
  });

  test("importVersion PUTs the url and destructive options", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, {
        data: {
          workspaceId: "ws-1",
          projectId: "pr-1",
          versionId: "123",
          schemaCount: 2,
          textSectionCount: 0,
          traitCount: 0,
          endpointCount: 1,
          testCount: 0,
          format: "SWAGGER",
        },
      })
    );
    const client = makeClient(fetch);
    const result = await client.importVersion("123", {
      url: "http://petstore.swagger.io/v2/swagger.json",
      options: { removeExtraEndpoints: true, removeExtraSchemas: true },
    });
    expect(result.data.format).toBe("SWAGGER");
    expect(result.data.endpointCount).toBe(1);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://api.stoplight.io/v1/versions/123/import");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      url: "http://petstore.swagger.io/v2/swagger.json",
      options: { removeExtraEndpoints: true, removeExtraSchemas: true },
    });
  });

  test("publishVersion POSTs without a body and returns url plus customDomain", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { url: "https://stoplight.api-docs.io/api-v1", customDomain: "https://help.stoplight.io/api-v1" })
    );
    const client = makeClient(fetch);
    const result = await client.publishVersion("123");
    expect(result.customDomain).toBe("https://help.stoplight.io/api-v1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.stoplight.io/v1/versions/123/publish");
  });

  test("unpublishVersion PUTs and tolerates an empty data object", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: {} }));
    const client = makeClient(fetch);
    const result = await client.unpublishVersion("123");
    expect(result).toEqual({ data: {} });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://api.stoplight.io/v1/versions/123/unpublish");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { url: "https://docs.example.com" })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.publishVersion("123");
    expect(result.url).toBe("https://docs.example.com");
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 response before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "slow down" }, { "Retry-After": "0.01" })
        : jsonResponse(200, { data: {} })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    const result = await client.unpublishVersion("123");
    const elapsed = Date.now() - started;
    expect(result).toEqual({ data: {} });
    expect(calls).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(5);
  });

  test("surfaces a StoplightApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { message: "Version not found", statusCode: 404 }));
    const client = makeClient(fetch);
    const err = await client.publishVersion("missing").catch((caught: unknown) => caught);
    expect(err instanceof StoplightApiError).toBe(true);
    const apiError = err as StoplightApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("Version not found");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new StoplightClient({ fetch: hangingFetch as typeof globalThis.fetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.publishVersion("123")).rejects.toThrow("aborted");
  });

  test("refreshes the credential through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: {} }));
    let counter = 0;
    const client = new StoplightClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `key-${counter}`;
      },
    });
    await client.unpublishVersion("123");
    await client.unpublishVersion("123");
    expect(calls[0]?.headers.get("Authorization")).toBe("key-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("key-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://api.stoplight.io/v1",
      "/versions/{versionId}/export/{format}",
      { versionId: "a b", format: "oas.json" },
      { projectId: "pr-1", page: undefined }
    );
    expect(url).toBe("https://api.stoplight.io/v1/versions/a%20b/export/oas.json?projectId=pr-1");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://api.stoplight.io/v1", "/versions/{versionId}", { versionId: "../admin" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://api.stoplight.io/v1", "/versions/{versionId}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/versions")).toThrow();
  });

  test("rejects CRLF injection in path parameters", () => {
    expect(() => buildUrl("https://api.stoplight.io/v1", "/versions/{versionId}", { versionId: "a\r\nX: 1" })).toThrow();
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

  test("publish_anonymous handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { url: "https://anon.api-docs.io/v1" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("publish_anonymous", { url: "http://petstore.swagger.io/v2/swagger.json" }, client);
    expect(result).toEqual({ url: "https://anon.api-docs.io/v1" });
    expect(calls[0]?.url).toBe("https://api.stoplight.io/v1/versions/publish/anon");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ url: "http://petstore.swagger.io/v2/swagger.json" });
  });

  test("export_version handler validates the format enum", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { swagger: "2.0" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("export_version", { versionId: "123", format: "stoplight.yaml" }, client);
    expect(result).toEqual({ swagger: "2.0" });
    expect(calls[0]?.url).toBe("https://api.stoplight.io/v1/versions/123/export/stoplight.yaml");
    const tool = MCP_TOOLS_BY_NAME.get("export_version");
    expect(tool?.inputSchema.safeParse({ versionId: "123", format: "pdf" }).success).toBe(false);
  });

  test("import_version handler forwards options to the SDK", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, {
        data: {
          workspaceId: "ws",
          projectId: "pr",
          versionId: "123",
          schemaCount: 0,
          textSectionCount: 0,
          traitCount: 0,
          endpointCount: 0,
          testCount: 0,
          format: "STOPLIGHTX",
        },
      })
    );
    const client = makeClient(fetch);
    const result = (await callMcpTool(
      "import_version",
      { versionId: "123", specData: "swagger: '2.0'", options: { removeExtraTraits: true } },
      client
    )) as { data: { format: string } };
    expect(result.data.format).toBe("STOPLIGHTX");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      specData: "swagger: '2.0'",
      options: { removeExtraTraits: true },
    });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("publish_version");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ versionId: "123", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ versionId: "123" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("unpublish_version handler is authenticated", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { data: {} }));
    const client = makeClient(fetch);
    await callMcpTool("unpublish_version", { versionId: "123" }, client);
    expect(calls[0]?.url).toBe("https://api.stoplight.io/v1/versions/123/unpublish");
    expect(calls[0]?.headers.get("Authorization")).toBe("test-api-key");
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
    expect(here.endsWith(path.join("packages", "apisguru-apis-stoplight.io-api-v1-openapi", "test"))).toBe(true);
  });
});
