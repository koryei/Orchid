import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  endpointKey,
  findEndpoint,
  type FetchLike,
  type HttpMethod,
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

const SLUG = "apisguru-apis-presalytics.io-ooxml-0.1.0-openapi";

describe("SDK endpoint manifest", () => {
  test("declares the document operations with unique keys", () => {
    const keys = SDK_ENDPOINTS.map((entry) => endpointKey(entry.method, entry.path));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /Themes/{id}");
    expect(keys).toContain("DELETE /Documents/{id}");
    expect(keys).toContain("POST /Documents");
    expect(keys).toContain("PUT /Charts/ChartUpdate/{id}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("every declared path starts with a slash and only uses known verbs", () => {
    const verbs = new Set<string>(["GET", "POST", "PUT", "DELETE"]);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.path.startsWith("/")).toBe(true);
      expect(verbs.has(entry.method)).toBe(true);
    }
  });

  test("findEndpoint resolves declared operations and rejects unknown ones", () => {
    expect(findEndpoint("GET", "/Documents/{id}").operationId).toBe("documents_get_id");
    expect(() => findEndpoint("POST", "/Documents/{id}")).toThrow("Unknown endpoint");
  });

  test("client exposes the endpoint manifest", () => {
    const client = new OrchidClient();
    expect(client.endpoints).toBe(SDK_ENDPOINTS);
  });
});

describe("OrchidClient", () => {
  test("calls a path-parameterised GET operation", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "abc", name: "Axes" }));
    const client = createClient({ fetch, baseUrl: "https://api.presalytics.io/ooxml-automation" });
    const result = await client.call("GET", "/Charts/Axes/{id}", { pathParams: { id: "abc" } });
    expect(result.status).toBe(200);
    expect(result.data).toEqual({ id: "abc", name: "Axes" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.presalytics.io/ooxml-automation/Charts/Axes/abc");
  });

  test("sends the bearer token and extra headers", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, token: "tkn", headers: { "X-Org": "presalytics" } });
    await client.call("GET", "/Shared/ColorTypes");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tkn");
    expect(calls[0]?.headers.get("X-Org")).toBe("presalytics");
  });

  test("forwards integer type ids and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ typeId: 3 }));
    const client = new OrchidClient({ fetch });
    await client.call("GET", "/Charts/PlotType/TypeId/{type_id}", { pathParams: { type_id: 3 } });
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/Charts/PlotType/TypeId/3")).toBe(true);

    await client.call("GET", "/Themes/Svg/{id}", {
      pathParams: { id: "11111111-1111-1111-1111-111111111111" },
      query: { use_cache: true },
    });
    const url = new URL(calls[1]?.url ?? "");
    expect(url.pathname.endsWith("/Themes/Svg/11111111-1111-1111-1111-111111111111")).toBe(true);
    expect(url.searchParams.get("use_cache")).toBe("true");
  });

  test("serialises a JSON body on PUT", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.call("PUT", "/Slides/OpenOfficeXml/{id}", {
      pathParams: { id: "doc-1" },
      body: { openOfficeXml: "<p:sld/>" },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ openOfficeXml: "<p:sld/>" }));
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.call("GET", "/Slides/{id}", { pathParams: { id: "s1" } });
    expect(result.data).toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("GET", "/Tables/{id}", { pathParams: { id: "t1" } }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("GET", "/Images/{id}", { pathParams: { id: "i1" } })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("GET", "/Groups/{id}", { pathParams: { id: "g1" } })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("returns text payloads for xml responses", async () => {
    const { fetch } = mockFetch(
      () => new Response("<svg/>", { status: 200, headers: { "Content-Type": "image/svg+xml" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.call("GET", "/Slides/Svg/{id}", { pathParams: { id: "s1" } });
    expect(result.data).toBe("<svg/>");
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
      client.call("GET", "/ShapeTrees/{id}", { pathParams: { id: "x" }, signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("blocks path traversal and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "https://api.presalytics.io/ooxml-automation" });
    expect(() => client.buildUrl("/Slides/{id}", { id: "../../etc/passwd" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/Slides/{id}", {})).toThrow("Missing path parameter");
  });

  test("rejects cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/Slides/{id}", { id: "1" })).toThrow("Unsupported protocol");
  });

  test("download returns a Blob for byte responses", async () => {
    const { fetch } = mockFetch(
      () => new Response("binary", { status: 200, headers: { "Content-Type": "application/octet-stream" } })
    );
    const client = new OrchidClient({ fetch });
    const blob = await client.download("/Documents/Download/{id}", { pathParams: { id: "d1" } });
    expect(blob.type).toBe("application/octet-stream");
    expect(await blob.text()).toBe("binary");
  });
});

describe("MCP server", () => {
  test(`exposes one tool per OpenAPI operation for ${SLUG}`, () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool metadata mirrors the SDK manifest", () => {
    const toolKeys = MCP_TOOLS.map((tool) => endpointKey(tool.method as HttpMethod, tool.path));
    const sdkKeys = SDK_ENDPOINTS.map((entry) => endpointKey(entry.method, entry.path));
    expect(toolKeys).toEqual(sdkKeys);
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "cm-1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "slides_colormaps_get_id");
    if (!tool) {
      throw new Error("slides_colormaps_get_id tool missing");
    }
    const result = await tool.handler({ id: "cm-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("\"id\":\"cm-1\"");
    expect(calls[0]?.url.endsWith("/Slides/ColorMaps/cm-1")).toBe(true);
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("themes_fonts_get_id", { id: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("themes_fonts_get_id", { id: "f1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("type id tools accept integers only", async () => {
    const { fetch, calls } = mockFetch(() => json({ typeId: 7 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const rejected = await server.callTool("shared_colortypes_typeid_get_type_id", { type_id: "seven" });
    expect(rejected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const accepted = await server.callTool("shared_colortypes_typeid_get_type_id", { type_id: 7 });
    expect(accepted.isError).toBeUndefined();
    expect(calls[0]?.url.endsWith("/Shared/ColorTypes/TypeId/7")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
