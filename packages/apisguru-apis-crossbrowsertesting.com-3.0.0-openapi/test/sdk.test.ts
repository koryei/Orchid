import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SingleComparisonTest,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const singleResult: SingleComparisonTest = {
  base: { screenshot: { screenshot_id: 11 } },
  target: {
    screenshot: { screenshot_id: 22 },
    comparison: {
      differences: 3,
      tolerance: 30,
      error: false,
      message: "ok",
      show_comparisons_web_url: "https://crossbrowsertesting.com/comparisons/1",
      elements: [{ short_path: "body > div", difference: "2px" }],
    },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /screenshots/{target_screenshot_test_id}/{target_version_id}/comparison/parallel/{base_version_id}",
      "GET /screenshots/{target_screenshot_test_id}/{target_version_id}/comparison/{base_result_id}",
      "GET /screenshots/{target_screenshot_test_id}/{target_version_id}/{target_result_id}/comparison/{base_result_id}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("compareSingleScreenshot resolves path params and hits the documented URL", async () => {
    const { fetch, calls } = mockFetch(() => json(singleResult));
    const client = new OrchidClient({ fetch });
    const result = await client.compareSingleScreenshot({
      target_screenshot_test_id: 1,
      target_version_id: 2,
      target_result_id: 3,
      base_result_id: 4,
    });
    expect(result).toEqual(singleResult);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://crossbrowsertesting.com/api/v3/screenshots/1/2/3/comparison/4"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("compareFullScreenshotTest forwards format, callback and tolerance query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ base: { screenshot: { screenshot_id: 9 } }, targets: [] }));
    const client = createClient({ fetch });
    const result = await client.compareFullScreenshotTest({
      target_screenshot_test_id: 5,
      target_version_id: 6,
      base_result_id: 7,
      format: "jsonp",
      callback: "cb",
      tolerance: 42,
    });
    expect(result.base?.screenshot?.screenshot_id).toBe(9);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v3/screenshots/5/6/comparison/7");
    expect(url.searchParams.get("format")).toBe("jsonp");
    expect(url.searchParams.get("callback")).toBe("cb");
    expect(url.searchParams.get("tolerance")).toBe("42");
  });

  test("compareScreenshotTestVersions returns an array and honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json([singleResult]));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/v3/" });
    const result = await client.compareScreenshotTestVersions({
      target_screenshot_test_id: 10,
      target_version_id: 20,
      base_version_id: 30,
    });
    expect(result).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v3/screenshots/10/20/comparison/parallel/30");
    expect(url.searchParams.get("tolerance")).toBeNull();
  });

  test("sends HTTP Basic authorization when credentials are configured", async () => {
    const { fetch, calls } = mockFetch(() => json(singleResult));
    const client = new OrchidClient({ fetch, username: "user", password: "secret" });
    await client.compareSingleScreenshot({
      target_screenshot_test_id: 1,
      target_version_id: 2,
      target_result_id: 3,
      base_result_id: 4,
    });
    const auth = calls[0]?.headers.get("Authorization");
    expect(auth).toBe(`Basic ${btoa("user:secret")}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(singleResult)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.compareSingleScreenshot({
        target_screenshot_test_id: 1,
        target_version_id: 2,
        target_result_id: 3,
        base_result_id: 4,
      })
    ).resolves.toEqual(singleResult);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .compareFullScreenshotTest({ target_screenshot_test_id: 1, target_version_id: 2, base_result_id: 3 })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.compareSingleScreenshot({
        target_screenshot_test_id: 1,
        target_version_id: 2,
        target_result_id: 3,
        base_result_id: 4,
      })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.compareFullScreenshotTest({ target_screenshot_test_id: 1, target_version_id: 2, base_result_id: 3 })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.compareFullScreenshotTest(
        { target_screenshot_test_id: 1, target_version_id: 2, base_result_id: 3 },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/screenshots/{id}", { id: 1 })).toThrow("Unsupported protocol");
    expect(() => ftpClient.buildUrl("/screenshots/{id}")).toThrow("Missing path parameter: id");
    const httpClient = new OrchidClient({ baseUrl: "https://example.test/api/v3" });
    expect(httpClient.buildUrl("/screenshots/{id}", { id: 7 }).pathname).toBe("/api/v3/screenshots/7");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(singleResult));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "value\r\nInjected: 1" } });
    await expect(
      client.compareFullScreenshotTest({ target_screenshot_test_id: 1, target_version_id: 2, base_result_id: 3 })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("compare_single_screenshot handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(singleResult));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "compare_single_screenshot");
    if (!tool) {
      throw new Error("compare_single_screenshot tool missing");
    }
    const result = await tool.handler({
      target_screenshot_test_id: 1,
      target_version_id: 2,
      target_result_id: 3,
      base_result_id: 4,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(singleResult);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v3/screenshots/1/2/3/comparison/4");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("compare_full_screenshot_test", { target_screenshot_test_id: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("compare_full_screenshot_test", {
      target_screenshot_test_id: 1,
      target_version_id: 2,
      base_result_id: 3,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
