import { describe, expect, test } from "bun:test";
import { ApiError, GeorgClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: unknown;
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
      body: init?.body,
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /autocomplete",
      "GET /coordinates",
      "GET /reverse",
      "GET /search",
      "POST /upload",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("GeorgClient", () => {
  test("search forwards every query parameter to /search", async () => {
    const payload = { localities: [{ name: "Stockholm" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new GeorgClient({ fetch });
    const result = await client.search({
      text: "Stockholm",
      sources: "taxon,signal",
      layers: "locality",
      countryCode: "SE",
      size: 5,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://georg.nrm.se");
    expect(url.pathname).toBe("/api/search");
    expect(url.searchParams.get("text")).toBe("Stockholm");
    expect(url.searchParams.get("sources")).toBe("taxon,signal");
    expect(url.searchParams.get("layers")).toBe("locality");
    expect(url.searchParams.get("countryCode")).toBe("SE");
    expect(url.searchParams.get("size")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("autocomplete hits /autocomplete and omits absent parameters", async () => {
    const { fetch, calls } = mockFetch(() => json("[]"));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.autocomplete({ text: "Upp" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/autocomplete");
    expect(url.searchParams.get("text")).toBe("Upp");
    expect(url.searchParams.get("size")).toBeNull();
    expect(url.searchParams.get("layers")).toBeNull();
  });

  test("searchCoordinates and reverseGeocode map to their paths", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GeorgClient({ fetch });
    await client.searchCoordinates({ coordinates: "18.07,59.33" });
    await client.reverseGeocode({ lat: 59.33, lng: 18.07 });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/coordinates");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("coordinates")).toBe("18.07,59.33");
    const reverse = new URL(calls[1]?.url ?? "");
    expect(reverse.pathname).toBe("/api/reverse");
    expect(reverse.searchParams.get("lat")).toBe("59.33");
    expect(reverse.searchParams.get("lng")).toBe("18.07");
  });

  test("uploadFile posts multipart form data with the type query parameter", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new GeorgClient({ fetch });
    const result = await client.uploadFile({
      type: "csv",
      file: new Blob(["Id,SourceLocality\n1,Stockholm\n"], { type: "text/csv" }),
      fileName: "batch.csv",
    });
    expect(result).toBeNull();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/upload");
    expect(url.searchParams.get("type")).toBe("csv");
    expect(calls[0]?.method).toBe("POST");
    const body = calls[0]?.body;
    expect(body instanceof FormData).toBe(true);
    if (body instanceof FormData) {
      const part = body.get("file");
      expect(part instanceof Blob).toBe(true);
      if (part instanceof Blob) {
        expect(await part.text()).toContain("SourceLocality");
      }
    }
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new GeorgClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.search({ text: "a" })).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 502 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad gateway" }, 502));
    const client = new GeorgClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.reverseGeocode({ lat: 1, lng: 2 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toEqual({ message: "bad gateway" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new GeorgClient({ fetch, maxRetries: 3 });
    await expect(client.search()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new GeorgClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.search({ text: "x" }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal", () => {
    const client = new GeorgClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/search")).toThrow("Unsupported protocol");
    const safe = new GeorgClient();
    expect(() => safe.buildUrl("/../admin")).toThrow("Path traversal is not allowed");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new GeorgClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.search()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /autocomplete",
      "GET /coordinates",
      "GET /reverse",
      "GET /search",
      "POST /upload",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ name: "Uppsala" }]));
    const tools = createMcpTools(new GeorgClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search");
    if (!tool) {
      throw new Error("search tool missing");
    }
    const result = await tool.handler({ text: "Uppsala" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"name\":\"Uppsala\"}]");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new GeorgClient({ fetch }));
    const invalid = await server.callTool("reverse_geocode", { lat: 200 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("reverse_geocode", { lat: 59, lng: 18 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("upload tool converts CSV text into a multipart part", async () => {
    const { fetch, calls } = mockFetch(() => new Response("ok", { status: 200 }));
    const server = createMcpServer(new GeorgClient({ fetch }));
    const result = await server.callTool("upload_file", {
      type: "csv",
      csv: "Id,SourceLocality\n1,Stockholm\n",
      fileName: "rows.csv",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
    const body = calls[0]?.body;
    expect(body instanceof FormData).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new GeorgClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
