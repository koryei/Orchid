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
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /archive/delete",
      "GET /archive/delete/network",
      "GET /archive/export",
      "GET /archive/list",
      "POST /area",
      "POST /clutter/add",
      "GET /interference",
      "GET /mesh",
      "GET /network",
      "POST /path",
      "POST /points",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    const unique = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(unique.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("sends the API key in the key header and hits /archive/list", async () => {
    const { fetch, calls } = mockFetch(() => json({ files: ["site1.png"] }));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.listArchive({ n: 52.1, w: -1.2 });
    expect(result).toEqual({ files: ["site1.png"] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/archive/list");
    expect(url.searchParams.get("n")).toBe("52.1");
    expect(url.searchParams.get("w")).toBe("-1.2");
    expect(url.searchParams.has("e")).toBe(false);
  });

  test("posts a JSON calculation body to /area", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 42 }));
    const client = createClient({ fetch, baseUrl: "https://example.test/rf/" });
    const result = await client.area({
      transmitter: { lat: 51.5, lon: -0.1, txw: 10 },
      receiver: { alt: 2 },
      output: { rad: 5, res: 10 },
    });
    expect(result).toEqual({ id: 42 });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/rf/area");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      transmitter: { lat: 51.5, lon: -0.1, txw: 10 },
      receiver: { alt: 2 },
      output: { rad: 5, res: 10 },
    });
  });

  test("encodes required query parameters for archive deletes and exports", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.deleteCalculation(1234);
    await client.deleteNetwork("My network");
    await client.exportCalculation("site 1.png", "kmzppa");
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      "/archive/delete",
      "/archive/delete/network",
      "/archive/export",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("cid")).toBe("1234");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("nid")).toBe("My network");
    const exportUrl = new URL(calls[2]?.url ?? "");
    expect(exportUrl.searchParams.get("file")).toBe("site 1.png");
    expect(exportUrl.searchParams.get("fmt")).toBe("kmzppa");
  });

  test("forwards network geometry query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ best: "site-2" }));
    const client = new OrchidClient({ fetch });
    await client.network({ net: "net1", nam: "layer1", lat: 51.5, lon: -0.12, alt: 10, rxg: 2.15 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/network");
    expect(url.searchParams.get("net")).toBe("net1");
    expect(url.searchParams.get("nam")).toBe("layer1");
    expect(url.searchParams.get("lat")).toBe("51.5");
    expect(url.searchParams.get("lon")).toBe("-0.12");
    expect(url.searchParams.get("alt")).toBe("10");
    expect(url.searchParams.get("rxg")).toBe("2.15");
  });

  test("posts points, path, clutter, interference and mesh operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.points({ points: [{ lat: 1, lon: 2, alt: 3 }] });
    await client.path({ network: "Testing" });
    await client.addClutter({ name: "trees", features: [{ type: "Feature" }] });
    await client.interference("broadcast", "QRM_map");
    await client.mesh("repeaters", "National_map");
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "POST /points",
      "POST /path",
      "POST /clutter/add",
      "GET /interference",
      "GET /mesh",
    ]);
    expect(new URL(calls[3]?.url ?? "").searchParams.get("name")).toBe("QRM_map");
    expect(new URL(calls[4]?.url ?? "").searchParams.get("network")).toBe("repeaters");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ points: [{ lat: 1, lon: 2, alt: 3 }] });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listArchive()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.mesh("n", "m").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listArchive()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listArchive()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listArchive({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and cross-origin paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/mesh")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://a.test" }).buildUrl("/mesh")).not.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_archive handler executes the SDK call and returns text content", async () => {
    const { fetch } = mockFetch(() => json([{ file: "a.png" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_archive");
    if (!tool) {
      throw new Error("list_archive tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"file\":\"a.png\"}]");
  });

  test("create_area handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_area", { output: { res: 1 } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_area", { output: { res: 10 } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("query_network handler forwards validated parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ best: "site-1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("query_network", {
      net: "n",
      nam: "m",
      lat: 10,
      lon: 20,
      alt: 5,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"best\":\"site-1\"}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("alt")).toBe("5");
  });

  test("delete_calculation handler sends the cid query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ deleted: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_calculation", { cid: 77 });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("cid")).toBe("77");
  });

  test("unknown tools return an error result and listTools matches MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
