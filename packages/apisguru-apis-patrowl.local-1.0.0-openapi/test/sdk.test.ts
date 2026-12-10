import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PatrowlEnginesClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  createMcpServer,
  createTools,
  findTool,
  scanIdInput,
  startScanInput,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  authorization: string | null;
  contentType: string | null;
  body: string | null;
}

const OK = { page: "index", status: "ok" };

const FINDINGS = [
  {
    issue_id: 1,
    severity: "high",
    title: "TLS 1.0 supported",
    confidence: "certain",
    target_addrs: ["8.8.8.8"],
    meta_vuln_refs: { cve: ["CVE-2011-3389"] },
  },
];

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      authorization: headers.get("Authorization"),
      contentType: headers.get("Content-Type"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ status: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 14 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(14);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /");
    expect(keys).toContain("GET /clean");
    expect(keys).toContain("GET /clean/{scanId}");
    expect(keys).toContain("GET /getfindings/{scanId}");
    expect(keys).toContain("GET /info");
    expect(keys).toContain("GET /liveness");
    expect(keys).toContain("GET /readiness");
    expect(keys).toContain("GET /reloadconfig");
    expect(keys).toContain("POST /startscan");
    expect(keys).toContain("GET /status");
    expect(keys).toContain("GET /status/{scanId}");
    expect(keys).toContain("GET /stop/{scanId}");
    expect(keys).toContain("GET /stopscans");
    expect(keys).toContain("GET /test");
  });

  test("MCP_TOOLS covers the same 14 operations with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(14);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("get_findings")?.path).toBe("/getfindings/{scanId}");
    expect(findTool("does_not_exist")).toBeUndefined();
  });
});

describe("PatrowlEnginesClient", () => {
  test("getDefaultPage requests the root path and sends the bearer token", async () => {
    const mock = makeFetch([jsonResponse(OK)]);
    const client = createClient({ fetch: mock.fetch, token: "secret-token", baseUrl: "http://engine.test" });
    const result = await client.getDefaultPage();

    expect(result.page).toBe("index");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.authorization).toBe("Bearer secret-token");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("http://engine.test");
    expect(url.pathname).toBe("/");
  });

  test("cleanScan interpolates and encodes the scanId path parameter", async () => {
    const mock = makeFetch([jsonResponse({ status: "cleaned" })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "http://patrowl.local" });
    const result = await client.cleanScan(42);

    expect(result.status).toBe("cleaned");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/clean/42");
  });

  test("getFindings returns the findings array", async () => {
    const mock = makeFetch([jsonResponse(FINDINGS)]);
    const client = new PatrowlEnginesClient({ fetch: mock.fetch });
    const findings = await client.getFindings(7);

    expect(findings.length).toBe(1);
    expect(findings[0]?.severity).toBe("high");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/getfindings/7");
  });

    test("startScan posts the scan definition as JSON", async () => {
    const mock = makeFetch([jsonResponse({ status: "started" })]);
    const client = createClient({ fetch: mock.fetch });
    const body = {
      scan_id: 1,
      assets: [{ id: "3", value: "8.8.8.8", datatype: "ip" as const, criticity: "high" as const }],
      options: { depth: 2 },
    };
    await client.startScan(body);

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(body);
    expect(new URL(call?.url ?? "").pathname).toBe("/startscan");
  });

  test("status, stop and maintenance operations hit their own paths", async () => {
    const mock = makeFetch([
      jsonResponse(OK),
      jsonResponse(OK),
      jsonResponse(OK),
      jsonResponse(OK),
      jsonResponse(OK),
      jsonResponse(OK),
      jsonResponse(OK),
      jsonResponse(OK),
    ]);
    const client = createClient({ fetch: mock.fetch });
    await client.getStatus();
    await client.getScanStatus(5);
    await client.stopScan(5);
    await client.stopScans();
    await client.cleanScans();
    await client.getInfo();
    await client.reloadConfig();
    await client.getTestPage();

    const paths = mock.calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/status",
      "/status/5",
      "/stop/5",
      "/stopscans",
      "/clean",
      "/info",
      "/reloadconfig",
      "/test",
    ]);
  });

  test("liveness and readiness probes return their raw payloads", async () => {
    const mock = makeFetch([new Response("alive", { status: 200 }), new Response("", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch });

    expect(await client.getLiveness()).toBe("alive");
    expect(await client.getReadiness()).toBeUndefined();
    expect(mock.calls.map((call) => new URL(call.url).pathname)).toEqual(["/liveness", "/readiness"]);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ status: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(OK),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getStatus();

    expect(result.status).toBe("ok");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ status: "unavailable" }, 503),
      jsonResponse({ status: "unavailable" }, 503),
      jsonResponse(OK),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.stopScans();

    expect(result.status).toBe("ok");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ status: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getScanStatus(999)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([new Response("{not json", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getInfo()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a non-http base URL before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(OK)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "ftp://engine.test" });

    await expect(client.getDefaultPage()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([jsonResponse(OK)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.getDefaultPage()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects path traversal in scanId before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(OK)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.stopScan("../admin" as unknown as number)).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("every tool handler validates input and calls the matching SDK method", async () => {
    const responses = MCP_TOOLS.map(() => jsonResponse(OK));
    const mock = makeFetch(responses);
    const server = createMcpServer({ fetch: mock.fetch, token: "t" });
    const argsByTool: Record<string, unknown> = {
      clean_scan: { scanId: 1 },
      get_findings: { scanId: 2 },
      start_scan: { scan_id: 3, assets: [{ value: "8.8.8.8", datatype: "ip" }] },
      get_scan_status: { scanId: 4 },
      stop_scan: { scanId: 5 },
    };

    for (const tool of MCP_TOOLS) {
      const result = await server.callTool(tool.name, argsByTool[tool.name] ?? {});
      expect(result).toBeDefined();
    }
    expect(mock.calls.length).toBe(MCP_TOOLS.length);
    const calledKeys = mock.calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(calledKeys.sort()).toEqual(
      [
        "GET /",
        "GET /clean",
        "GET /clean/1",
        "GET /getfindings/2",
        "GET /info",
        "GET /liveness",
        "GET /readiness",
        "GET /reloadconfig",
        "POST /startscan",
        "GET /status",
        "GET /status/4",
        "GET /stop/5",
        "GET /stopscans",
        "GET /test",
      ].sort()
    );
  });

  test("tool handlers reject invalid input before any HTTP call", async () => {
    const mock = makeFetch([jsonResponse(OK)]);
    const tools = createTools(new PatrowlEnginesClient({ fetch: mock.fetch }));
    const stop = tools.find((tool) => tool.name === "stop_scan");
    expect(stop).toBeDefined();

    await expect(stop?.handler({ scanId: "5" })).rejects.toThrow();
    await expect(stop?.handler({})).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("unknown tool names are rejected", async () => {
    const mock = makeFetch([jsonResponse(OK)]);
    const server = createMcpServer({ fetch: mock.fetch });
    await expect(server.callTool("nope", {})).rejects.toThrow("Unknown MCP tool: nope");
    expect(mock.calls.length).toBe(0);
  });

  test("scanId schema rejects negatives and unknown properties", () => {
    expect(scanIdInput.safeParse({ scanId: 1 }).success).toBe(true);
    expect(scanIdInput.safeParse({ scanId: -1 }).success).toBe(false);
    expect(scanIdInput.safeParse({ scanId: 1, extra: true }).success).toBe(false);
  });

  test("startScan schema validates asset enums and rejects unknown properties", () => {
    expect(startScanInput.safeParse({ scan_id: 1 }).success).toBe(true);
    expect(
      startScanInput.safeParse({ assets: [{ value: "8.8.8.8", datatype: "ip", criticity: "high" }] }).success
    ).toBe(true);
    expect(startScanInput.safeParse({ assets: [{ datatype: "not-a-type" }] }).success).toBe(false);
    expect(startScanInput.safeParse({ scan_id: 1, extra: true }).success).toBe(false);
  });
});
