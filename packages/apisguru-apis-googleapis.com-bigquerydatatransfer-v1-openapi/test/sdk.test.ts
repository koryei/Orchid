import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { BigQueryDataTransferClient, SDK_ENDPOINTS, TransferApiError, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): BigQueryDataTransferClient {
  return new BigQueryDataTransferClient({
    baseUrl: "https://bigquerydatatransfer.googleapis.com/",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("BigQueryDataTransferClient", () => {
  test("listLocations issues a bearer-authenticated GET on the locations path", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { locations: [{ locationId: "us-central1", displayName: "Iowa" }] })
    );
    const client = makeClient(fetch);
    const res = await client.listLocations("projects/demo", { pageSize: 5, filter: "displayName=Iowa" });
    expect(res.locations?.[0]?.locationId).toBe("us-central1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://bigquerydatatransfer.googleapis.com/v1/projects/demo/locations?pageSize=5&filter=displayName%3DIowa"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("listDataSources appends pagination query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { dataSources: [], nextPageToken: "n1" }));
    const client = makeClient(fetch);
    const res = await client.listDataSources("projects/demo/locations/us", { pageSize: 10, pageToken: "t0" });
    expect(res.nextPageToken).toBe("n1");
    expect(calls[0]?.url).toBe(
      "https://bigquerydatatransfer.googleapis.com/v1/projects/demo/locations/us/dataSources?pageSize=10&pageToken=t0"
    );
  });

  test("checkValidCreds posts an empty JSON body to the custom verb", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { hasValidCreds: true }));
    const client = makeClient(fetch);
    const res = await client.checkValidCreds("projects/demo/locations/us/dataSources/gs");
    expect(res.hasValidCreds).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://bigquerydatatransfer.googleapis.com/v1/projects/demo/locations/us/dataSources/gs:checkValidCreds"
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({});
  });

  test("enrollDataSources sends the data source ids as a JSON body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await client.enrollDataSources("projects/demo", { dataSourceIds: ["gs", "youtube_channel"] });
    expect(calls[0]?.url).toBe("https://bigquerydatatransfer.googleapis.com/v1/projects/demo:enrollDataSources");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ dataSourceIds: ["gs", "youtube_channel"] });
  });

  test("createTransferConfig forwards the body and OAuth query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "projects/demo/transferConfigs/c1" }));
    const client = makeClient(fetch);
    const created = await client.createTransferConfig(
      "projects/demo/locations/us",
      { dataSourceId: "gs", destinationDatasetId: "ds" },
      { authorizationCode: "code-1", serviceAccountName: "sa@demo.iam.gserviceaccount.com" }
    );
    expect(created.name).toBe("projects/demo/transferConfigs/c1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toContain(
      "https://bigquerydatatransfer.googleapis.com/v1/projects/demo/locations/us/transferConfigs?"
    );
    expect(calls[0]?.url).toContain("authorizationCode=code-1");
    expect(calls[0]?.url).toContain("serviceAccountName=sa%40demo.iam.gserviceaccount.com");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ dataSourceId: "gs", destinationDatasetId: "ds" });
  });

  test("updateTransferConfig PATCHes the transfer config resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { displayName: "renamed" }));
    const client = makeClient(fetch);
    const updated = await client.updateTransferConfig(
      "projects/demo/transferConfigs/c1",
      { displayName: "renamed" },
      { updateMask: "displayName" }
    );
    expect(updated.displayName).toBe("renamed");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(
      "https://bigquerydatatransfer.googleapis.com/v1/projects/demo/transferConfigs/c1?updateMask=displayName"
    );
  });

  test("listTransferRuns expands repeated enum query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { transferRuns: [] }));
    const client = makeClient(fetch);
    await client.listTransferRuns("projects/demo/transferConfigs/c1", {
      states: ["SUCCEEDED", "FAILED"],
      runAttempt: "LATEST",
    });
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.getAll("states")).toEqual(["SUCCEEDED", "FAILED"]);
    expect(url.searchParams.get("runAttempt")).toBe("LATEST");
  });

  test("getTransferRun resolves a nested run resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "r1", state: "SUCCEEDED" }));
    const client = makeClient(fetch);
    const run = await client.getTransferRun("projects/demo/transferConfigs/c1/runs/r1");
    expect(run.state).toBe("SUCCEEDED");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://bigquerydatatransfer.googleapis.com/v1/projects/demo/transferConfigs/c1/runs/r1"
    );
  });

  test("deleteTransferRun tolerates an empty response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteTransferRun("projects/demo/transferConfigs/c1/runs/r1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("scheduleRuns posts the requested time range", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { runs: [{ name: "r1" }] }));
    const client = makeClient(fetch);
    const res = await client.scheduleRuns("projects/demo/transferConfigs/c1", {
      startTime: "2017-05-25T00:00:00+00:00",
      endTime: "2017-05-30T00:00:00+00:00",
    });
    expect(res.runs).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://bigquerydatatransfer.googleapis.com/v1/projects/demo/transferConfigs/c1:scheduleRuns"
    );
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      startTime: "2017-05-25T00:00:00+00:00",
      endTime: "2017-05-30T00:00:00+00:00",
    });
  });

  test("startManualRuns posts a requested run time", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { runs: [] }));
    const client = makeClient(fetch);
    await client.startManualRuns("projects/demo/transferConfigs/c1", {
      requestedRunTime: "2017-05-25T00:00:00+00:00",
    });
    expect(calls[0]?.url).toBe(
      "https://bigquerydatatransfer.googleapis.com/v1/projects/demo/transferConfigs/c1:startManualRuns"
    );
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ requestedRunTime: "2017-05-25T00:00:00+00:00" });
  });

  test("listTransferLogs forwards message type filters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { transferMessages: [] }));
    const client = makeClient(fetch);
    await client.listTransferLogs("projects/demo/transferConfigs/c1/runs/r1", {
      messageTypes: ["ERROR", "WARNING"],
      pageSize: 2,
    });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/projects/demo/transferConfigs/c1/runs/r1/transferLogs");
    expect(url.searchParams.getAll("messageTypes")).toEqual(["ERROR", "WARNING"]);
    expect(url.searchParams.get("pageSize")).toBe("2");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { locations: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const res = await client.listLocations("projects/demo");
    expect(res.locations).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 response", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "0.01" })
        : jsonResponse(200, { dataSources: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    await client.listDataSources("projects/demo");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a TransferApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Transfer config not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.getTransferRun("projects/demo/transferConfigs/missing").catch((e: unknown) => e);
    expect(err instanceof TransferApiError).toBe(true);
    const apiError = err as TransferApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Transfer config not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new BigQueryDataTransferClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listLocations("projects/demo");
    await client.listLocations("projects/demo");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("falls back to the api key query parameter without a token", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new BigQueryDataTransferClient({ fetch, maxRetries: 0, apiKey: "api-key-1" });
    await client.listLocations("projects/demo");
    expect(new URL(String(calls[0]?.url)).searchParams.get("key")).toBe("api-key-1");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });
});

describe("buildUrl", () => {
  test("encodes path segments and appends query strings", () => {
    const url = buildUrl(
      "https://bigquerydatatransfer.googleapis.com/",
      "/v1/{parent}/dataSources",
      { parent: "projects/demo project/locations/us" },
      { pageSize: 10, cursor: undefined }
    );
    expect(url).toBe(
      "https://bigquerydatatransfer.googleapis.com/v1/projects/demo%20project/locations/us/dataSources?pageSize=10"
    );
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://bigquerydatatransfer.googleapis.com/", "/v1/{name}", { name: "../../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/{name}", { name: "projects/demo" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://bigquerydatatransfer.googleapis.com/", "/v1/{name}", {})).toThrow(
      "Missing required path parameter: name"
    );
  });

  test("never emits CR or LF into the request URL", () => {
    const url = buildUrl("https://bigquerydatatransfer.googleapis.com/", "/v1/{name}", { name: "projects/demo" }, {
      fields: "a\r\nX-Injected: 1",
    });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("list_locations handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { locations: [{ locationId: "us" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_locations", { name: "projects/demo" }, client);
    expect(result).toEqual({ locations: [{ locationId: "us" }] });
    expect(calls[0]?.url).toBe("https://bigquerydatatransfer.googleapis.com/v1/projects/demo/locations");
  });

  test("enroll_data_sources handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await callMcpTool("enroll_data_sources", { name: "projects/demo", dataSourceIds: ["gs"] }, client);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://bigquerydatatransfer.googleapis.com/v1/projects/demo:enrollDataSources");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ dataSourceIds: ["gs"] });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_locations");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/demo", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/demo" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-bigquerydatatransfer-v1-openapi", "test"))
    ).toBe(true);
  });
});
