import { describe, expect, test } from "bun:test";
import {
  ApiError,
  QuickChartClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const SVG_BODY = "<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>";

function image(body: string | Uint8Array = PNG_BYTES, contentType = "image/png"): Response {
  return new Response(body as BodyInit, { status: 200, headers: { "Content-Type": contentType } });
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const chartConfig = {
  type: "bar",
  data: { labels: ["a", "b"], datasets: [{ data: [1, 2] }] },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /chart",
      "POST /chart",
      "GET /qr",
      "POST /qr",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("QuickChartClient", () => {
  test("getChart sends the chart config as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => image());
    const client = new QuickChartClient({ fetch });
    const result = await client.getChart({
      chart: chartConfig,
      width: 300,
      height: 200,
      format: "png",
      backgroundColor: "#fff",
    });
    expect(result.contentType).toBe("image/png");
    expect(Array.from(result.bytes)).toEqual(Array.from(PNG_BYTES));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin + url.pathname).toBe("https://quickchart.io/chart");
    expect(url.searchParams.get("chart")).toBe(JSON.stringify(chartConfig));
    expect(url.searchParams.get("width")).toBe("300");
    expect(url.searchParams.get("height")).toBe("200");
    expect(url.searchParams.get("format")).toBe("png");
    expect(url.searchParams.get("backgroundColor")).toBe("#fff");
    expect(calls[0]?.method).toBe("GET");
  });

  test("getChart accepts a JavaScript expression string and omits empty params", async () => {
    const { fetch, calls } = mockFetch(() => image(SVG_BODY, "image/svg+xml"));
    const client = createClient({ fetch });
    const result = await client.getChart({ chart: "{type:'line',data:{}}" });
    expect(result.contentType).toBe("image/svg+xml");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("chart")).toBe("{type:'line',data:{}}");
    expect(url.searchParams.has("width")).toBe(false);
    expect(url.searchParams.get("format")).toBeNull();
  });

  test("postChart posts a JSON body with content type", async () => {
    const { fetch, calls } = mockFetch(() => image());
    const client = new QuickChartClient({ fetch });
    await client.postChart({ chart: chartConfig, width: 400, format: "webp" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      chart: chartConfig,
      width: 400,
      format: "webp",
    });
  });

  test("getQr and postQr encode text, dimensions and margin", async () => {
    const { fetch, calls } = mockFetch(() => image());
    const client = new QuickChartClient({ fetch });
    await client.getQr({ text: "hello world", width: 128, format: "png", margin: 4 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/qr");
    expect(url.searchParams.get("text")).toBe("hello world");
    expect(url.searchParams.get("width")).toBe("128");
    expect(url.searchParams.get("margin")).toBe("4");
    await client.postQr({ text: "hi", height: 64, format: "svg" });
    expect(calls[1]?.method).toBe("POST");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ text: "hi", height: 64, format: "svg" });
  });

  test("validates dimensions, chart payloads and text", async () => {
    const client = new QuickChartClient({ fetch: mockFetch(() => image()).fetch });
    await expect(client.getChart({ chart: chartConfig, width: 0 })).rejects.toThrow(
      "width must be an integer"
    );
    await expect(client.getChart({ chart: chartConfig, height: 1.5 })).rejects.toThrow(
      "height must be an integer"
    );
    await expect(client.getChart({ chart: "   " })).rejects.toThrow("must not be empty");
    await expect(client.getQr({ text: " " })).rejects.toThrow("text must not be empty");
    await expect(client.getQr({ text: "x", margin: 9999 })).rejects.toThrow(
      "margin must be an integer"
    );
  });

  test("rejects unsupported protocols and normalizes a base path", () => {
    expect(() => new QuickChartClient({ baseUrl: "ftp://example.test" }).buildUrl("/chart")).toThrow(
      "Unsupported protocol"
    );
    const client = new QuickChartClient({ baseUrl: "https://example.test/api/v1/" });
    expect(client.buildUrl("/qr").toString()).toBe("https://example.test/api/v1/qr");
    expect(client.buildUrl("/qr", { text: "a b", empty: "" }).toString()).toBe(
      "https://example.test/api/v1/qr?text=a+b"
    );
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : image()
    );
    const client = new QuickChartClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getQr({ text: "ok" });
    expect(result.bytes.length).toBe(PNG_BYTES.length);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new QuickChartClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getChart({ chart: chartConfig }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad" }, 400));
    const client = new QuickChartClient({ fetch, maxRetries: 3 });
    await expect(client.postQr({ text: "x" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new QuickChartClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getQr({ text: "x" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(seen[0]?.get("X-Trace")).toBe("abc");
    expect(seen[0]?.get("Accept")).toContain("image/png");
  });

  test("rejects CRLF header injection", async () => {
    const client = new QuickChartClient({
      fetch: mockFetch(() => image()).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getQr({ text: "x" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_chart handler executes the SDK call and returns base64", async () => {
    const { fetch, calls } = mockFetch(() => image());
    const tools = createMcpTools(new QuickChartClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_chart");
    if (!tool) {
      throw new Error("get_chart tool missing");
    }
    const result = await tool.handler({ chart: chartConfig, width: 100 });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload.contentType).toBe("image/png");
    expect(payload.byteLength).toBe(PNG_BYTES.length);
    expect(typeof payload.base64).toBe("string");
    expect(calls).toHaveLength(1);
  });

  test("post_qr validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new QuickChartClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("post_qr", { text: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("post_qr", { text: "hi" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("post_chart handler posts the body end to end", async () => {
    const { fetch, calls } = mockFetch(() => image());
    const server = createMcpServer(new QuickChartClient({ fetch }));
    const created = await server.callTool("post_chart", {
      chart: chartConfig,
      height: 150,
      backgroundColor: "#000",
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      chart: chartConfig,
      height: 150,
      backgroundColor: "#000",
    });
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new QuickChartClient({ fetch: mockFetch(() => image()).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-quickchart.io-1.0.0-openapi");
    expect(server.version).toBe("1.0.0");
  });
});
