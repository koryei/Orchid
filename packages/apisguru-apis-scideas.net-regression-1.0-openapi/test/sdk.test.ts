import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RegressionRequestBody,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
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
      body: typeof init?.body === "string" ? init.body : "",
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

const sampleBody: RegressionRequestBody = {
  data: [
    "25,female,30.2,0,yes,southwest,33900.65",
    "19,female,20.6,0,no,southwest,1731.677",
  ],
  key: "abc123",
  outcome_variable: "sales",
};

const sampleResult = {
  data_count: 9500,
  dates_converted_to: "week",
  number_observations: 9000,
  number_tests: 500,
  outcome_variable: "sales",
  paid: "true",
  pdf: "https://scideas.net/services/regression/api/pdf/abc123-1641901999.9268.pdf",
  prediction_mean_accuracy: 106,
  standardized_coefficients: [
    { coefficient: 0, variable: "state" },
    { coefficient: 2, variable: "discount" },
  ],
  summary: ["state has a negligible (0) influence."],
  tested_variables: ["state", "date", "discount"],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /regression/api"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("regression posts the JSON body to /regression/api", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResult));
    const client = new OrchidClient({ fetch });
    const result = await client.regression(sampleBody);
    expect(result).toEqual(sampleResult as unknown as typeof result);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://scideas.net/regression/api");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleBody);
  });

  test("postRegressionApi is an alias and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResult));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.postRegressionApi({
      ...sampleBody,
      convert_date_to: "month",
      ignore_variables: ["VAT", "post code"],
    });
    expect(result).toEqual(sampleResult as unknown as typeof result);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/regression/api");
    const sent = JSON.parse(calls[0]?.body ?? "{}") as RegressionRequestBody;
    expect(sent.convert_date_to).toBe("month");
    expect(sent.ignore_variables).toEqual(["VAT", "post code"]);
  });

  test("surfaces the error envelope of a 200 response", async () => {
    const { fetch } = mockFetch(() => json({ error: "invalid key" }));
    const client = new OrchidClient({ fetch });
    const result = await client.regression(sampleBody);
    expect(result).toEqual({ error: "invalid key" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleResult)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.regression(sampleBody)).resolves.toEqual(
      sampleResult as unknown as typeof sampleResult & object
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.regression(sampleBody).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.regression(sampleBody)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.regression(sampleBody)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.regression(sampleBody, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/regression/api")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(sampleResult));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.regression(sampleBody)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /regression/api"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("run_regression_analysis handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResult));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "run_regression_analysis");
    if (!tool) {
      throw new Error("run_regression_analysis tool missing");
    }
    const result = await tool.handler(sampleBody);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(sampleResult));
    expect(calls[0]?.method).toBe("POST");
  });

  test("handler validates input and forwards optional fields", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResult));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("run_regression_analysis", { data: [], key: "k" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("run_regression_analysis", {
      ...sampleBody,
      convert_date_to: "week",
    });
    expect(ok.isError).toBeUndefined();
    const sent = JSON.parse(calls[0]?.body ?? "{}") as RegressionRequestBody;
    expect(sent.convert_date_to).toBe("week");
    expect(sent.outcome_variable).toBe("sales");
  });

  test("handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("run_regression_analysis", sampleBody);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
