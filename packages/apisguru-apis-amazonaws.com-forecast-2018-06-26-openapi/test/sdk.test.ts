import { describe, expect, test } from "bun:test";
import { ApiError, ForecastClient, MCP_TOOLS, OPERATION_NAMES, SDK_ENDPOINTS, createMcpServer } from "../src/index";

interface Captured {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

type Responder = (captured: Captured) => Response | Promise<Response>;

interface FetchHarness {
  fetchImpl: (input: string, init?: RequestInit) => Promise<Response>;
  calls: Captured[];
}

const makeFetch = (responder: Responder): FetchHarness => {
  const calls: Captured[] = [];
  const fetchImpl = async (input: string, init?: RequestInit): Promise<Response> => {
    const captured: Captured = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : "",
    };
    calls.push(captured);
    if (init?.signal?.aborted) throw init.signal.reason ?? new Error("aborted");
    return responder(captured);
  };
  return { fetchImpl, calls };
};

const hangingFetch = (): FetchHarness => {
  const calls: Captured[] = [];
  const fetchImpl = (input: string, init?: RequestInit): Promise<Response> =>
    new Promise<Response>((_resolve, reject) => {
      calls.push({
        url: String(input),
        method: init?.method ?? "GET",
        headers: new Headers(init?.headers),
        body: typeof init?.body === "string" ? init.body : "",
      });
      const signal = init?.signal;
      if (!signal) return;
      if (signal.aborted) {
        reject(signal.reason ?? new Error("aborted"));
        return;
      }
      signal.addEventListener("abort", () => reject(signal.reason ?? new Error("aborted")), { once: true });
    });
  return { fetchImpl, calls };
};

const json = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

describe("endpoint manifests", () => {
  test("SDK_ENDPOINTS covers every operation as POST on the X-Amz-Target path", () => {
    expect(SDK_ENDPOINTS.length).toBe(OPERATION_NAMES.length);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toBe("POST");
      expect(entry.path).toBe(`/#X-Amz-Target=AmazonForecast.${entry.operationId}`);
    }
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS one to one with schemas and handlers", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys.size).toBe(sdkKeys.size);
    for (const key of sdkKeys) expect(toolKeys.has(key)).toBe(true);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });
});

describe("ForecastClient", () => {
  test("posts the operation body to the regional endpoint with target headers", async () => {
    const { fetchImpl, calls } = makeFetch(() => json({ DatasetArn: "arn:aws:forecast:us-east-1:1:dataset/d" }));
    const client = new ForecastClient({ region: "eu-west-1", fetch: fetchImpl });
    const result = await client.createDataset({ DatasetName: "d", Domain: "RETAIL" });

    expect(result).toEqual({ DatasetArn: "arn:aws:forecast:us-east-1:1:dataset/d" });
    expect(calls.length).toBe(1);
    expect(calls[0]?.url).toBe("https://forecast.eu-west-1.amazonaws.com/#X-Amz-Target=AmazonForecast.CreateDataset");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("AmazonForecast.CreateDataset");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ DatasetName: "d", Domain: "RETAIL" });
  });

  test("sends pagination values as query parameters for list operations", async () => {
    const { fetchImpl, calls } = makeFetch(() => json({ Datasets: [], NextToken: "n2" }));
    const client = new ForecastClient({ endpoint: "https://example.test/", fetch: fetchImpl });
    await client.listDatasets({ MaxResults: 5, NextToken: "n1" });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/");
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("n1");
  });

  test("retries throttled responses and honours Retry-After", async () => {
    let attempt = 0;
    const { fetchImpl, calls } = makeFetch(() => {
      attempt += 1;
      if (attempt === 1) return json({ message: "slow down" }, 429, { "retry-after": "0" });
      return json({ PredictorArn: "arn:aws:forecast:us-east-1:1:predictor/p" });
    });
    const client = new ForecastClient({ fetch: fetchImpl, retryBaseDelayMs: 1 });
    const result = await client.describePredictor({ PredictorArn: "arn:aws:forecast:us-east-1:1:predictor/p" });

    expect(calls.length).toBe(2);
    expect(result).toEqual({ PredictorArn: "arn:aws:forecast:us-east-1:1:predictor/p" });
  });

  test("retries transient 503 responses until the retry budget is exhausted", async () => {
    const { fetchImpl, calls } = makeFetch(() => json({ message: "unavailable" }, 503));
    const client = new ForecastClient({ fetch: fetchImpl, maxRetries: 1, retryBaseDelayMs: 1 });
    let caught: unknown;
    try {
      await client.listMonitors();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(503);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError with status and AWS error code", async () => {
    const { fetchImpl, calls } = makeFetch(() =>
      json({ __type: "ResourceNotFoundException", message: "missing predictor" }, 400),
    );
    const client = new ForecastClient({ fetch: fetchImpl, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.describeAutoPredictor({ PredictorArn: "arn:aws:forecast:us-east-1:1:predictor/p" });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    const apiError = caught as ApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("ResourceNotFoundException");
    expect(apiError.message).toBe("missing predictor");
    expect(calls.length).toBe(1);
  });

  test("merges custom headers into each request", async () => {
    const { fetchImpl, calls } = makeFetch(() => json({ TagKeys: [] }));
    const client = new ForecastClient({ fetch: fetchImpl, headers: { Authorization: "AWS4-HMAC-SHA256 test" } });
    await client.untagResource({ ResourceArn: "arn:aws:forecast:us-east-1:1:dataset/d", TagKeys: ["a"] });

    expect(calls[0]?.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 test");
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("AmazonForecast.UntagResource");
  });

  test("aborts an in-flight request when the signal fires", async () => {
    const { fetchImpl, calls } = hangingFetch();
    const client = new ForecastClient({ fetch: fetchImpl, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.request("ListMonitors", {}, { signal: controller.signal });
    controller.abort(new Error("client aborted"));

    let aborted = false;
    try {
      await pending;
    } catch (error) {
      aborted = error instanceof Error && error.message === "client aborted";
    }
    expect(aborted).toBe(true);
    expect(calls.length).toBe(1);
  });

  test("enforces the configured request timeout", async () => {
    const { fetchImpl } = hangingFetch();
    const client = new ForecastClient({ fetch: fetchImpl, maxRetries: 0, timeoutMs: 10 });
    let timedOut = false;
    try {
      await client.listMonitors();
    } catch (error) {
      timedOut = error instanceof Error && error.message.includes("timed out");
    }
    expect(timedOut).toBe(true);
  });
});

describe("MCP tools", () => {
  test("a tool handler forwards validated input to the SDK client", async () => {
    const { fetchImpl, calls } = makeFetch(() => json({ DatasetGroupArn: "arn:aws:forecast:us-east-1:1:dsg/g" }));
    const server = createMcpServer({ fetch: fetchImpl });
    const result = await server.callTool("forecast_CreateDatasetGroup", {
      DatasetGroupName: "g",
      Domain: "RETAIL",
    });

    expect(result.isError).toBeUndefined();
    expect(result.structuredContent).toEqual({ DatasetGroupArn: "arn:aws:forecast:us-east-1:1:dsg/g" });
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("AmazonForecast.CreateDatasetGroup");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ DatasetGroupName: "g", Domain: "RETAIL" });
  });

  test("a tool handler rejects input that fails the strict Zod schema", async () => {
    const { fetchImpl, calls } = makeFetch(() => json({}));
    const server = createMcpServer({ fetch: fetchImpl });
    const result = await server.callTool("forecast_DeleteDataset", { DatasetArn: 42 });

    expect(result.isError).toBe(true);
    expect(calls.length).toBe(0);
  });

  test("unknown tools are reported and list pagination is forwarded", async () => {
    const { fetchImpl, calls } = makeFetch(() => json({ Predictors: [] }));
    const server = createMcpServer({ fetch: fetchImpl });
    const missing = await server.callTool("forecast_NotARealTool", {});
    expect(missing.isError).toBe(true);

    await server.callTool("forecast_ListPredictors", { MaxResults: 2 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("MaxResults")).toBe("2");
    expect(server.listTools().length).toBe(OPERATION_NAMES.length);
  });
});
