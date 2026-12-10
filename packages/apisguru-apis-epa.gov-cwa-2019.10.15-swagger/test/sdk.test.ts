import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
  type FetchLike,
  type LookupResponse,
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
    const url = new URL(String(input));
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

function clientWith(fetchImpl: FetchLike, extra: ClientOptions = {}): OrchidClient {
  return new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, ...extra });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI path and method exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys.length).toBe(36);
    expect(new Set(keys).size).toBe(36);
    expect(keys).toContain("GET /cwa_rest_services.get_facilities");
    expect(keys).toContain("POST /cwa_rest_services.get_facilities");
    expect(keys).toContain("GET /rest_lookups.wbd_name_lu");
    expect(keys).toContain("POST /cwa_rest_services.metadata");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getMetadata hits the ECHO host and sends JSON accept header", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: { Metadata: [] } }));
    const client = clientWith(fetch);
    const result = await client.getMetadata({ output: "JSON" });
    expect(result.Results).toEqual({ Metadata: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://echodata.epa.gov/echo/cwa_rest_services.metadata?output=JSON");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getFacilities forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: { QueryID: "1234" } }));
    const client = createClient({ fetch, baseDelayMs: 1 });
    const result = await client.getFacilities({ p_st: "VA", responseset: 10, p_maj: "Y" });
    expect(result.Results).toEqual({ QueryID: "1234" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/echo/cwa_rest_services.get_facilities");
    expect(url.searchParams.get("p_st")).toBe("VA");
    expect(url.searchParams.get("responseset")).toBe("10");
    expect(url.searchParams.get("p_maj")).toBe("Y");
  });

  test("postQid sends a urlencoded body and no query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: { Facilities: [] } }));
    const client = clientWith(fetch);
    await client.postQid({ qid: "4477", pageno: 2 });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").search).toBe("");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.body).toBe("qid=4477&pageno=2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ Results: { LookupItems: [] } })
    );
    const client = clientWith(fetch, { maxRetries: 2 });
    const result = await client.getBpTribes();
    expect(result.Results?.LookupItems).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = clientWith(fetch, { maxRetries: 1 });
    const error = await client.getNaicsCodes().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = clientWith(fetch, { maxRetries: 3 });
    await expect(client.getGeojson({ qid: "1" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("returns raw text for non-JSON download payloads", async () => {
    const { fetch } = mockFetch(() => new Response("FAC_NAME,FAC_ST\nA,VA\n", { status: 200 }));
    const client = clientWith(fetch);
    const csv = await client.getDownload({ qid: "123" });
    expect(csv).toBe("FAC_NAME,FAC_ST\nA,VA\n");
  });

  test("invoke dispatches GET and POST for a documented path", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: [] }));
    const client = clientWith(fetch);
    await client.invoke("GET", "/rest_lookups.federal_agencies", { search_term: "EPA" });
    await client.invoke("POST", "/rest_lookups.federal_agencies", { search_term: "EPA" });
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("search_term")).toBe("EPA");
    expect(calls[1]?.method).toBe("POST");
    expect(calls[1]?.body).toBe("search_term=EPA");
  });

  test("rejects unsupported protocols and absolute URL paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/cwa_rest_services.metadata")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.buildUrl("https://evil.test/steal")).toThrow("Invalid endpoint path");
    expect(() => safe.buildUrl("/..\\..\\windows")).toThrow("Invalid endpoint path");
    expect(new URL(safe.buildUrl("/../../etc/passwd").toString()).origin).toBe(
      "https://echodata.epa.gov"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = clientWith(fetchImpl, { maxRetries: 0 });
    const pending = client.getMetadata({}, { signal: controller.signal });
    await expect(pending).rejects.toThrow("aborted");
  });

  test("lookup responses are typed for ValueCode/ValueDescription entries", async () => {
    const payload: LookupResponse = {
      Results: { LookupItems: [{ ValueCode: "03", ValueDescription: "Region 3" }] },
    };
    const { fetch } = mockFetch(() => json(payload));
    const client = clientWith(fetch);
    const result = await client.getFederalAgencies({ search_code: "03" });
    expect(result.Results?.LookupItems?.[0]?.ValueDescription).toBe("Region 3");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(36);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(36);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_parameter: true }).success).toBe(false);
    }
  });

  test("get_metadata handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ Results: { ObjectName: "CWA_FACILITIES" } }));
    const tools = createMcpTools(clientWith(fetch));
    const tool = tools.find((entry) => entry.name === "get_metadata");
    if (!tool) {
      throw new Error("get_metadata tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"Results":{"ObjectName":"CWA_FACILITIES"}}');
  });

  test("get_qid validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad qid" }, 400));
    const server = createMcpServer(clientWith(fetch));
    const invalid = await server.callTool("get_qid", { qid: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_qid", { qid: "9999" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("wbd name lookup requires wbd_name and executes when provided", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: { LookupItems: [] } }));
    const server = createMcpServer(clientWith(fetch));
    const invalid = await server.callTool("get_wbd_name_lu", { wbd_level: "8" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_wbd_name_lu", { wbd_name: "Potomac", wbd_level: "8" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/echo/rest_lookups.wbd_name_lu");
    expect(url.searchParams.get("wbd_name")).toBe("Potomac");
  });

  test("unknown tools return an error result and listing covers all tools", async () => {
    const server = createMcpServer(clientWith(mockFetch(() => json({})).fetch));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(36);
  });
});
