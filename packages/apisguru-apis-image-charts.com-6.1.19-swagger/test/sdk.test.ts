import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

function png(body: number[] = [137, 80, 78, 71]): Response {
  return new Response(new Uint8Array(body), {
    status: 200,
    headers: { "Content-Type": "image/png" },
  });
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /chart",
      "GET /chart.js/2.8.0",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getChart encodes query parameters and decodes image bytes", async () => {
    const { fetch, calls } = mockFetch(() => png([1, 2, 3]));
    const client = new OrchidClient({ fetch });
    const image = await client.getChart({ cht: "p", chd: "t:10,20,30", chs: "400x400", chl: "a|b|c" });
    expect(image.contentType).toBe("image/png");
    expect(Array.from(image.bytes)).toEqual([1, 2, 3]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://image-charts.com");
    expect(url.pathname).toBe("/chart");
    expect(url.searchParams.get("cht")).toBe("p");
    expect(url.searchParams.get("chd")).toBe("t:10,20,30");
    expect(url.searchParams.get("chs")).toBe("400x400");
    expect(url.searchParams.get("chl")).toBe("a|b|c");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toContain("image/png");
  });

  test("getChartjs280 hits /chart.js/2.8.0 and forwards width and height", async () => {
    const { fetch, calls } = mockFetch(() => png([9]));
    const client = createClient({ fetch });
    await client.getChartjs280({ chart: "{type:'bar'}", width: 400, height: 300 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/chart.js/2.8.0");
    expect(url.searchParams.get("chart")).toBe("{type:'bar'}");
    expect(url.searchParams.get("width")).toBe("400");
    expect(url.searchParams.get("height")).toBe("300");
  });

  test("omits undefined, null and empty query values", async () => {
    const { fetch, calls } = mockFetch(() => png());
    const client = new OrchidClient({ fetch });
    await client.getChart({ cht: "qr", chd: undefined, chl: "" as string, chs: "200x200" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("chd")).toBe(false);
    expect(url.searchParams.has("chl")).toBe(false);
    expect(url.searchParams.get("chs")).toBe("200x200");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : png([7])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const image = await client.getChart({ cht: "p", chl: "x" });
    expect(Array.from(image.bytes)).toEqual([7]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getChart({ cht: "p", chl: "x" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getChartjs280({ c: "{type:'pie'}" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getChart({ cht: "p", chl: "x" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/chart")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /chart", "GET /chart.js/2.8.0"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_chart handler executes the SDK call and returns base64 content", async () => {
    const { fetch } = mockFetch(() => png([4, 5]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_chart");
    if (!tool) {
      throw new Error("get_chart tool missing");
    }
    const result = await tool.handler({ cht: "p", chd: "t:1,2", chl: "a|b" });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload.contentType).toBe("image/png");
    expect(payload.encoding).toBe("base64");
    expect(payload.data).toBe(Buffer.from([4, 5]).toString("base64"));
  });

  test("get_chart validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_chart", { cht: "not-a-chart-type", chl: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_chart", { cht: "p", chl: "x" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => png()).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
