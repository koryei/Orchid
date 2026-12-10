import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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
  test("covers all 51 OpenAPI operations uniquely", () => {
    expect(SDK_ENDPOINTS).toHaveLength(51);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(51);
    expect(keys.has("GET /v1/courses")).toBe(true);
    expect(keys.has("GET /v1/trainers/{trainer_id}/analysis/horse-age")).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0 && e.method === "GET")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listCourses decodes a JSON page and hits /v1/courses", async () => {
    const page = { courses: [{ id: "crs_1", course: "Ascot", region_code: "gb", region: "GB" }], total: 1 };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch });
    const result = await client.listCourses({ region_codes: ["gb", "ire"] });
    expect(result).toEqual(page);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.theracingapi.com");
    expect(url.pathname).toBe("/v1/courses");
    expect(url.searchParams.getAll("region_codes")).toEqual(["gb", "ire"]);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends HTTP Basic authorization when credentials are configured", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch, username: "user", password: "pass" });
    await client.listRegions();
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("substitutes path parameters and forwards analysis filters", async () => {
    const body = { id: "hrs_1", query: [["course", "ascot"]], distances: [] };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = new OrchidClient({ fetch });
    const result = await client.horseDistanceTimeAnalysis("hrs_1", {
      course: ["ascot"],
      start_date: "2020-01-01",
      min_distance_y: 1600,
    });
    expect(result).toEqual(body);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/horses/hrs_1/analysis/distance-times");
    expect(url.searchParams.get("start_date")).toBe("2020-01-01");
    expect(url.searchParams.get("min_distance_y")).toBe("1600");
    expect(url.searchParams.getAll("course")).toEqual(["ascot"]);
    expect(url.searchParams.has("horse_id")).toBe(false);
  });

  test("encodes hostile path segments instead of escaping the origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ race_id: "x", runners: [] }));
    const client = new OrchidClient({ fetch });
    await client.getResult("../../etc/passwd");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.theracingapi.com");
    expect(url.pathname).toBe("/v1/results/..%2F..%2Fetc%2Fpasswd");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ detail: "slow down" }, 429, { "Retry-After": "0" })
        : json({ total: 0, limit: 25, skip: 0, query: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const page = await client.listResults();
    expect(page.total).toBe(0);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCourses().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ detail: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.searchHorses({ name: "Frankel" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listRegions()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listRegions({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/courses")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json([]));
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(injected.listRegions()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(51);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(51);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ search_results: [{ id: "jck_1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_jockeys");
    if (!tool) {
      throw new Error("search_jockeys tool missing");
    }
    const result = await tool.handler({ name: "Dettori" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ search_results: [{ id: "jck_1" }] }));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("name")).toBe("Dettori");
  });

  test("path-parameter tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("trainer_course_analysis", { trainer_id: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("trainer_course_analysis", { trainer_id: "trn_1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/trainers/trn_1/analysis/courses");
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(51);
  });
});
