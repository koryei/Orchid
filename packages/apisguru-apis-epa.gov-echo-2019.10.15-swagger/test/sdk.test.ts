import { describe, expect, test } from "bun:test";
import {
  ApiError,
  EchoClient,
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

const summaryResponse = {
  Results: { Message: "Success", QueryID: "245", QueryRows: "5", CAARows: "50", PageNo: "1" },
};

const facilityInfoResponse = {
  Results: {
    Message: "Success",
    QueryID: "245",
    QueryRows: "2",
    Facilities: [{ FacName: "W M A T A CENTRAL MAINT FAC", FacState: "VA" }],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /echo_rest_services.get_download",
      "POST /echo_rest_services.get_download",
      "GET /echo_rest_services.get_facilities",
      "POST /echo_rest_services.get_facilities",
      "GET /echo_rest_services.get_facility_info",
      "POST /echo_rest_services.get_facility_info",
      "GET /echo_rest_services.get_geojson",
      "POST /echo_rest_services.get_geojson",
      "GET /echo_rest_services.get_info_clusters",
      "POST /echo_rest_services.get_info_clusters",
      "GET /echo_rest_services.get_map",
      "POST /echo_rest_services.get_map",
      "GET /echo_rest_services.get_qid",
      "POST /echo_rest_services.get_qid",
      "GET /echo_rest_services.metadata",
      "POST /echo_rest_services.metadata",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(16);
  });
});

describe("EchoClient", () => {
  test("getFacilities sends query parameters as a query string", async () => {
    const { fetch, calls } = mockFetch(() => json(summaryResponse));
    const client = new EchoClient({ fetch });
    const payload = (await client.getFacilities({ p_st: "VA", responseset: 100 })) as typeof summaryResponse;
    expect(payload.Results.QueryID).toBe("245");
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://echodata.epa.gov");
    expect(url.pathname).toBe("/echo/echo_rest_services.get_facilities");
    expect(url.searchParams.get("p_st")).toBe("VA");
    expect(url.searchParams.get("responseset")).toBe("100");
    expect(calls[0]?.body).toBeNull();
  });

  test("postFacilities sends a form-encoded body", async () => {
    const { fetch, calls } = mockFetch(() => json(summaryResponse));
    const client = createClient({ fetch });
    await client.postFacilities({ p_st: "VA", output: "JSON" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.body).toBe("p_st=VA&output=JSON");
    expect(new URL(calls[0]?.url ?? "").search).toBe("");
  });

  test("getFacilityInfo and postFacilityInfo decode facility payloads", async () => {
    const { fetch, calls } = mockFetch(() => json(facilityInfoResponse));
    const client = new EchoClient({ fetch });
    const info = (await client.getFacilityInfo({ p_st: "VA" })) as typeof facilityInfoResponse;
    expect(info.Results.Facilities[0]?.FacName).toBe("W M A T A CENTRAL MAINT FAC");
    const posted = (await client.postFacilityInfo({ p_st: "VA" })) as typeof facilityInfoResponse;
    expect(posted.Results.QueryRows).toBe("2");
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST"]);
  });

  test("download, geojson, clusters, map, qid and metadata hit their paths", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Results: { MapOutput: { QueryID: "245" } } })
    );
    const client = new EchoClient({ fetch });
    await client.getDownload({ qid: "245" });
    await client.postDownload({ qid: "245" });
    await client.getGeoJson({ qid: "245" });
    await client.postGeoJson({ qid: "245" });
    await client.getInfoClusters({ p_qid: "245" });
    await client.postInfoClusters({ p_qid: "245" });
    await client.getMap({ qid: "245", p_id: "map" });
    await client.postMap({ qid: "245", p_id: "map" });
    await client.getQid({ qid: "245", pageno: 2 });
    await client.postQid({ qid: "245", pageno: 2 });
    await client.getMetadata({ output: "JSON" });
    await client.postMetadata({});
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /echo/echo_rest_services.get_download",
      "POST /echo/echo_rest_services.get_download",
      "GET /echo/echo_rest_services.get_geojson",
      "POST /echo/echo_rest_services.get_geojson",
      "GET /echo/echo_rest_services.get_info_clusters",
      "POST /echo/echo_rest_services.get_info_clusters",
      "GET /echo/echo_rest_services.get_map",
      "POST /echo/echo_rest_services.get_map",
      "GET /echo/echo_rest_services.get_qid",
      "POST /echo/echo_rest_services.get_qid",
      "GET /echo/echo_rest_services.metadata",
      "POST /echo/echo_rest_services.metadata",
    ]);
  });

  test("returns plain text payloads unchanged", async () => {
    const csv = "RegistryID,FacName\n110020837601,W M A T A\n";
    const { fetch } = mockFetch(
      () => new Response(csv, { status: 200, headers: { "Content-Type": "text/csv" } })
    );
    const client = new EchoClient({ fetch });
    await expect(client.getDownload({ qid: "245" })).resolves.toBe(csv);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json(summaryResponse)
    );
    const client = new EchoClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const payload = (await client.getFacilities({})) as typeof summaryResponse;
    expect(payload.Results.Message).toBe("Success");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new EchoClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMetadata({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new EchoClient({ fetch, maxRetries: 3 });
    await expect(client.getQid({ qid: "x" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects unsupported protocols and normalizes the base path", () => {
    expect(() => new EchoClient({ baseUrl: "ftp://example.test" }).buildUrl("/echo")).toThrow(
      "Unsupported protocol"
    );
    const client = new EchoClient({ baseUrl: "https://example.test/echo/" });
    expect(client.buildUrl("/echo_rest_services.metadata").toString()).toBe(
      "https://example.test/echo/echo_rest_services.metadata"
    );
    expect(client.buildUrl("/echo_rest_services.get_qid", { qid: "245", empty: "" }).toString()).toBe(
      "https://example.test/echo/echo_rest_services.get_qid?qid=245"
    );
  });

  test("rejects CRLF header injection and forged parameter names", async () => {
    const client = new EchoClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getMetadata({})).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(() => client.buildUrl("/echo_rest_services.metadata", { "bad key": "x" })).toThrow(
      "Invalid parameter name"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new EchoClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMetadata({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_facilities handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(summaryResponse));
    const tools = createMcpTools(new EchoClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_facilities");
    if (!tool) {
      throw new Error("get_facilities tool missing");
    }
    const result = await tool.handler({ p_st: "VA", responseset: 50 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").Results.QueryID).toBe("245");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("responseset")).toBe("50");
  });

  test("get_qid validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "auth required" }, 401));
    const server = createMcpServer(new EchoClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_qid", { pageno: "two" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("get_qid", { qid: "245" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("post_facility_info and post_metadata handlers run end to end", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(".metadata") ? json({ Results: [] }) : json(facilityInfoResponse)
    );
    const server = createMcpServer(new EchoClient({ fetch }));
    const info = await server.callTool("post_facility_info", { p_st: "VA", responseset: 10 });
    expect(info.isError).toBeUndefined();
    const meta = await server.callTool("post_metadata", {});
    expect(meta.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    const invalid = await server.callTool("get_info_clusters", {});
    expect(invalid.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new EchoClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-epa.gov-echo-2019.10.15-swagger");
    expect(server.version).toBe("2019.10.15");
  });
});
