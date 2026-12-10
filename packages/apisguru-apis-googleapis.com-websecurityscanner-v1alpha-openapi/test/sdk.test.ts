import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

function toolNamed(name: string) {
  const tool = MCP_TOOLS.find((entry) => entry.name === name);
  if (!tool) {
    throw new Error(`${name} tool missing`);
  }
  return tool;
}

const PROJECT = "projects/demo";
const CONFIG = `${PROJECT}/scanConfigs/cfg-1`;
const RUN = `${CONFIG}/scanRuns/run-1`;
const FINDING = `${RUN}/findings/f-1`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "DELETE /v1alpha/{name}",
      "GET /v1alpha/{name}",
      "PATCH /v1alpha/{name}",
      "POST /v1alpha/{name}:start",
      "POST /v1alpha/{name}:stop",
      "GET /v1alpha/{parent}/crawledUrls",
      "GET /v1alpha/{parent}/findingTypeStats",
      "GET /v1alpha/{parent}/findings",
      "GET /v1alpha/{parent}/scanConfigs",
      "POST /v1alpha/{parent}/scanConfigs",
      "GET /v1alpha/{parent}/scanRuns",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("websecurityscanner."))).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listScanConfigs encodes the parent path and forwards paging params", async () => {
    const payload = { scanConfigs: [{ name: CONFIG, displayName: "demo" }], nextPageToken: "t2" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listScanConfigs(PROJECT, { pageSize: 5, pageToken: "t1" });

    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://websecurityscanner.googleapis.com");
    expect(url.pathname).toBe("/v1alpha/projects/demo/scanConfigs");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("createScanConfig posts a JSON body to the project scanConfigs collection", async () => {
    const body = { displayName: "site", startingUrls: ["https://example.test"] };
    const { fetch, calls } = mockFetch(() => json({ name: CONFIG, ...body }));
    const client = createClient({ fetch });
    const created = await client.createScanConfig(PROJECT, body);

    expect(created.name).toBe(CONFIG);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1alpha/projects/demo/scanConfigs");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("deleteScanConfig keeps the resource-name hierarchy and sends DELETE", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deleteScanConfig(CONFIG);

    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1alpha/projects/demo/scanConfigs/cfg-1");
  });

  test("startScanRun and stopScanRun target the custom-verb paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json({ name: RUN, executionState: url.pathname.endsWith(":stop") ? "FINISHED" : "SCANNING" })
    );
    const client = new OrchidClient({ fetch });

    const started = await client.startScanRun(CONFIG);
    const stopped = await client.stopScanRun(RUN);

    expect(started.executionState).toBe("SCANNING");
    expect(stopped.executionState).toBe("FINISHED");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1alpha/projects/demo/scanConfigs/cfg-1:start");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/v1alpha/projects/demo/scanConfigs/cfg-1/scanRuns/run-1:stop"
    );
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("patchScanConfig sends PATCH with updateMask and the ScanConfig body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CONFIG, displayName: "renamed" }));
    const client = new OrchidClient({ fetch });
    const patched = await client.patchScanConfig(
      CONFIG,
      { displayName: "renamed" },
      { updateMask: "displayName" }
    );

    expect(patched.displayName).toBe("renamed");
    expect(calls[0]?.method).toBe("PATCH");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/projects/demo/scanConfigs/cfg-1");
    expect(url.searchParams.get("updateMask")).toBe("displayName");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "renamed" });
  });

  test("listFindings forwards the required filter plus paging params", async () => {
    const { fetch, calls } = mockFetch(() => json({ findings: [{ name: FINDING }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listFindings(RUN, { filter: "finding_type=XSS_ERROR", pageSize: 10 });

    expect(result.findings?.[0]?.name).toBe(FINDING);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/projects/demo/scanConfigs/cfg-1/scanRuns/run-1/findings");
    expect(url.searchParams.get("filter")).toBe("finding_type=XSS_ERROR");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("getFinding, listCrawledUrls and listFindingTypeStats hit their resources", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/crawledUrls")) {
        return json({ crawledUrls: [{ url: "https://example.test/a", httpMethod: "GET" }] });
      }
      if (url.pathname.endsWith("/findingTypeStats")) {
        return json({ findingTypeStats: [{ findingType: "XSS_ERROR", findingCount: 2 }] });
      }
      return json({ name: FINDING, findingType: "XSS_ERROR" });
    });
    const client = new OrchidClient({ fetch });

    const finding = await client.getFinding(FINDING);
    const crawled = await client.listCrawledUrls(RUN);
    const stats = await client.listFindingTypeStats(RUN);

    expect(finding.findingType).toBe("XSS_ERROR");
    expect(crawled.crawledUrls?.[0]?.httpMethod).toBe("GET");
    expect(stats.findingTypeStats?.[0]?.findingCount).toBe(2);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/v1alpha/projects/demo/scanConfigs/cfg-1/scanRuns/run-1/findings/f-1"
    );
    expect(calls).toHaveLength(3);
  });

  test("listScanRuns uses the ScanRun collection under a ScanConfig", async () => {
    const { fetch, calls } = mockFetch(() => json({ scanRuns: [{ name: RUN }] }));
    const client = new OrchidClient({ fetch });
    await client.listScanRuns(CONFIG, { pageToken: "abc" });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha/projects/demo/scanConfigs/cfg-1/scanRuns");
    expect(url.searchParams.get("pageToken")).toBe("abc");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ scanConfigs: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listScanConfigs(PROJECT)).resolves.toEqual({ scanConfigs: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body after exhausting retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listScanConfigs(PROJECT).catch((err: unknown) => err);

    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getFinding(FINDING)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listScanConfigs(PROJECT)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and non-http protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1alpha/x")).toThrow("Unsupported protocol");
    await expect(new OrchidClient().getFinding("")).rejects.toThrow("Missing path parameter: name");
  });

  test("buildUrl drops empty query values and keeps same-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "https://example.test/api" });
    const url = client.buildUrl("/v1alpha/p", { a: "1", b: undefined, c: "" });
    expect(url.toString()).toBe("https://example.test/api/v1alpha/p?a=1");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_scan_configs handler executes the SDK call through the server", async () => {
    const { fetch } = mockFetch(() => json({ scanConfigs: [{ name: CONFIG }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("list_scan_configs", { parent: PROJECT });

    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ scanConfigs: [{ name: CONFIG }] }));
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("get_finding handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "forbidden" }, 403));
    const tool = createMcpTools(new OrchidClient({ fetch })).find(
      (entry) => entry.name === "get_finding"
    );
    if (!tool) {
      throw new Error("get_finding tool missing");
    }
    const invalid = await tool.handler({ name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await tool.handler({ name: FINDING });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create_scan_config handler posts the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CONFIG, displayName: "site" }));
    const tool = createMcpTools(new OrchidClient({ fetch })).find(
      (entry) => entry.name === "create_scan_config"
    );
    if (!tool) {
      throw new Error("create_scan_config tool missing");
    }
    const result = await tool.handler({ parent: PROJECT, body: { displayName: "site" } });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "site" });
  });

  test("rejects scan config bodies with unknown fields", () => {
    const parsed = toolNamed("create_scan_config").inputSchema.safeParse({
      parent: PROJECT,
      body: { displayName: "site", bogusField: true },
    });
    expect(parsed.success).toBe(false);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
