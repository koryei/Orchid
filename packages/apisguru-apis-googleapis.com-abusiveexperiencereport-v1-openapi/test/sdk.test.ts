import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodeResourceName,
  type FetchLike,
  type SiteSummaryResponse,
  type ViolatingSitesResponse,
} from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/violatingSites",
      "GET /v1/{name}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listViolatingSites decodes the violating sites envelope", async () => {
    const payload: ViolatingSitesResponse = {
      violatingSites: [
        { reviewedSite: "google.com", abusiveStatus: "FAILING", filterStatus: "ON", underReview: false },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listViolatingSites();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://abusiveexperiencereport.googleapis.com/v1/violatingSites");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getSiteSummary encodes the site name into the path", async () => {
    const payload: SiteSummaryResponse = {
      abusiveStatus: "FAILING",
      filterStatus: "ON",
      enforcementTime: "2024-01-02T03:04:05Z",
      lastChangeTime: "2024-01-02T03:04:05Z",
      reportUrl: "https://example.test/report",
      reviewedSite: "google.com",
      underReview: true,
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.getSiteSummary("sites/http://www.google.com/");
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/sites/http%3A%2F%2Fwww.google.com%2F");
  });

  test("preserves already percent-encoded resource names", () => {
    expect(encodeResourceName("sites/http%3A%2F%2Fwww.google.com%2F")).toBe(
      "sites/http%3A%2F%2Fwww.google.com%2F"
    );
    expect(encodeResourceName("example.com")).toBe("example.com");
    expect(() => encodeResourceName("")).toThrow("Resource name must not be empty");
  });

  test("forwards every shared Google query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ violatingSites: [] }));
    const client = new OrchidClient({ fetch });
    await client.listViolatingSites({
      dollarXgafv: "2",
      accessToken: "token-1",
      alt: "json",
      callback: "cb",
      fields: "violatingSites(reviewedSite)",
      key: "key-1",
      oauthToken: "oauth-1",
      prettyPrint: true,
      quotaUser: "user-1",
      uploadProtocol: "raw",
      uploadType: "media",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("access_token")).toBe("token-1");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("fields")).toBe("violatingSites(reviewedSite)");
    expect(url.searchParams.get("key")).toBe("key-1");
    expect(url.searchParams.get("oauth_token")).toBe("oauth-1");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("user-1");
    expect(url.searchParams.get("upload_protocol")).toBe("raw");
    expect(url.searchParams.get("uploadType")).toBe("media");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ violatingSites: [] }));
    const client = new OrchidClient({ fetch });
    await client.listViolatingSites({ key: "", callback: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("unwraps JSON-P responses when a callback is supplied", async () => {
    const { fetch } = mockFetch(() => new Response("cb({\"violatingSites\":[]})", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.listViolatingSites({ callback: "cb" })).resolves.toEqual({
      violatingSites: [],
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ violatingSites: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listViolatingSites()).resolves.toEqual({ violatingSites: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listViolatingSites().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403, message: "denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listViolatingSites()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listViolatingSites()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listViolatingSites({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/violatingSites")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ violatingSites: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listViolatingSites()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /v1/violatingSites", "GET /v1/{name}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_violating_sites handler executes the SDK call", async () => {
    const payload = { violatingSites: [{ reviewedSite: "google.com" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_violating_sites");
    if (!tool) {
      throw new Error("list_violating_sites tool missing");
    }
    const result = await tool.handler({ prettyPrint: true });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("prettyPrint")).toBe("true");
  });

  test("get_site_summary handler validates input and forwards the name", async () => {
    const { fetch, calls } = mockFetch(() => json({ reviewedSite: "google.com" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_site_summary", { name: 5 });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("get_site_summary", {});
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("get_site_summary", { name: "sites/google.com", key: "k" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/sites/google.com");
    expect(url.searchParams.get("key")).toBe("k");
  });

  test("get_site_summary handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_site_summary", { name: "sites/google.com" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
