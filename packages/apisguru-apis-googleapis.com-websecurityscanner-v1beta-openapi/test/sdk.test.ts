import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Finding,
  type ScanConfig,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const SPEC_ENDPOINTS: readonly string[] = [
  "DELETE /v1beta/{name}",
  "GET /v1beta/{name}",
  "PATCH /v1beta/{name}",
  "POST /v1beta/{name}:start",
  "POST /v1beta/{name}:stop",
  "GET /v1beta/{parent}/crawledUrls",
  "GET /v1beta/{parent}/findingTypeStats",
  "GET /v1beta/{parent}/findings",
  "GET /v1beta/{parent}/scanConfigs",
  "POST /v1beta/{parent}/scanConfigs",
  "GET /v1beta/{parent}/scanRuns",
];

const SCAN_CONFIG: ScanConfig = {
  name: "projects/p/scanConfigs/c",
  displayName: "demo",
  startingUrls: ["https://example.test/"],
  maxQps: 15,
};

const FINDING: Finding = {
  name: "projects/p/scanConfigs/c/scanRuns/r/findings/f",
  severity: "HIGH",
  findingType: "XSS",
  trackingId: "track-1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([...SPEC_ENDPOINTS]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listScanConfigs issues GET on the project path and decodes the page", async () => {
    const page = { scanConfigs: [SCAN_CONFIG], nextPageToken: "tok" };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch });
    const result = await client.listScanConfigs({ parent: "projects/p", pageSize: 5 });
    expect(result).toEqual(page);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/projects/p/scanConfigs");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getFinding encodes the nested resource name and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(FINDING));
    const client = createClient({ fetch, accessToken: "token-123", apiKey: "key-123" });
    const result = await client.getFinding({ name: "projects/p/scanConfigs/c/scanRuns/r/findings/f" });
    expect(result).toEqual(FINDING);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/projects/p/scanConfigs/c/scanRuns/r/findings/f");
    expect(url.searchParams.get("key")).toBe("key-123");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("createScanConfig posts a JSON body to the project collection", async () => {
    const { fetch, calls } = mockFetch(() => json(SCAN_CONFIG));
    const client = new OrchidClient({ fetch });
    const created = await client.createScanConfig({ parent: "projects/p" }, SCAN_CONFIG);
    expect(created).toEqual(SCAN_CONFIG);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SCAN_CONFIG);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta/projects/p/scanConfigs");
  });

  test("patchScanConfig sends PATCH with updateMask query and body", async () => {
    const { fetch, calls } = mockFetch(() => json(SCAN_CONFIG));
    const client = new OrchidClient({ fetch });
    await client.patchScanConfig(
      { name: "projects/p/scanConfigs/c", updateMask: "displayName" },
      { displayName: "renamed" }
    );
    expect(calls[0]?.method).toBe("PATCH");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/projects/p/scanConfigs/c");
    expect(url.searchParams.get("updateMask")).toBe("displayName");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "renamed" });
  });

  test("startScanConfig and stopScanRun post to the custom-method paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/scanConfigs/c/scanRuns/r" }));
    const client = new OrchidClient({ fetch });
    await client.startScanConfig({ name: "projects/p/scanConfigs/c" });
    await client.stopScanRun({ name: "projects/p/scanConfigs/c/scanRuns/r" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta/projects/p/scanConfigs/c:start");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/v1beta/projects/p/scanConfigs/c/scanRuns/r:stop"
    );
  });

  test("deleteScanConfig issues DELETE and tolerates an empty payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteScanConfig({ name: "projects/p/scanConfigs/c" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listCrawledUrls, listFindingTypeStats, listFindings and listScanRuns hit their paths", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const parent = "projects/p/scanConfigs/c/scanRuns/r";
    await client.listCrawledUrls({ parent, pageToken: "t1" });
    await client.listFindingTypeStats({ parent });
    await client.listFindings({ parent, filter: "finding_type=XSS" });
    await client.listScanRuns({ parent: "projects/p/scanConfigs/c" });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      `/v1beta/${parent}/crawledUrls`,
      `/v1beta/${parent}/findingTypeStats`,
      `/v1beta/${parent}/findings`,
      "/v1beta/projects/p/scanConfigs/c/scanRuns",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageToken")).toBe("t1");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("filter")).toBe("finding_type=XSS");
  });

  test("maps standard Google query parameters onto the wire", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.listScanConfigs({
      parent: "projects/p",
      alt: "json",
      prettyPrint: true,
      quotaUser: "quota",
      fields: "scanConfigs/displayName",
      xgafv: "2",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota");
    expect(url.searchParams.get("fields")).toBe("scanConfigs/displayName");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ scanConfigs: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listScanConfigs({ parent: "projects/p" })).resolves.toEqual({ scanConfigs: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listScanRuns({ parent: "projects/p/scanConfigs/c" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listScanConfigs({ parent: "projects/p" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listScanConfigs({ parent: "projects/p" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listScanConfigs({ parent: "projects/p" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("blocks path traversal and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta/{name}", { name: "projects/p" })).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.buildUrl("/v1beta/{name}", { name: "projects/../secret" })).toThrow("Unsafe path parameter");
    expect(() => safe.buildUrl("/v1beta/{name}", {})).toThrow("Missing required path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([...SPEC_ENDPOINTS]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_scan_configs handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ scanConfigs: [SCAN_CONFIG] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_scan_configs");
    if (!tool) {
      throw new Error("list_scan_configs tool missing");
    }
    const result = await tool.handler({ parent: "projects/p" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ scanConfigs: [SCAN_CONFIG] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta/projects/p/scanConfigs");
  });

  test("create_scan_config validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_scan_config", { parent: "projects/p", body: { maxQps: 99 } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_scan_config", {
      parent: "projects/p",
      body: { displayName: "x", startingUrls: ["https://example.test/"] },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("stop_scan_run posts the empty request body through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/scanConfigs/c/scanRuns/r" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("stop_scan_run", {
      name: "projects/p/scanConfigs/c/scanRuns/r",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({});
  });

  test("unknown tools return an error result and every tool is listed", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_ENDPOINTS.length);
  });
});
