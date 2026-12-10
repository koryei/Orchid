import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WebSecurityScannerClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const BASE = "https://websecurityscanner.googleapis.com";

describe("endpoint manifest", () => {
  test("covers every operation of the OpenAPI document exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(11);
    expect(keys).toContain("DELETE /v1/{name}");
    expect(keys).toContain("GET /v1/{name}");
    expect(keys).toContain("PATCH /v1/{name}");
    expect(keys).toContain("POST /v1/{name}:start");
    expect(keys).toContain("POST /v1/{name}:stop");
    expect(keys).toContain("GET /v1/{parent}/crawledUrls");
    expect(keys).toContain("GET /v1/{parent}/findingTypeStats");
    expect(keys).toContain("GET /v1/{parent}/findings");
    expect(keys).toContain("GET /v1/{parent}/scanConfigs");
    expect(keys).toContain("POST /v1/{parent}/scanConfigs");
    expect(keys).toContain("GET /v1/{parent}/scanRuns");
  });
});

describe("WebSecurityScannerClient", () => {
  test("listScanConfigs calls the typed endpoint with the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ scanConfigs: [{ name: "a" }] }));
    const client = new WebSecurityScannerClient({ fetch });
    const result = await client.listScanConfigs("projects/demo");
    expect(result).toEqual({ scanConfigs: [{ name: "a" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/demo/scanConfigs`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call() forwards query parameters and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ findings: [] }));
    const client = createClient({ fetch });
    await client.call("websecurityscanner.projects.scanConfigs.scanRuns.findings.list", {
      path: { parent: "projects/p/scanConfigs/c/scanRuns/r" },
      query: { pageSize: 25, pageToken: "tok", filter: "finding_type=XSS", missing: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p/scanConfigs/c/scanRuns/r/findings");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("filter")).toBe("finding_type=XSS");
    expect(url.searchParams.has("missing")).toBe(false);
  });

  test("call() serialises JSON bodies for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/scanConfigs/c" }));
    const client = new WebSecurityScannerClient({ fetch, accessToken: "test-token" });
    await client.createScanConfig("projects/demo", {
      body: { displayName: "Demo", startingUrls: ["https://example.test"] },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      displayName: "Demo",
      startingUrls: ["https://example.test"],
    });
  });

  test("sends the API key as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WebSecurityScannerClient({ fetch, apiKey: "abc123" });
    await client.startScanRun("projects/p/scanConfigs/c");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/p/scanConfigs/c:start");
    expect(url.searchParams.get("key")).toBe("abc123");
    expect(calls[0]?.method).toBe("POST");
  });

  test("rejects path traversal and unknown operations", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WebSecurityScannerClient({ fetch });
    await expect(
      client.call("websecurityscanner.projects.scanConfigs.delete", { path: { name: "../secret" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("websecurityscanner.projects.scanConfigs.delete", { path: { name: "a/../b" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("websecurityscanner.projects.scanConfigs.delete", { path: { name: "a/%2e%2e/b" } })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      client.call("websecurityscanner.projects.scanConfigs.delete", { path: { name: "a b" } })
    ).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
    await client.call("websecurityscanner.projects.scanConfigs.delete", {
      path: { name: "projects/p/scanConfigs/c" },
    });
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/p/scanConfigs/c`);
    expect(() => client.endpoint("websecurityscanner.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() =>
      new WebSecurityScannerClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")
    ).toThrow("Unsupported protocol");
    expect(
      new WebSecurityScannerClient({ baseUrl: "https://example.test/api/" }).buildUrl("/v1/x").toString()
    ).toBe("https://example.test/api/v1/x");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new WebSecurityScannerClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getFinding("projects/p/scanConfigs/c/scanRuns/r/findings/f")).resolves.toEqual({
      ok: true,
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new WebSecurityScannerClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .stopScanRun("projects/p/scanConfigs/c/scanRuns/r")
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new WebSecurityScannerClient({ fetch, maxRetries: 3 });
    await expect(client.deleteScanConfig("projects/p/scanConfigs/c")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new WebSecurityScannerClient({ fetch, maxRetries: 0 });
    await expect(client.listScanRuns("projects/p/scanConfigs/c")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new WebSecurityScannerClient({
        fetch,
        headers: { "X-Bad": "a\r\nInjected: 1" },
        maxRetries: 0,
      }).listFindings("projects/p/scanConfigs/c/scanRuns/r")
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new WebSecurityScannerClient({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).listScanConfigs(
        "projects/p"
      )
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new WebSecurityScannerClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listCrawledUrls("projects/p/scanConfigs/c/scanRuns/r", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("honours a per-attempt timeout", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timed out")));
      });
    const client = new WebSecurityScannerClient({ fetch: fetchImpl, timeoutMs: 5, maxRetries: 0 });
    await expect(client.listFindingTypeStats("projects/p/scanConfigs/c/scanRuns/r")).rejects.toThrow(
      "timed out"
    );
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ path: { name: "projects/p" } }).success).toBe(true);
    }
    expect(toolNameFor("websecurityscanner.projects.scanConfigs.scanRuns.findings.list")).toBe(
      "projects_scan_configs_scan_runs_findings_list"
    );
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ findingType: "XSS", severity: "HIGH" }));
    const tools = createMcpTools(new WebSecurityScannerClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.operationId === "websecurityscanner.projects.scanConfigs.scanRuns.findings.get"
    );
    if (!tool) {
      throw new Error("findings get tool missing");
    }
    const result = await tool.handler({
      path: { name: "projects/p/scanConfigs/c/scanRuns/r/findings/f" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"findingType\":\"XSS\",\"severity\":\"HIGH\"}");
    expect(calls[0]?.url).toBe(`${BASE}/v1/projects/p/scanConfigs/c/scanRuns/r/findings/f`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new WebSecurityScannerClient({ fetch, maxRetries: 0 }));
    const name = toolNameFor("websecurityscanner.projects.scanConfigs.list");
    const invalid = await server.callTool(name, { path: { parent: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool(name, { extra: true });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool(name, { path: { parent: "projects/p" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new WebSecurityScannerClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-websecurityscanner-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
