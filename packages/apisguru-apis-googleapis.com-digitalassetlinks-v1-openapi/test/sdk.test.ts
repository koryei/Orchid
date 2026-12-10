import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CheckResponse,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import * as index from "../src/index";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v1/assetlinks:bulkCheck",
      "GET /v1/assetlinks:check",
      "GET /v1/statements:list",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("digitalassetlinks."))).toBe(true);
  });

  test("re-exports the public surface from src/index.ts", () => {
    expect(index.OrchidClient).toBe(OrchidClient);
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(3);
    expect(index.MCP_SERVER.tools.length).toBe(3);
  });
});

describe("OrchidClient", () => {
  test("check builds Google discovery query parameters from selectors", async () => {
    const payload: CheckResponse = { linked: true, maxAge: "600s", errorCode: ["ERROR_CODE_UNSPECIFIED"] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.check({
      relation: "delegate_permission/common.handle_all_urls",
      source: { webSite: "https://www.google.com" },
      target: {
        androidAppPackageName: "com.google.android.apps.maps",
        androidAppCertificateSha256Fingerprint: "14:6D:E9",
      },
      prettyPrint: false,
      xgafv: "2",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://digitalassetlinks.googleapis.com");
    expect(url.pathname).toBe("/v1/assetlinks:check");
    expect(url.searchParams.get("relation")).toBe("delegate_permission/common.handle_all_urls");
    expect(url.searchParams.get("source.web.site")).toBe("https://www.google.com");
    expect(url.searchParams.get("target.androidApp.packageName")).toBe("com.google.android.apps.maps");
    expect(url.searchParams.get("target.androidApp.certificate.sha256Fingerprint")).toBe("14:6D:E9");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("listStatements forwards relation and source asset", async () => {
    const payload = {
      maxAge: "300s",
      statements: [
        {
          relation: "delegate_permission/common.handle_all_urls",
          source: { web: { site: "https://www.google.com" } },
          target: { androidApp: { packageName: "com.google.android.apps.maps" } },
        },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.listStatements({
      relation: "delegate_permission/common.handle_all_urls",
      source: { androidAppPackageName: "com.example.app" },
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/statements:list");
    expect(url.searchParams.get("source.androidApp.packageName")).toBe("com.example.app");
    expect(url.searchParams.get("relation")).toBe("delegate_permission/common.handle_all_urls");
  });

  test("bulkCheck POSTs the JSON body with a content type header", async () => {
    const payload = { checkResults: [{ linked: false }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const body = {
      defaultRelation: "delegate_permission/common.handle_all_urls",
      statements: [{ source: { web: { site: "https://a.test" } }, target: { web: { site: "https://b.test" } } }],
    };
    const result = await client.bulkCheck(body, { quotaUser: "worker-1" });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/assetlinks:bulkCheck");
    expect(url.searchParams.get("quotaUser")).toBe("worker-1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ linked: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.check({ relation: "r/x" })).resolves.toEqual({ linked: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listStatements().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.bulkCheck({ statements: [{}] })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.check()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listStatements({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols in base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/statements:list")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /v1/assetlinks:bulkCheck",
      "GET /v1/assetlinks:check",
      "GET /v1/statements:list",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("assetlinks_check handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ linked: true, maxAge: "60s" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "assetlinks_check");
    if (!tool) {
      throw new Error("assetlinks_check tool missing");
    }
    const result = await tool.handler({ relation: "delegate_permission/common.handle_all_urls" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"linked":true,"maxAge":"60s"}');
    expect(calls).toHaveLength(1);
  });

  test("assetlinks_bulk_check handler posts a validated body", async () => {
    const { fetch, calls } = mockFetch(() => json({ checkResults: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("assetlinks_bulk_check", {
      defaultRelation: "delegate_permission/common.handle_all_urls",
      statements: [{ target: { web: { site: "https://b.test" } } }],
      skipCacheLookup: true,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"checkResults":[]}');
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.statements).toHaveLength(1);
    expect(sent.skipCacheLookup).toBe(true);
    expect(sent.defaultRelation).toBe("delegate_permission/common.handle_all_urls");
  });

  test("statements_list handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("statements_list", { relation: "r/x" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("invalid input is rejected before any HTTP call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const empty = await server.callTool("assetlinks_bulk_check", { statements: [] });
    expect(empty.isError).toBe(true);
    const unknownField = await server.callTool("statements_list", { nope: 1 });
    expect(unknownField.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
    expect(server.name).toBe("apisguru-apis-googleapis.com-digitalassetlinks-v1-openapi");
  });
});
