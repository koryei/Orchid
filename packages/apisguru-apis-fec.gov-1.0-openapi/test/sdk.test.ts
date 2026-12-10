import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const page = { pagination: { page: 1, per_page: 20, count: 1 }, results: [{ committee_id: "C00000001" }] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operation id", () => {
    expect(SDK_ENDPOINTS.length).toBe(92);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET")).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.path)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("includes templated and nested paths", () => {
    const paths = new Set(SDK_ENDPOINTS.map((entry) => entry.path));
    expect(paths.has("/candidate/{candidate_id}/")).toBe(true);
    expect(paths.has("/schedules/schedule_a/{sub_id}/")).toBe(true);
    expect(paths.has("/totals/{entity_type}/")).toBe(true);
    expect(paths.has("/reports/{entity_type}/")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getCommittees hits the base path and injects the client API key", async () => {
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.getCommittees({ state: "VA", per_page: 20 });
    expect(result).toEqual(page);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(url.pathname).toBe("/v1/committees/");
    expect(url.searchParams.get("state")).toBe("VA");
    expect(url.searchParams.get("per_page")).toBe("20");
    expect(url.searchParams.get("api_key")).toBe("client-key");
  });

  test("path parameters are URL-encoded and substituted", async () => {
    const { fetch, calls } = mockFetch(() => json(page));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getCandidate("H1/AZ01", { cycle: [2020, 2022] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/candidate/H1%2FAZ01/");
    expect(url.searchParams.getAll("cycle")).toEqual(["2020", "2022"]);
  });

  test("nested cycle path parameters are rendered for committee history", async () => {
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch });
    await client.getCommitteeHistoryByCycle("C00000001", 2020);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/committee/C00000001/history/2020/");
  });

  test("array query values are appended once per element", async () => {
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch });
    await client.getScheduleA({ committee_id: ["C1", "C2"], is_individual: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("committee_id")).toEqual(["C1", "C2"]);
    expect(url.searchParams.get("is_individual")).toBe("true");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(page)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getFilings()).resolves.toEqual(page);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getFilings().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCandidates()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getElections()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getLegalSearch({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/filings/")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ headers: { "X-Test": "a\r\nb" } });
    await expect(injected.getFilings()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are unique so every operation is reachable", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("path-parameter tools reject missing or malformed identifiers", () => {
    const tool = MCP_TOOLS.find((entry) => entry.path === "/candidate/{candidate_id}/history/{cycle}/");
    if (!tool) {
      throw new Error("candidate history tool missing");
    }
    expect(tool.inputSchema.safeParse({ candidate_id: "H0AZ01", cycle: 2020 }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ candidate_id: "H0AZ01" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ candidate_id: "H0AZ01", cycle: "2020" }).success).toBe(false);
  });

  test("handler executes the SDK call for a templated endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(page));
    const tools = createMcpTools(new OrchidClient({ fetch, apiKey: "k" }));
    const tool = tools.find((entry) => entry.path === "/committee/{committee_id}/reports/");
    if (!tool) {
      throw new Error("committee reports tool missing");
    }
    const result = await tool.handler({ committee_id: "C00000001", cycle: 2020 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(page);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/committee/C00000001/reports/");
    expect(url.searchParams.get("cycle")).toBe("2020");
    expect(url.searchParams.get("api_key")).toBe("k");
  });

  test("handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_candidates", { party: ["DEM"] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("invalid input is rejected before any request is made", async () => {
    const { fetch, calls } = mockFetch(() => json(page));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_candidates", { per_page: 5000 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(page)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
