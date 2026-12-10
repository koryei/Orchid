import { describe, expect, test } from "bun:test";
import {
  ApiError,
  COLOR_LISTS,
  ColorPizzaClient,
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

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const sampleColors = {
  paletteTitle: "Default",
  colors: [
    { hex: "#ff0000", name: "Red", rgb: { r: 255, g: 0, b: 0 }, hsl: { h: 0, s: 100, l: 50 } },
    { hex: "#00ff00", name: "Green", rgb: { r: 0, g: 255, b: 0 }, hsl: { h: 120, s: 100, l: 50 } },
  ],
};

const sampleLists = {
  listDescriptions: {
    default: { key: "default", title: "Default", colorCount: 30_000 },
    xkcd: { key: "xkcd", title: "xkcd", colorCount: 949 },
  },
  localAvailableColorNameLists: ["default", "xkcd"],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /",
      "GET /lists/",
      "GET /names/",
      "GET /swatch/",
    ]);
    expect(
      SDK_ENDPOINTS.every((entry) => entry.method === "GET" && entry.operationId.length > 0)
    ).toBe(true);
  });

  test("exposes the color list enum from the spec", () => {
    expect(COLOR_LISTS).toHaveLength(21);
    expect(COLOR_LISTS).toContain("default");
    expect(COLOR_LISTS).toContain("xkcd");
  });
});

describe("ColorPizzaClient", () => {
  test("getColors hits / and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleColors));
    const client = new ColorPizzaClient({ fetch });
    const result = await client.getColors({ values: "ff0000,00ff00", noduplicates: true });
    expect(result.colors).toHaveLength(2);
    expect(result.paletteTitle).toBe("Default");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.color.pizza");
    expect(url.pathname).toBe("/v1/");
    expect(url.searchParams.get("values")).toBe("ff0000,00ff00");
    expect(url.searchParams.get("noduplicates")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getLists decodes list descriptions", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleLists));
    const client = createClient({ fetch });
    const lists = await client.getLists();
    expect(lists.listDescriptions.xkcd?.colorCount).toBe(949);
    expect(lists.localAvailableColorNameLists).toEqual(["default", "xkcd"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/lists/");
  });

  test("getByName requires a name and forwards the list filter", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleColors));
    const client = new ColorPizzaClient({ fetch });
    const result = await client.getByName({ name: "red", list: "xkcd" });
    expect(result.colors[0]?.name).toBe("Red");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/names/");
    expect(url.searchParams.get("name")).toBe("red");
    expect(url.searchParams.get("list")).toBe("xkcd");
  });

  test("getSwatch requests and returns SVG markup", async () => {
    const svg = "<svg xmlns=\"http://www.w3.org/2000/svg\"><rect fill=\"#ff0000\"/></svg>";
    const { fetch, calls } = mockFetch(
      () => new Response(svg, { status: 200, headers: { "Content-Type": "image/svg+xml" } })
    );
    const client = new ColorPizzaClient({ fetch });
    const result = await client.getSwatch({ color: "ff0000", name: "Red" });
    expect(result).toBe(svg);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/swatch/");
    expect(url.searchParams.get("color")).toBe("ff0000");
    expect(url.searchParams.get("name")).toBe("Red");
    expect(calls[0]?.headers.get("Accept")).toBe("image/svg+xml");
  });

  test("rejects unsafe path parameters and foreign protocols", () => {
    const client = new ColorPizzaClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/{name}/", { name: "../secret" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/{name}/", {})).toThrow("Missing required path parameter");
    expect(() => new ColorPizzaClient({ baseUrl: "ftp://example.test" }).buildUrl("/")).toThrow(
      "Unsupported protocol"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleLists)
    );
    const client = new ColorPizzaClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const lists = await client.getLists();
    expect(lists.listDescriptions.default?.key).toBe("default");
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with the parsed error body when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "down", status: "503" }, 503)
    );
    const client = new ColorPizzaClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getColors().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down", status: "503" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "NOT FOUND" }, 404));
    const client = new ColorPizzaClient({ fetch, maxRetries: 3 });
    await expect(client.getByName({ name: "zzz" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ColorPizzaClient({ fetch, maxRetries: 0 });
    await expect(client.getLists()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers, aborts via caller signal and blocks CRLF injection", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new ColorPizzaClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getLists({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");

    const injected = new ColorPizzaClient({
      fetch: mockFetch(() => json(sampleLists)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.getLists()).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("get_lists handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(sampleLists));
    const tools = createMcpTools(new ColorPizzaClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_lists");
    if (!tool) {
      throw new Error("get_lists tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(sampleLists));
  });

  test("get_swatch validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new ColorPizzaClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_swatch", { color: "not-a-hex" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("get_swatch", { color: "ff0000" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get_colors_by_name rejects short names and executes valid ones", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleColors));
    const server = createMcpServer(new ColorPizzaClient({ fetch }));
    const tooShort = await server.callTool("get_colors_by_name", { name: "re" });
    expect(tooShort.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("get_colors_by_name", { name: "red", list: "default" });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}").colors).toHaveLength(2);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new ColorPizzaClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-color.pizza-1.0.0-openapi");
    expect(server.version).toBe("1.0.0");
  });
});
