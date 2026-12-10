import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DaymetClient,
  SDK_ENDPOINTS,
  createClient,
  type DaymetQueryParams,
} from "../src/client.js";
import {
  DaymetQueryInput,
  MCP_TOOLS,
  createDownloadDataTool,
  createPreviewDataTool,
  createSaveDataTool,
  createVisualizeDataTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const CSV_SAMPLE = [
  "year,yday,tmax (C),tmin (C),prcp (mm)",
  "2020,1,4.2,-3.1,0.0",
  "2020,2,5.6,-1.4,2.3",
].join("\n");

const QUERY: DaymetQueryParams = {
  lat: 35.976802,
  lon: -84.263607,
  vars: ["tmax", "tmin", "prcp"],
  years: ["2020"],
  start: "2020-01-01",
  end: "2020-01-02",
  format: "csv",
};

function textResponse(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/csv", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? textResponse("unexpected call", 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every Daymet path", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(keys).toEqual([
      "GET /api/data",
      "GET /preview",
      "GET /send/saveData",
      "GET /visualize",
    ]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof endpoint.operationId).toBe("string");
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors the SDK endpoint manifest with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("download_daymet_data")?.path).toBe("/api/data");
    expect(findTool("preview_daymet_data")?.path).toBe("/preview");
    expect(findTool("save_daymet_data")?.path).toBe("/send/saveData");
    expect(findTool("visualize_daymet_data")?.path).toBe("/visualize");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("DaymetClient", () => {
  test("downloadData builds the documented query string", async () => {
    const mock = makeFetch([textResponse(CSV_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const body = await client.downloadData(QUERY);

    expect(body).toContain("tmax (C)");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://daymet.ornl.gov");
    expect(url.pathname).toBe("/single-pixel/api/data");
    expect(url.searchParams.get("lat")).toBe("35.976802");
    expect(url.searchParams.get("lon")).toBe("-84.263607");
    expect(url.searchParams.get("vars")).toBe("tmax,tmin,prcp");
    expect(url.searchParams.get("years")).toBe("2020");
    expect(url.searchParams.get("start")).toBe("2020-01-01");
    expect(url.searchParams.get("end")).toBe("2020-01-02");
    expect(url.searchParams.get("format")).toBe("csv");
  });

  test("omits optional array parameters when they are absent", async () => {
    const mock = makeFetch([textResponse("{\"data\":[]}")]);
    const client = new DaymetClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const body = await client.downloadData({ lat: 1, lon: 2, format: "json" });

    expect(body).toBe("{\"data\":[]}");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/data");
    expect(url.searchParams.has("vars")).toBe(false);
    expect(url.searchParams.has("years")).toBe(false);
    expect(url.searchParams.has("start")).toBe(false);
    expect(url.searchParams.has("end")).toBe(false);
    expect(url.searchParams.get("format")).toBe("json");
  });

  test("previewData, saveData and visualizeData hit their own paths", async () => {
    const mock = makeFetch([
      textResponse("<table></table>"),
      textResponse(CSV_SAMPLE),
      textResponse("<html></html>"),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const preview = await client.previewData(QUERY);
    const saved = await client.saveData(QUERY);
    const plots = await client.visualizeData(QUERY);

    expect(preview).toBe("<table></table>");
    expect(saved).toBe(CSV_SAMPLE);
    expect(plots).toBe("<html></html>");
    expect(mock.calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/single-pixel/preview",
      "/single-pixel/send/saveData",
      "/single-pixel/visualize",
    ]);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      textResponse("rate limited", 429, { "Retry-After": "0" }),
      textResponse(CSV_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const body = await client.downloadData(QUERY);

    expect(body).toBe(CSV_SAMPLE);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      textResponse("unavailable", 503),
      textResponse("unavailable", 503),
      textResponse(CSV_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const body = await client.downloadData(QUERY);

    expect(body).toBe(CSV_SAMPLE);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([textResponse("not found", 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.downloadData(QUERY)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects non-finite coordinates before issuing a request", async () => {
    const mock = makeFetch([textResponse(CSV_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.downloadData({ lat: Number.NaN, lon: 0, format: "csv" })).rejects.toThrow(
      "lat and lon must be finite numbers"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects header values containing CRLF", async () => {
    const mock = makeFetch([textResponse(CSV_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.downloadData(QUERY)).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([textResponse(CSV_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.downloadData(QUERY)).rejects.toThrow("Unsupported protocol: file:");
  });
});

describe("MCP tool handlers", () => {
  test("download_daymet_data validates input and calls the SDK client", async () => {
    const mock = makeFetch([textResponse(CSV_SAMPLE)]);
    const tool = createDownloadDataTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ lat: 35.97, lon: -84.26, format: "csv" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result).toContain("2020,1,4.2");
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/single-pixel/api/data");
    expect(url.searchParams.get("lat")).toBe("35.97");
  });

  test("preview, save and visualize handlers reach their endpoints", async () => {
    const mock = makeFetch([textResponse("p"), textResponse("s"), textResponse("v")]);
    const options = { fetch: mock.fetch };
    const preview = await createPreviewDataTool(options).handler({ lat: 0, lon: 0, format: "json" });
    const save = await createSaveDataTool(options).handler({ lat: 0, lon: 0, format: "json" });
    const visualize = await createVisualizeDataTool(options).handler({ lat: 0, lon: 0, format: "json" });

    expect([preview, save, visualize]).toEqual(["p", "s", "v"]);
    expect(mock.calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/single-pixel/preview",
      "/single-pixel/send/saveData",
      "/single-pixel/visualize",
    ]);
  });

  test("schema rejects out-of-range latitude and unknown properties", () => {
    expect(DaymetQueryInput.safeParse({ lat: 200, lon: 0, format: "csv" }).success).toBe(false);
    expect(DaymetQueryInput.safeParse({ lat: 0, lon: 0, format: "xml" }).success).toBe(false);
    expect(DaymetQueryInput.safeParse({ lat: 0, lon: 0, format: "csv", unexpected: true }).success).toBe(false);
    expect(DaymetQueryInput.safeParse({ lat: 0, lon: 0, format: "csv" }).success).toBe(true);
  });
});
