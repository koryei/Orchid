import { describe, expect, test } from "bun:test";
import {
  AIR_PATHS,
  AirClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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

/** Pathname of a recorded call relative to the ECHO service root. */
function servicePath(recorded: Recorded | undefined): string {
  return new URL(recorded?.url ?? "https://echodata.epa.gov/echo").pathname.replace(/^\/echo/, "");
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /air_rest_services.get_download",
      "POST /air_rest_services.get_download",
      "GET /air_rest_services.get_facilities",
      "POST /air_rest_services.get_facilities",
      "GET /air_rest_services.get_facility_info",
      "POST /air_rest_services.get_facility_info",
      "GET /air_rest_services.get_geojson",
      "POST /air_rest_services.get_geojson",
      "GET /air_rest_services.get_info_clusters",
      "POST /air_rest_services.get_info_clusters",
      "GET /air_rest_services.get_map",
      "POST /air_rest_services.get_map",
      "GET /air_rest_services.get_qid",
      "POST /air_rest_services.get_qid",
      "GET /air_rest_services.metadata",
      "POST /air_rest_services.metadata",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("AirClient", () => {
  test("getFacilities forwards query parameters and decodes JSON", async () => {
    const payload = { Results: { QueryID: "245", QueryRows: "5" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new AirClient({ fetch });
    const result = await client.getFacilities({ p_st: "VA", responseset: 50, output: "JSON" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://echodata.epa.gov");
    expect(servicePath(calls[0])).toBe(AIR_PATHS.facilities);
    expect(url.searchParams.get("p_st")).toBe("VA");
    expect(url.searchParams.get("responseset")).toBe("50");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("postFacilities sends url-encoded form bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: {} }));
    const client = createClient({ fetch });
    await client.postFacilities({ p_st: "VA", p_co: "Fairfax", responseset: 10 });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("p_st")).toBe("VA");
    expect(form.get("p_co")).toBe("Fairfax");
    expect(form.get("responseset")).toBe("10");
  });

  test("getDownload returns raw CSV text for a query id", async () => {
    const { fetch, calls } = mockFetch(() => new Response("ID,NAME\n1,PLANT", { status: 200 }));
    const client = new AirClient({ fetch });
    const csv = await client.getDownload({ qid: "245", output: "CSV" });
    expect(csv).toBe("ID,NAME\n1,PLANT");
    expect(servicePath(calls[0])).toBe(AIR_PATHS.download);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("qid")).toBe("245");
  });

  test("getMap requires qid and p_id and hits the map service", async () => {
    const { fetch, calls } = mockFetch(() => json({ MapOutput: { QueryID: "245" } }));
    const client = new AirClient({ fetch });
    const result = await client.getMap({ qid: "245", p_id: "1", tablelist: "Y" });
    expect(result).toEqual({ MapOutput: { QueryID: "245" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(servicePath(calls[0])).toBe(AIR_PATHS.map);
    expect(url.searchParams.get("qid")).toBe("245");
    expect(url.searchParams.get("p_id")).toBe("1");
    expect(url.searchParams.get("tablelist")).toBe("Y");
  });

  test("getMetadata and getQid target their own services", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: { Message: "Success" } }));
    const client = new AirClient({ fetch });
    await client.getMetadata({ output: "JSON" });
    await client.getQid({ qid: "245", pageno: 2, descending: "Y" });
    expect(servicePath(calls[0])).toBe(AIR_PATHS.metadata);
    const qidUrl = new URL(calls[1]?.url ?? "");
    expect(servicePath(calls[1])).toBe(AIR_PATHS.qid);
    expect(qidUrl.searchParams.get("pageno")).toBe("2");
    expect(qidUrl.searchParams.get("descending")).toBe("Y");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Results: {} })
    );
    const client = new AirClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getFacilities()).resolves.toEqual({ Results: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => new Response("upstream down", { status: 503 }));
    const client = new AirClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getFacilities().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("upstream down");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad qid", { status: 400 }));
    const client = new AirClient({ fetch, maxRetries: 3 });
    await expect(client.getQid({ qid: "0" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AirClient({ fetch, maxRetries: 0 });
    await expect(client.getMetadata()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AirClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getFacilities({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("buildUrl rejects unsupported protocols", () => {
    const client = new AirClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(AIR_PATHS.metadata)).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new AirClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.getMetadata()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(16);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_metadata handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: { Message: "Success" } }));
    const tools = createMcpTools(new AirClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_metadata");
    if (!tool) {
      throw new Error("get_metadata tool missing");
    }
    const result = await tool.handler({ output: "JSON" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"Results\":{\"Message\":\"Success\"}}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("output")).toBe("JSON");
  });

  test("get_qid validates required input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => new Response("bad qid", { status: 400 }));
    const server = createMcpServer(new AirClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_qid", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_qid", { qid: "245" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("post_map sends the required form fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ MapOutput: {} }));
    const server = createMcpServer(new AirClient({ fetch }));
    const result = await server.callTool("post_map", { qid: "245", p_id: "1" });
    expect(result.isError).toBeUndefined();
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(form.get("qid")).toBe("245");
    expect(form.get("p_id")).toBe("1");
  });

  test("unknown tools return an error result and listTools stays in sync", async () => {
    const server = createMcpServer(new AirClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
    expect(server.name).toBe("apisguru-apis-epa.gov-air-2019.10.15-swagger");
  });
});
