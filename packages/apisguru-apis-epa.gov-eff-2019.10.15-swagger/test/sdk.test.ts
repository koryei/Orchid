import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /eff_rest_services.download_effluent_chart",
      "POST /eff_rest_services.download_effluent_chart",
      "GET /eff_rest_services.get_effluent_chart",
      "POST /eff_rest_services.get_effluent_chart",
      "GET /eff_rest_services.get_summary_chart",
      "POST /eff_rest_services.get_summary_chart",
      "GET /rest_lookups.cwa_parameters",
      "POST /rest_lookups.cwa_parameters",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getSummaryChart forwards query parameters and decodes Results", async () => {
    const payload = { Results: { Message: "Success", SourceId: "ALR040033", PermFeatures: [] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getSummaryChart({
      pId: "ALR040033",
      startDate: "01/01/2016",
      endDate: "01/01/2019",
      output: "JSON",
    });
    expect(result.Results.SourceId).toBe("ALR040033");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://echodata.epa.gov");
    expect(url.pathname).toBe("/echo/eff_rest_services.get_summary_chart");
    expect(url.searchParams.get("p_id")).toBe("ALR040033");
    expect(url.searchParams.get("start_date")).toBe("01/01/2016");
    expect(url.searchParams.get("end_date")).toBe("01/01/2019");
    expect(url.searchParams.get("output")).toBe("JSON");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("postEffluentChart sends a form-encoded body instead of a query string", async () => {
    const payload = { Results: { Message: "Success", PermFeatures: [] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    await client.postEffluentChart({ pId: "ALR040033", outfall: "001", parameterCode: "00400" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.search).toBe("");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("p_id")).toBe("ALR040033");
    expect(body.get("outfall")).toBe("001");
    expect(body.get("parameter_code")).toBe("00400");
  });

  test("getEffluentChartDownload returns raw CSV text", async () => {
    const csv = "Outfall,Parameter,DMR Value\n001,00400,7.2\n";
    const { fetch, calls } = mockFetch(
      () => new Response(csv, { status: 200, headers: { "Content-Type": "text/csv" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.getEffluentChartDownload({ pId: "ALR040033" });
    expect(result).toBe(csv);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("p_id")).toBe("ALR040033");
  });

  test("getCwaParameters forwards search_term and search_code, honouring baseUrl", async () => {
    const payload = { Results: { Message: "Success", LuValues: [{ ValueCode: "00400", ValueDescription: "pH" }] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/echo/" });
    const result = await client.getCwaParameters({ searchTerm: "pH", searchCode: "004" });
    expect(result.Results.LuValues?.[0]?.ValueDescription).toBe("pH");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/echo/rest_lookups.cwa_parameters");
    expect(url.searchParams.get("search_term")).toBe("pH");
    expect(url.searchParams.get("search_code")).toBe("004");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: { Message: "Success" } }));
    const client = new OrchidClient({ fetch });
    await client.getEffluentChart({ pId: "ALR040033", outfall: "", parameterCode: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual(["p_id"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Results: { Message: "ok" } })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getSummaryChart({ pId: "ALR040033" });
    expect(result.Results.Message).toBe("ok");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSummaryChart({ pId: "ALR040033" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getCwaParameters()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSummaryChart({ pId: "ALR040033" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSummaryChart({ pId: "ALR040033" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({ Results: {} }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getSummaryChart({ pId: "ALR040033" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /eff_rest_services.download_effluent_chart",
      "POST /eff_rest_services.download_effluent_chart",
      "GET /eff_rest_services.get_effluent_chart",
      "POST /eff_rest_services.get_effluent_chart",
      "GET /eff_rest_services.get_summary_chart",
      "POST /eff_rest_services.get_summary_chart",
      "GET /rest_lookups.cwa_parameters",
      "POST /rest_lookups.cwa_parameters",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_summary_chart handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ Results: { Message: "Success" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_summary_chart");
    if (!tool) {
      throw new Error("get_summary_chart tool missing");
    }
    const result = await tool.handler({ pId: "ALR040033" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"Results\":{\"Message\":\"Success\"}}");
  });

  test("post_cwa_parameters handler validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Results: { Message: "Success" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("post_cwa_parameters", { searchTerm: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("post_cwa_parameters", { searchTerm: "ammonia" });
    expect(ok.isError).toBeUndefined();
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("search_term")).toBe("ammonia");
    expect(calls[0]?.method).toBe("POST");
  });

  test("get_effluent_chart handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_effluent_chart", { pId: "ALR040033" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("rejects a missing required permit id and unknown tools", async () => {
    const { fetch } = mockFetch(() => json({ Results: {} }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missingId = await server.callTool("get_summary_chart", {});
    expect(missingId.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
