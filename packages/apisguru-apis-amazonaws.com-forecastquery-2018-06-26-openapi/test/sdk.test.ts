import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  ForecastQueryApiError,
  ForecastQueryClient,
  SDK_ENDPOINTS,
  TARGET_HEADER,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin, splitTemplate } from "../src/url";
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
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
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

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://forecastquery.us-east-1.amazonaws.com";
const FORECAST_ARN = "arn:aws:forecast:us-east-1:123456789012:forecast/my_forecast";
const WHATIF_ARN = "arn:aws:forecast:us-east-1:123456789012:whatifforecast/my_whatif";

describe("URL helpers", () => {
  test("splitTemplate extracts the X-Amz-Target fragment", () => {
    expect(splitTemplate("/#X-Amz-Target=AmazonForecastRuntime.QueryForecast")).toEqual({
      path: "/",
      target: "AmazonForecastRuntime.QueryForecast",
    });
    expect(splitTemplate("/#X-Amz-Target=AmazonForecastRuntime.QueryWhatIfForecast").target).toBe(
      "AmazonForecastRuntime.QueryWhatIfForecast"
    );
    expect(splitTemplate("/")).toEqual({ path: "/", target: "" });
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/", { nextToken: undefined })).toBe("/");
    expect(appendQuery("/", { maxResults: 5 })).toBe("/?maxResults=5");
    expect(appendQuery("/p", { tagKeys: ["a", "b"] })).toBe("/p?tagKeys=a&tagKeys=b");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("ForecastQueryClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new ForecastQueryClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://forecastquery.eu-west-1.amazonaws.com/"
    );
  });

  test("queryForecast POSTs the JSON body to the root path with the target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Forecast: { Predictions: { p50: [{ Timestamp: "2015-01-01T00:00:00", Value: 1.5 }] } } })
    );
    const client = new ForecastQueryClient({ fetch, headers: { "X-Amz-Date": "20150101T000000Z" } });

    const res = await client.queryForecast({
      ForecastArn: FORECAST_ARN,
      Filters: { item_id: "client_21" },
      StartDate: "2015-01-01T08:00:00",
      EndDate: "2015-01-01T20:00:00",
    });

    expect(res.Forecast?.Predictions?.p50?.[0]?.Value).toBe(1.5);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/`);
    expect(call.method).toBe("POST");
    expect(call.headers.get(TARGET_HEADER)).toBe("AmazonForecastRuntime.QueryForecast");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Date")).toBe("20150101T000000Z");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.ForecastArn).toBe(FORECAST_ARN);
    expect(sent.Filters).toEqual({ item_id: "client_21" });
    expect(sent.StartDate).toBe("2015-01-01T08:00:00");
  });

  test("queryWhatIfForecast uses its own target and forwards NextToken", async () => {
    const { fetch, calls } = mockFetch(() => json({ Forecast: { Predictions: {} } }));
    const client = new ForecastQueryClient({ fetch });

    const res = await client.queryWhatIfForecast({
      WhatIfForecastArn: WHATIF_ARN,
      Filters: { item_id: "client_21" },
      NextToken: "t1",
    });

    expect(res.Forecast?.Predictions).toEqual({});
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/`);
    expect(call.headers.get(TARGET_HEADER)).toBe("AmazonForecastRuntime.QueryWhatIfForecast");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.WhatIfForecastArn).toBe(WHATIF_ARN);
    expect(sent.NextToken).toBe("t1");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Forecast: {} });
    });
    const client = new ForecastQueryClient({ fetch, maxRetries: 2 });

    const res = await client.queryForecast({ ForecastArn: FORECAST_ARN, Filters: { item_id: "a" } });

    expect(res.Forecast).toEqual({});
    expect(calls).toHaveLength(2);
  });

  test("throws ForecastQueryApiError with the parsed error body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "missing forecast" }, 400)
    );
    const client = new ForecastQueryClient({ fetch });

    let caught: unknown;
    try {
      await client.queryForecast({ ForecastArn: FORECAST_ARN, Filters: { item_id: "a" } });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ForecastQueryApiError);
    const apiError = caught as ForecastQueryApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ResourceNotFoundException");
    expect((apiError.body as JsonObject).message).toBe("missing forecast");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new ForecastQueryClient({ fetch, maxRetries: 1 });

    await expect(
      client.queryWhatIfForecast({ WhatIfForecastArn: WHATIF_ARN, Filters: { item_id: "a" } })
    ).rejects.toBeInstanceOf(ForecastQueryApiError);
    expect(calls).toHaveLength(2);
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new ForecastQueryClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.queryForecast({ ForecastArn: FORECAST_ARN, Filters: { item_id: "a" } })
    ).rejects.toThrow();
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the two unique operations of the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(2);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(2);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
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
    expect(findTool("QueryForecast")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("QueryForecast")?.inputSchema.safeParse({
        ForecastArn: FORECAST_ARN,
        Filters: { item_id: "a" },
      }).success
    ).toBe(true);
    expect(
      findTool("QueryForecast")?.inputSchema.safeParse({ ForecastArn: "nope", Filters: {} }).success
    ).toBe(false);
    expect(
      findTool("QueryWhatIfForecast")?.inputSchema.safeParse({
        WhatIfForecastArn: WHATIF_ARN,
        Filters: { item_id: "a" },
      }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Forecast: { Predictions: { p10: [{ Timestamp: "t", Value: 0.1 }] } } })
    );
    const client = new ForecastQueryClient({ fetch });

    const res = await callTool(
      "QueryForecast",
      { ForecastArn: FORECAST_ARN, Filters: { item_id: "client_21" } },
      client
    );

    expect(
      (res as { Forecast?: { Predictions?: Record<string, unknown[]> } }).Forecast?.Predictions?.p10
    ).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.headers.get(TARGET_HEADER)).toBe("AmazonForecastRuntime.QueryForecast");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ForecastQueryClient({ fetch });

    await expect(callTool("QueryForecast", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
