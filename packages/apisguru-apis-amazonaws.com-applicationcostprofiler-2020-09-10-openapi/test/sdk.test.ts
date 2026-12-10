import { describe, expect, test } from "bun:test";
import {
  ApplicationCostProfilerApiError,
  ApplicationCostProfilerClient,
  SDK_ENDPOINTS,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://application-cost-profiler.us-east-1.amazonaws.com";
const REPORT_ID = "report-1";

const DEFINITION: JsonObject = {
  reportId: REPORT_ID,
  reportDescription: "monthly cost report",
  reportFrequency: "MONTHLY",
  format: "CSV",
  destinationS3Location: { bucket: "my-cost-bucket", prefix: "reports/" },
  createdAt: "2024-01-01T00:00:00Z",
  lastUpdated: "2024-01-02T00:00:00Z",
};

describe("ApplicationCostProfilerClient", () => {
  test("putReportDefinition POSTs JSON to /reportDefinition", async () => {
    const { fetch, calls } = mockFetch(() => json({ reportId: REPORT_ID }));
    const client = new ApplicationCostProfilerClient({
      fetch,
      headers: { Authorization: "AWS4-HMAC-SHA256 test" },
    });

    const res = await client.putReportDefinition({
      reportId: REPORT_ID,
      reportDescription: "monthly cost report",
      reportFrequency: "MONTHLY",
      format: "CSV",
      destinationS3Location: { bucket: "my-cost-bucket", prefix: "reports/" },
    });

    expect(res.reportId).toBe(REPORT_ID);
    expect(calls).toHaveLength(1);
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/reportDefinition`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 test");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.reportId).toBe(REPORT_ID);
    expect(sent.format).toBe("CSV");
    expect(sent.destinationS3Location).toEqual({ bucket: "my-cost-bucket", prefix: "reports/" });
  });

  test("getReportDefinition interpolates and URL-encodes the report id", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION));
    const client = new ApplicationCostProfilerClient({ fetch });

    const res = await client.getReportDefinition("report 1");

    expect(res.reportId).toBe(REPORT_ID);
    expect(res.reportFrequency).toBe("MONTHLY");
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/reportDefinition/report%201`);
  });

  test("updateReportDefinition PUTs the body to the report path", async () => {
    const { fetch, calls } = mockFetch(() => json({ reportId: REPORT_ID }));
    const client = new ApplicationCostProfilerClient({ fetch });

    await client.updateReportDefinition(REPORT_ID, {
      reportDescription: "daily cost report",
      reportFrequency: "DAILY",
      format: "PARQUET",
      destinationS3Location: { bucket: "my-cost-bucket", prefix: "daily/" },
    });

    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/reportDefinition/${REPORT_ID}`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.reportFrequency).toBe("DAILY");
    expect(sent.format).toBe("PARQUET");
  });

  test("deleteReportDefinition issues a DELETE", async () => {
    const { fetch, calls } = mockFetch(() => json({ reportId: REPORT_ID }));
    const client = new ApplicationCostProfilerClient({ fetch });

    const res = await client.deleteReportDefinition(REPORT_ID);

    expect(res.reportId).toBe(REPORT_ID);
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(`${BASE}/reportDefinition/${REPORT_ID}`);
  });

  test("importApplicationUsage POSTs the source S3 location", async () => {
    const { fetch, calls } = mockFetch(() => json({ importId: "import-1" }));
    const client = new ApplicationCostProfilerClient({ fetch });

    const res = await client.importApplicationUsage({
      sourceS3Location: { bucket: "usage-bucket", key: "usage/2024.csv" },
    });

    expect(res.importId).toBe("import-1");
    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/importApplicationUsage`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.sourceS3Location).toEqual({ bucket: "usage-bucket", key: "usage/2024.csv" });
  });

  test("listReportDefinitions forwards pagination as query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ reportDefinitions: [DEFINITION], nextToken: "t2" })
    );
    const client = new ApplicationCostProfilerClient({ fetch });

    const res = await client.listReportDefinitions({ nextToken: "t1", maxResults: 10 });

    expect(res.nextToken).toBe("t2");
    const url = new URL((calls[0] as RecordedCall).url);
    expect(url.pathname).toBe("/reportDefinition");
    expect(url.searchParams.get("nextToken")).toBe("t1");
    expect(url.searchParams.get("maxResults")).toBe("10");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json(DEFINITION);
    });
    const client = new ApplicationCostProfilerClient({ fetch, maxRetries: 2 });

    const res = await client.getReportDefinition(REPORT_ID);

    expect(res.reportId).toBe(REPORT_ID);
    expect(calls).toHaveLength(2);
  });

  test("throws ApplicationCostProfilerApiError with the parsed body on a 482", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "bad report id", __type: "ValidationException" }, 482)
    );
    const client = new ApplicationCostProfilerClient({ fetch });

    let caught: unknown;
    try {
      await client.getReportDefinition("bad");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ApplicationCostProfilerApiError);
    const apiError = caught as ApplicationCostProfilerApiError;
    expect(apiError.status).toBe(482);
    expect((apiError.body as JsonObject).__type).toBe("ValidationException");
    expect(calls).toHaveLength(1);
  });

  test("does not retry a 502 beyond maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new ApplicationCostProfilerClient({ fetch, maxRetries: 1 });

    await expect(client.deleteReportDefinition(REPORT_ID)).rejects.toBeInstanceOf(
      ApplicationCostProfilerApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("tolerates an empty 204 response body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ApplicationCostProfilerClient({ fetch });

    const res = await client.deleteReportDefinition(REPORT_ID);

    expect(res).toBeUndefined();
    expect((calls[0] as RecordedCall).method).toBe("DELETE");
  });

  test("buildUrl rejects a missing path parameter and a foreign protocol", () => {
    const client = new ApplicationCostProfilerClient({ baseUrl: "https://example.test/api" });
    expect(client.buildUrl("/reportDefinition/{reportId}", { reportId: "x" })).toBe(
      "https://example.test/api/reportDefinition/x"
    );
    expect(() => client.buildUrl("/reportDefinition/{reportId}")).toThrow(
      /Missing required path parameter/
    );
    const fileClient = new ApplicationCostProfilerClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileClient.buildUrl("/reportDefinition")).toThrow(/Unsupported protocol/);
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApplicationCostProfilerClient({ fetch });

    await expect(
      client.getReportDefinition(REPORT_ID, { headers: { "X-Evil": "a\r\nInjected: 1" } })
    ).rejects.toThrow(/CRLF/);
    expect(calls).toHaveLength(0);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the six OpenAPI operations exactly once each", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(6);
    expect(keys.has("DELETE /reportDefinition/{reportId}")).toBe(true);
    expect(keys.has("GET /reportDefinition/{reportId}")).toBe(true);
    expect(keys.has("PUT /reportDefinition/{reportId}")).toBe(true);
    expect(keys.has("POST /importApplicationUsage")).toBe(true);
    expect(keys.has("GET /reportDefinition")).toBe(true);
    expect(keys.has("POST /reportDefinition")).toBe(true);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("every declared endpoint has a corresponding client method", () => {
    const client = new ApplicationCostProfilerClient();
    const methodNames = new Set(
      Object.getOwnPropertyNames(Object.getPrototypeOf(client)).filter(
        (name) => name !== "constructor" && !name.startsWith("_")
      )
    );
    for (const endpoint of SDK_ENDPOINTS) {
      const camel = endpoint.operationId.charAt(0).toLowerCase() + endpoint.operationId.slice(1);
      expect(methodNames.has(camel)).toBe(true);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    const put = findTool("putReportDefinition");
    expect(put).toBeDefined();
    const valid = {
      reportId: "report-1",
      reportDescription: "desc",
      reportFrequency: "DAILY",
      format: "CSV",
      destinationS3Location: { bucket: "abc", prefix: "p/" },
    };
    expect(put?.inputSchema.safeParse(valid).success).toBe(true);
    expect(put?.inputSchema.safeParse({ ...valid, reportId: "bad id!" }).success).toBe(false);
    expect(put?.inputSchema.safeParse({ ...valid, reportFrequency: "WEEKLY" }).success).toBe(false);
    expect(put?.inputSchema.safeParse({ ...valid, destinationS3Location: { bucket: "a" } }).success).toBe(
      false
    );
    expect(findTool("getReportDefinition")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION));
    const client = new ApplicationCostProfilerClient({ fetch });

    const res = await callTool("getReportDefinition", { reportId: REPORT_ID }, client);

    expect((res as JsonObject).reportId).toBe(REPORT_ID);
    const call = calls[0] as RecordedCall;
    expect(call.url).toBe(`${BASE}/reportDefinition/${REPORT_ID}`);
    expect(call.method).toBe("GET");
  });

  test("handler posts the validated body for a mutating tool", async () => {
    const { fetch, calls } = mockFetch(() => json({ importId: "import-9" }));
    const client = new ApplicationCostProfilerClient({ fetch });

    await callTool(
      "importApplicationUsage",
      { sourceS3Location: { bucket: "usage-bucket", key: "usage/2024.csv" } },
      client
    );

    const call = calls[0] as RecordedCall;
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/importApplicationUsage`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.sourceS3Location).toEqual({ bucket: "usage-bucket", key: "usage/2024.csv" });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApplicationCostProfilerClient({ fetch });

    await expect(callTool("deleteReportDefinition", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
