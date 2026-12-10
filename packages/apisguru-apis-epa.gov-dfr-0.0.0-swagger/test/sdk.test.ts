import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DFR_SERVICES,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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
  test("covers all 47 paths with GET and POST", () => {
    expect(DFR_SERVICES).toHaveLength(47);
    expect(SDK_ENDPOINTS).toHaveLength(94);
    expect(SDK_ENDPOINTS.filter((e) => e.method === "GET")).toHaveLength(47);
    expect(SDK_ENDPOINTS.filter((e) => e.method === "POST")).toHaveLength(47);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.path.startsWith("/dfr_rest_services."))).toBe(true);
    const unique = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(unique.size).toBe(94);
  });

  test("exposes the documented DFR operations", () => {
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.has("GET /dfr_rest_services.get_dfr")).toBe(true);
    expect(keys.has("POST /dfr_rest_services.get_dfr")).toBe(true);
    expect(keys.has("GET /dfr_rest_services.get_csv")).toBe(true);
    expect(keys.has("POST /dfr_rest_services.rcra_3_yr_download")).toBe(true);
    expect(keys.has("GET /dfr_rest_services.get_d80d90s_details")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getDfr sends p_id as a query parameter and decodes JSON", async () => {
    const payload = { Results: { Message: "Success", Permits: [] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getDfr({ p_id: "110020837601" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://echodata.epa.gov");
    expect(url.pathname).toBe("/echo/dfr_rest_services.get_dfr");
    expect(url.searchParams.get("p_id")).toBe("110020837601");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toContain("application/json");
  });

  test("postDfr submits form-encoded parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: { Message: "Success" } }));
    const client = createClient({ fetch });
    await client.postDfr({ p_id: "110020837601", output: "JSON" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("p_id")).toBe("110020837601");
    expect(body.get("output")).toBe("JSON");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.search).toBe("");
  });

  test("postD80d90sDetails sends its parameters in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: { Message: "Success" } }));
    const client = new OrchidClient({ fetch });
    await client.postD80d90sDetails({ p_id: "110020837601", p_qmtype: "QUARTER", p_qmvalue: "3" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("p_qmtype")).toBe("QUARTER");
    expect(url.searchParams.get("p_qmvalue")).toBe("3");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("download operation returns raw CSV text", async () => {
    const csv = "SourceID,Quarter\nALR040033,1\n";
    const { fetch, calls } = mockFetch(
      () => new Response(csv, { status: 200, headers: { "Content-Type": "text/csv" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.getCsv();
    expect(result).toBe(csv);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/echo/dfr_rest_services.get_csv");
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Results: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getMap({ p_id: "1" })).resolves.toEqual({ Results: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getNaics({ p_id: "1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getTribes({ p_id: "1" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getDfr({ p_id: "1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getDfr({ p_id: "1" }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test/echo" });
    expect(client.buildUrl("/dfr_rest_services.get_dfr").origin).toBe("https://example.test");
  });

  test("strips empty query values", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/dfr_rest_services.get_dfr", { p_id: "1", p_system: "", callback: undefined });
    expect(url.searchParams.has("p_system")).toBe(false);
    expect(url.searchParams.has("callback")).toBe(false);
    expect(url.searchParams.get("p_id")).toBe("1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(94);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(94);
    expect(keys.has("GET /dfr_rest_services.get_dfr")).toBe(true);
    expect(keys.has("POST /dfr_rest_services.rcra_3_yr_download")).toBe(true);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are unique and mirror the operation ids", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(MCP_TOOLS.every((tool) => tool.name === tool.operationId)).toBe(true);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(MCP_TOOLS.every((tool) => ids.has(tool.operationId))).toBe(true);
  });

  test("getDfr handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: { Message: "Success" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "getDfr");
    if (!tool) {
      throw new Error("getDfr tool missing");
    }
    const result = await tool.handler({ p_id: "110020837601" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"Results":{"Message":"Success"}}');
    expect(calls).toHaveLength(1);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("getDfr", { p_id: "" });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("getDfr", {});
    expect(missing.isError).toBe(true);
    const failure = await server.callTool("getDfr", { p_id: "1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("download tools accept an empty input object", async () => {
    const { fetch } = mockFetch(
      () => new Response("a,b\n1,2\n", { status: 200, headers: { "Content-Type": "text/csv" } })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("postRcra3YrDownload", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("a,b\n1,2\n");
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(94);
    expect(server.name).toBe("apisguru-apis-epa.gov-dfr-0.0.0-swagger");
  });
});
