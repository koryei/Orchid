import { describe, expect, test } from "bun:test";
import {
  ApiError,
  EinsteinClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext, listTools } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const BASE = "https://sandbox.einstein.test";

describe("SDK endpoint manifest", () => {
  test("declares 45 unique operations with no duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(45);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(45);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("covers the language, vision, oauth and usage paths", () => {
    const paths = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.path));
    expect(paths.has("/v2/apiusage")).toBe(true);
    expect(paths.has("/v2/oauth2/token")).toBe(true);
    expect(paths.has("/v2/language/datasets/{datasetId}")).toBe(true);
    expect(paths.has("/v2/vision/datasets/{datasetId}")).toBe(true);
  });
});

describe("EinsteinClient", () => {
  test("lists language datasets with paging query parameters", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ object: "list", data: [{ id: 1 }] }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    const result = await client.listLanguageDatasets({ offset: "0", count: "25", global: true });
    expect(result.data?.length).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/language/datasets");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("count")).toBe("25");
    expect(url.searchParams.get("global")).toBe("true");
  });

  test("encodes path parameters and rejects traversal attempts", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: "d 1" }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.getDataset("d 1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/language/datasets/d%201");
    expect(() => buildUrl(BASE, "/v2/language/datasets/{datasetId}", { datasetId: "../admin" })).toThrow();
  });

  test("posts an intent prediction as JSON", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ object: "predictresponse", probabilities: [{ label: "greet", probability: 0.9 }] }) },
    ]);
    const client = new EinsteinClient({ baseUrl: BASE, fetch });
    const result = await client.intent({ document: "hi there", modelId: "M1", numResults: 2 });
    expect(result.probabilities?.[0]?.label).toBe("greet");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ document: "hi there", modelId: "M1", numResults: 2 });
  });

  test("sends multipart form bodies for dataset uploads", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: 7, name: "weather" }) }]);
    const client = createClient({ baseUrl: BASE, fetch });
    const dataset = await client.uploadDatasetSync({ name: "weather", type: "text-intent", data: "rows.csv" });
    expect(dataset.id).toBe(7);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.endsWith("/v2/language/datasets/upload/sync")).toBe(true);
    expect(calls[0]?.headers.get("content-type")).toBe(null);
  });

  test("sends OAuth token requests as form-urlencoded", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ access_token: "at", token_type: "Bearer", expires_in: "120" }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch });
    const token = await client.generateToken({ grant_type: "refresh_token", refresh_token: "rt", scope: "offline" });
    expect(token.access_token).toBe("at");
    expect(calls[0]?.headers.get("content-type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.body).toBe("grant_type=refresh_token&refresh_token=rt&scope=offline");
  });

  test("retries 429 responses honoring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: "slow down", headers: { "retry-after": "0" } },
      { body: JSON.stringify({ object: "list", data: [] }) },
    ]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const usage = await client.getApiUsage();
    expect(usage.object).toBe("list");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ message: "not found" }) }]);
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });
    const failure = client.getDataset("missing");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
      expect((error as ApiError).body).toEqual({ message: "not found" });
    }
  });

  test("sends the bearer token and rejects CRLF header injection", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ object: "apiusage" }) }]);
    const client = createClient({ baseUrl: BASE, fetch, accessToken: "secret-token" });
    await client.getApiUsage();
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer secret-token");
    expect(() => createClient({ accessToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: BASE, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getApiUsage()).rejects.toThrow();
  });

  test("deletes a refresh token with no content response", async () => {
    const { fetch, calls } = mockFetch([{ status: 204, body: "" }]);
    const client = createClient({ baseUrl: BASE, fetch });
    await client.revokeRefreshToken("refresh-1");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.endsWith("/v2/oauth2/tokens/refresh-1")).toBe(true);
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ id: 42, name: "weather report" }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool("einstein_getDataset", { datasetId: "42" }, context);
    expect(result).toEqual({ id: 42, name: "weather report" });
    expect(calls[0]?.url.endsWith("/v2/language/datasets/42")).toBe(true);
  });

  test("runs a sentiment prediction tool against the mock transport", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ object: "predictresponse", sampleId: "s1" }) }]);
    const context = createToolContext({ baseUrl: BASE, fetch });
    const result = await callTool(
      "einstein_sentimentMultipart",
      { document: "great", modelId: "M2" },
      context
    );
    expect(result).toEqual({ object: "predictresponse", sampleId: "s1" });
    expect(calls[0]?.url.endsWith("/v2/language/sentiment")).toBe(true);
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("einstein_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("einstein_getDataset", { datasetId: "" }, context)).rejects.toThrow();
    await expect(callTool("einstein_getApiUsagePlansV2", { extra: 1 }, context)).rejects.toThrow();
  });

  test("rejects malformed training parameters via the strict schema", async () => {
    const context = createToolContext({ baseUrl: BASE, fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("einstein_train", { epochs: 5000 }, context)).rejects.toThrow();
    await expect(callTool("einstein_retrain", { unknownField: 1 }, context)).rejects.toThrow();
  });
});
