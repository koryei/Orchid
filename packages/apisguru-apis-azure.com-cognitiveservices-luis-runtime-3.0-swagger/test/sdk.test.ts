import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PredictionResponse,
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
    const url = new URL(input instanceof Request ? input.url : String(input));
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

const PREFIX = "/luis/prediction/v3.0";
const APP_ID = "11111111-1111-1111-1111-111111111111";
const VERSION_ID = "0.1";

const PREDICTION: PredictionResponse = {
  query: "forward to frank 30 dollars through HSBC",
  prediction: {
    topIntent: "give",
    intents: { give: { score: 0.943442 } },
    entities: { money: [{ units: "Dollar", value: 30 }] },
    sentiment: { label: "positive", score: 0.9163064 },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers all 4 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "POST"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("GET /apps/{appId}/slots/{slotName}/predict");
    expect(keys).toContain("POST /apps/{appId}/slots/{slotName}/predict");
    expect(keys).toContain("GET /apps/{appId}/versions/{versionId}/predict");
    expect(keys).toContain("POST /apps/{appId}/versions/{versionId}/predict");
  });
});

describe("OrchidClient", () => {
  test("getSlotPrediction sends query params, auth header and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const client = new OrchidClient({ fetch, subscriptionKey: "secret-key" });
    await expect(
      client.getSlotPrediction(APP_ID, "production", {
        query: "hi",
        verbose: true,
        showAllIntents: false,
        log: true,
      })
    ).resolves.toEqual(PREDICTION);

    const call = calls[0];
    if (!call) throw new Error("no request recorded");
    const url = new URL(call.url);
    expect(call.method).toBe("GET");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe(`${PREFIX}/apps/${APP_ID}/slots/production/predict`);
    expect(url.searchParams.get("query")).toBe("hi");
    expect(url.searchParams.get("verbose")).toBe("true");
    expect(url.searchParams.get("show-all-intents")).toBe("false");
    expect(url.searchParams.get("log")).toBe("true");
    expect(call.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(call.headers.get("Accept")).toBe("application/json");
  });

  test("getSlotPredictionPost sends the JSON body without a query string", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const client = createClient({ fetch });
    const body = { query: "book a flight", options: { preferExternalEntities: true } };
    await client.getSlotPredictionPost(APP_ID, "staging", body, { verbose: true });
    const call = calls[0];
    if (!call) throw new Error("no request recorded");
    expect(call.method).toBe("POST");
    expect(new URL(call.url).pathname).toBe(`${PREFIX}/apps/${APP_ID}/slots/staging/predict`);
    expect(new URL(call.url).searchParams.get("verbose")).toBe("true");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual(body);
  });

  test("getVersionPrediction targets the version path with the query string", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const client = new OrchidClient({ fetch });
    const result = await client.getVersionPrediction(APP_ID, VERSION_ID, { query: "hello" });
    expect(result.prediction.topIntent).toBe("give");
    const call = calls[0];
    if (!call) throw new Error("no request recorded");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`${PREFIX}/apps/${APP_ID}/versions/${VERSION_ID}/predict`);
    expect(url.searchParams.get("query")).toBe("hello");
    expect(url.searchParams.get("verbose")).toBeNull();
  });

  test("getVersionPredictionPost sends the body with dynamic lists and external entities", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const client = new OrchidClient({ fetch });
    const body = {
      query: "hi",
      dynamicLists: [{ listEntityName: "cities", requestLists: [{ canonicalForm: "Seattle", synonyms: ["SEA"] }] }],
      externalEntities: [{ entityName: "Person", startIndex: 0, entityLength: 2, score: 0.9 }],
    };
    await client.getVersionPredictionPost(APP_ID, VERSION_ID, body, { log: false });
    const call = calls[0];
    if (!call) throw new Error("no request recorded");
    expect(call.method).toBe("POST");
    expect(new URL(call.url).pathname).toBe(`${PREFIX}/apps/${APP_ID}/versions/${VERSION_ID}/predict`);
    expect(JSON.parse(call.body ?? "{}")).toEqual(body);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests", message: "slow" } }, 429, { "Retry-After": "0" })
        : json(PREDICTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSlotPrediction(APP_ID, "production", { query: "hi" })).resolves.toEqual(PREDICTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getVersionPrediction(APP_ID, VERSION_ID, { query: "x" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized", message: "bad key" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.getSlotPrediction(APP_ID, "production", { query: "hi" })).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.getSlotPrediction(APP_ID, "production", { query: "hi" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unsafe base urls, path traversal and CRLF header injection", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/apps/x/slots/y/predict")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.getSlotPrediction("../admin", "production", { query: "hi" })).toThrow("Unsafe path parameter");
    expect(() =>
      new OrchidClient({
        fetch: mockFetch(() => json({})).fetch,
        headers: { "X-Bad": "a\r\nb" },
      }).getSlotPrediction(APP_ID, "production", { query: "hi" })
    ).toThrow("Invalid CRLF sequence");
  });

  test("honours the endpoint server variable", () => {
    const client = new OrchidClient({ endpoint: "https://westus.api.cognitive.microsoft.com" });
    const url = client.buildUrl("/apps/x/slots/y/predict");
    expect(url.toString()).toBe(
      "https://westus.api.cognitive.microsoft.com/luis/prediction/v3.0/apps/x/slots/y/predict"
    );
  });

  test("aborts the in-flight request through the per-call abort signal", async () => {
    const abortingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) {
          reject(new Error("missing signal"));
          return;
        }
        signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: abortingFetch, maxRetries: 0 });
    const pending = client.getSlotPrediction(APP_ID, "production", { query: "hi" }, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("slot GET handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PREDICTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "prediction_get_slot_prediction_get");
    if (!tool) {
      throw new Error("prediction_get_slot_prediction_get tool missing");
    }
    const result = await tool.handler({ appId: APP_ID, slotName: "production", query: "hi" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(PREDICTION));
    const call = calls[0];
    if (!call) throw new Error("no request recorded");
    expect(new URL(call.url).pathname).toBe(`${PREFIX}/apps/${APP_ID}/slots/production/predict`);
  });

  test("version POST handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest", message: "bad" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("prediction_get_version_prediction", { appId: APP_ID });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const failure = await server.callTool("prediction_get_version_prediction", {
      appId: APP_ID,
      versionId: VERSION_ID,
      body: { query: "hi" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
