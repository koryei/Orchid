import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const CVRF_ALL = "GET /security/advisories/cvrf/all";
const OVAL_LAST = "GET /security/advisories/oval/severity/{severity}/lastpublished";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain(CVRF_ALL);
    expect(keys).toContain(OVAL_LAST);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getCvrfAll hits the CVRF collection endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ advisories: [] }));
    const client = new OrchidClient({ fetch });
    const result = await client.getCvrfAll();
    expect(result).toEqual({ advisories: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.cisco.com/security/advisories/cvrf/all");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the OAuth2 bearer token when configured", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.getOvalAll();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("getCvrfByYear interpolates the year path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getCvrfByYear("2018");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/security/advisories/cvrf/year/2018");
  });

  test("encodes hostile path segments so traversal cannot escape the route", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.getCvrfAdvisoryById("../../admin");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/security/advisories/cvrf/advisory/..%2F..%2Fadmin");
  });

  test("getCvrfBySeverityFirstPublished forwards severity and date range", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.getCvrfBySeverityFirstPublished("high", { startDate: "2018-01-01", endDate: "2018-02-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/security/advisories/cvrf/severity/high/firstpublished");
    expect(url.searchParams.get("startDate")).toBe("2018-01-01");
    expect(url.searchParams.get("endDate")).toBe("2018-02-01");
  });

  test("getOvalByProduct passes the product as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.getOvalByProduct("Cisco IOS");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/security/advisories/oval/product");
    expect(url.searchParams.get("product")).toBe("Cisco IOS");
  });

  test("getIosXe and getOvalLatest reach their templated endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.getIosXe("15.6(2)T");
    await client.getOvalLatest(5);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/security/advisories/iosxe");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("version")).toBe("15.6(2)T");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/security/advisories/oval/latest/5");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: 1 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCvrfAll()).resolves.toEqual([{ id: 1 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOvalAll().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCvrfByCve("CVE-2018-1234")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getCvrfAll()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCvrfAll({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/security/advisories/cvrf/all")).toThrow("Unsupported protocol");
    expect(() => OrchidClient.expandPath("/cvrf/year/{year}", {})).toThrow("Missing path parameter: year");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getCvrfAll()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("MCP tool paths match the SDK endpoint manifest", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const entry of MCP_TOOLS) {
      expect(sdkKeys.has(`${entry.method} ${entry.path}`)).toBe(true);
    }
  });

  test("cvrf_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ advisory: "cisco-sa-1" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((candidate) => candidate.name === "cvrf_all");
    if (!entry) {
      throw new Error("cvrf_all tool missing");
    }
    const result = await entry.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"advisory":"cisco-sa-1"}]');
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("cvrf_by_severity", { severity: "catastrophic" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("cvrf_by_severity", { severity: "critical" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all operations", async () => {
    const { fetch } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
  });
});
