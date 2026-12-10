import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Site,
  type Tag,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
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
      body: typeof init?.body === "string" ? init.body : "",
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

const sampleSite: Site = { siteid: 12, name: "example.test", access_url: "https://example.test" };
const sampleTag: Tag = { id: 3, name: "production", type: "success" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(59);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    expect(keys).toContain("GET /sites/{id}/validatedebug");
    expect(keys).toContain("POST /packages");
    expect(keys).toContain("GET /reports/tags/{id}");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getSites forwards filters and pagination to /sites", async () => {
    const { fetch, calls } = mockFetch(() => json([sampleSite]));
    const client = new OrchidClient({ fetch });
    const result = await client.getSites({ name: "exam%", limit: 10, limitstart: 5, up: 1, order: "name+" });
    expect(result).toEqual([sampleSite]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://watchful.li");
    expect(url.pathname).toBe("/api/v1/sites");
    expect(url.searchParams.get("name")).toBe("exam%");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("limitstart")).toBe("5");
    expect(url.searchParams.get("up")).toBe("1");
    expect(url.searchParams.get("order")).toBe("name+");
  });

  test("sends the bearer token and Accept header", async () => {
    const { fetch, calls } = mockFetch(() => json([sampleSite]));
    const client = createClient({ fetch, accessToken: "api-key-123" });
    await client.getSites();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer api-key-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createSite posts the JSON site object", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleSite, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createSite({ access_url: "https://example.test", name: "example" });
    expect(result).toEqual(sampleSite);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ access_url: "https://example.test", name: "example" });
  });

  test("getSiteById, updateSite and deleteSiteById hit the templated path", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return json("deleted");
      }
      return json({ ...sampleSite, siteid: Number(url.pathname.split("/").pop()) });
    });
    const client = new OrchidClient({ fetch });
    expect((await client.getSiteById(7, { fields: "name,id" })).siteid).toBe(7);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/sites/7");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("fields")).toBe("name,id");

    expect((await client.updateSite(7, { access_url: "https://example.test" })).siteid).toBe(7);
    expect(calls[1]?.method).toBe("PUT");

    expect(await client.deleteSiteById(7)).toBe("deleted");
    expect(calls[2]?.method).toBe("DELETE");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe("/api/v1/sites/7");
  });

  test("installExtension sends the url query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.installExtension(4, "https://example.test/ext.zip");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/api/v1/sites/4/extensions");
    expect(url.searchParams.get("url")).toBe("https://example.test/ext.zip");
  });

  test("createLog posts the custom log body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id_log: 1, idx_site: 9, log_date: "2024-01-01", log_entry: "x", log_level: 1, userid: 1 }));
    const client = new OrchidClient({ fetch });
    const result = await client.createLog(9, { log_entry: "hello", log_level: 2 });
    expect(result.id_log).toBe(1);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ log_entry: "hello", log_level: 2 });
  });

  test("getExportLogs requests the csv export as text", async () => {
    const { fetch, calls } = mockFetch(() => new Response("id,entry\n1,hello", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const csv = await client.getExportLogs({ format: "csv", site: 2 });
    expect(csv).toBe("id,entry\n1,hello");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/logs/export");
    expect(url.searchParams.get("format")).toBe("csv");
    expect(url.searchParams.get("site")).toBe("2");
  });

  test("getSiteReport asks for a PDF payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response("%PDF-1.4", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const report = await client.getSiteReport(5, { reports: "Ga,Logs", compare: 1 });
    expect(report).toBe("%PDF-1.4");
    expect(calls[0]?.headers.get("Accept")).toBe("application/pdf");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("compare")).toBe("1");
  });

  test("surfaces ApiError with the parsed error body", async () => {
    const { fetch } = mockFetch(() => json({ error: "Invalid API Key" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.getSites().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.body).toEqual({ error: "Invalid API Key" });
    }
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "too_many_requests" }, 429, { "Retry-After": "0" }) : json([sampleSite])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    expect(await client.getSites()).toEqual([sampleSite]);
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "Invalid data" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getTags()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTags()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and non-http protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/sites")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.buildUrl("/sites/{id}", { id: "../admin" })).toThrow("Unsafe path parameter");
    expect(() => safe.buildUrl("/sites/{id}")).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.getTags()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts a request through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTags({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("getSites tool executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([sampleSite]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "getSites");
    if (!tool) {
      throw new Error("getSites tool missing");
    }
    const result = await tool.handler({ limit: 3 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual([sampleSite]);
  });

  test("updateTag validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleTag));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("updateTag", { id: 3 });
    expect(invalid.isError).toBe(true);

    const ok = await server.callTool("updateTag", { id: 3, body: sampleTag });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleTag);
  });

  test("HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("getSsoUsers", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text).toContain("HTTP 401");
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("postTags tool rejects a malformed tag body", async () => {
    const { fetch } = mockFetch(() => json(sampleSite));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("postTags", { id: 2, body: { name: "x" } });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("postTags", { id: 2, body: sampleTag });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "null")).toEqual(sampleSite);
  });
});
