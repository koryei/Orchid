import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_VERSION,
  APP_NAME,
  APP_PARAMS,
  APP_PATH,
  APP_TEMPLATE,
  ERROR_BODY,
  EVENTS,
  METADATA_XML,
  METRIC,
  METRIC_METADATA,
  QUERY_RESULT,
  RESOURCE_GROUP,
  SINGLE_EVENT,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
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
    const headers = new Headers(init?.headers);
    calls.push({
      url,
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

const EVENT_TYPE = "traces";
const EVENT_ID = "dc76df01-0141-11e8-9894-e3e7c1eeabad";
const METRIC_ID = "requests/count";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${APP_TEMPLATE}/events/$metadata`,
      `GET ${APP_TEMPLATE}/events/{eventType}`,
      `GET ${APP_TEMPLATE}/events/{eventType}/{eventId}`,
      `GET ${APP_TEMPLATE}/metrics/metadata`,
      `GET ${APP_TEMPLATE}/metrics/{metricId}`,
      `GET ${APP_TEMPLATE}/query`,
      `POST ${APP_TEMPLATE}/query`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(7);
  });
});

describe("OrchidClient", () => {
  test("getEventMetadata requests the OData metadata path and returns raw text", async () => {
    const { fetch, calls } = mockFetch(() => new Response(METADATA_XML, { status: 200 }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const xml = await client.getEventMetadata(APP_PARAMS);
    expect(xml).toBe(METADATA_XML);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${APP_PATH}/events/$metadata`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getEventsByType maps every OData option onto the query string", async () => {
    const { fetch, calls } = mockFetch(() => json(EVENTS));
    const client = new OrchidClient({ fetch });
    const result = await client.getEventsByType(
      { ...APP_PARAMS, eventType: EVENT_TYPE },
      { timespan: "PT12H", filter: "timestamp gt now()", top: 5, skip: 10, count: true, orderby: "timestamp desc" }
    );
    expect(result.value?.[0]?.trace?.message).toBe("New Request Received");
    const url = calls[0]?.url;
    expect(url?.pathname).toBe(`${APP_PATH}/events/${EVENT_TYPE}`);
    expect(url?.searchParams.get("timespan")).toBe("PT12H");
    expect(url?.searchParams.get("$filter")).toBe("timestamp gt now()");
    expect(url?.searchParams.get("$top")).toBe("5");
    expect(url?.searchParams.get("$skip")).toBe("10");
    expect(url?.searchParams.get("$count")).toBe("true");
    expect(url?.searchParams.get("$orderby")).toBe("timestamp desc");
    expect(url?.searchParams.get("$select")).toBeNull();
  });

  test("getEvent interpolates event type and event id into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(SINGLE_EVENT));
    const client = new OrchidClient({ fetch });
    const result = await client.getEvent({ ...APP_PARAMS, eventType: EVENT_TYPE, eventId: EVENT_ID });
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(`${APP_PATH}/events/${EVENT_TYPE}/${EVENT_ID}`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("getMetricMetadata and getMetric read the metrics paths with metric options", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/metadata") ? json(METRIC_METADATA) : json(METRIC)
    );
    const client = new OrchidClient({ fetch });
    const metadata = await client.getMetricMetadata(APP_PARAMS);
    expect(metadata).toEqual(METRIC_METADATA);
    const metric = await client.getMetric(
      { ...APP_PARAMS, metricId: METRIC_ID },
      { timespan: "P2D", interval: "P1D", aggregation: ["sum", "avg"], segment: ["request/success"], top: 3 }
    );
    expect(metric.value?.interval).toBe("P1D");
    expect(calls[0]?.url.pathname).toBe(`${APP_PATH}/metrics/metadata`);
    expect(calls[1]?.url.pathname).toBe(`${APP_PATH}/metrics/${encodeURIComponent(METRIC_ID)}`);
    expect(calls[1]?.url.searchParams.get("aggregation")).toBe("sum,avg");
    expect(calls[1]?.url.searchParams.get("segment")).toBe("request/success");
    expect(calls[1]?.url.searchParams.get("interval")).toBe("P1D");
    expect(calls[1]?.url.searchParams.get("top")).toBe("3");
  });

  test("query GET and queryPost POST share one path but differ in transport", async () => {
    const { fetch, calls } = mockFetch(() => json(QUERY_RESULT));
    const client = new OrchidClient({ fetch });
    const viaGet = await client.query({ ...APP_PARAMS, query: "requests | take 10", timespan: "PT12H" });
    expect(viaGet.tables[0]?.name).toBe("PrimaryResult");
    const viaPost = await client.queryPost(APP_PARAMS, { query: "requests | count", applications: ["app-1"] });
    expect(viaPost.tables[0]?.columns[1]?.name).toBe("name");
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST"]);
    expect(calls[0]?.url.pathname).toBe(`${APP_PATH}/query`);
    expect(calls[0]?.url.searchParams.get("query")).toBe("requests | take 10");
    expect(calls[0]?.url.searchParams.get("timespan")).toBe("PT12H");
    expect(calls[1]?.url.pathname).toBe(`${APP_PATH}/query`);
    expect(calls[1]?.url.searchParams.get("query")).toBeNull();
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ query: "requests | count", applications: ["app-1"] });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(ERROR_BODY, 429, { "Retry-After": "0" }) : json(EVENTS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getEventsByType({ ...APP_PARAMS, eventType: EVENT_TYPE })).resolves.toEqual(EVENTS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError with the parsed body when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json(ERROR_BODY, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMetricMetadata(APP_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(ERROR_BODY);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json(ERROR_BODY, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.query({ ...APP_PARAMS, query: "bad" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getEventsByType({ ...APP_PARAMS, eventType: EVENT_TYPE })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/x/{applicationName}", { applicationName: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/x/{applicationName}", { applicationName: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/events")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal and resolves a lazily refreshed token once", async () => {
    const controller = new AbortController();
    const abortingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const aborting = new OrchidClient({ fetch: abortingFetch, maxRetries: 0 });
    await expect(aborting.getMetricMetadata(APP_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");

    const { fetch, calls } = mockFetch(() => json(METRIC));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getMetric({ ...APP_PARAMS, metricId: METRIC_ID });
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("events_get_by_type handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(EVENTS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "events_get_by_type");
    if (!tool) {
      throw new Error("events_get_by_type tool missing");
    }
    const result = await tool.handler({ ...APP_PARAMS, eventType: EVENT_TYPE, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(EVENTS));
    expect(calls[0]?.url.pathname).toBe(`${APP_PATH}/events/${EVENT_TYPE}`);
    expect(calls[0]?.url.searchParams.get("$top")).toBe("1");
  });

  test("events_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json(ERROR_BODY, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("events_get", { ...APP_PARAMS, eventType: EVENT_TYPE });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("events_get", {
      ...APP_PARAMS,
      eventType: EVENT_TYPE,
      eventId: EVENT_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("metadata tools return raw XML and JSON metadata", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("$metadata") ? new Response(METADATA_XML) : json(METRIC_METADATA)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const xml = await server.callTool("events_get_odata_metadata", APP_PARAMS);
    expect(xml.isError).toBeUndefined();
    expect(xml.content[0]?.text).toBe(METADATA_XML);
    const metadata = await server.callTool("metrics_get_metadata", APP_PARAMS);
    expect(metadata.isError).toBeUndefined();
    expect(JSON.parse(metadata.content[0]?.text ?? "{}")).toEqual(METRIC_METADATA);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${APP_PATH}/events/$metadata`,
      `${APP_PATH}/metrics/metadata`,
    ]);
  });

  test("query_execute posts the body while query_get passes the query string", async () => {
    const { fetch, calls } = mockFetch(() => json(QUERY_RESULT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const viaGet = await server.callTool("query_get", { ...APP_PARAMS, query: "requests | take 1" });
    expect(viaGet.isError).toBeUndefined();
    const viaPost = await server.callTool("query_execute", {
      ...APP_PARAMS,
      body: { query: "requests | count", timespan: "PT1H" },
    });
    expect(viaPost.isError).toBeUndefined();
    expect(JSON.parse(viaPost.content[0]?.text ?? "{}").tables[0].name).toBe("PrimaryResult");
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST"]);
    expect(calls[0]?.url.searchParams.get("query")).toBe("requests | take 1");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ query: "requests | count", timespan: "PT1H" });
  });

  test("metrics_get dispatches to the metric path and unknown tools return an error", async () => {
    const { fetch, calls } = mockFetch(() => json(METRIC));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const metric = await server.callTool("metrics_get", {
      ...APP_PARAMS,
      metricId: METRIC_ID,
      aggregation: ["sum"],
    });
    expect(metric.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(`${APP_PATH}/metrics/${encodeURIComponent(METRIC_ID)}`);
    expect(calls[0]?.url.searchParams.get("aggregation")).toBe("sum");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-applicationinsights-swagger-2018-04-20-swagger");
  });

  test("resource group and application names are honoured per call", async () => {
    const { fetch, calls } = mockFetch(() => json(EVENTS));
    const server = createMcpServer(new OrchidClient({ fetch, apiVersion: API_VERSION }));
    await server.callTool("events_get_by_type", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      applicationName: APP_NAME,
      eventType: "$all",
    });
    expect(calls[0]?.url.pathname).toBe(`${APP_PATH}/events/%24all`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
  });
});
