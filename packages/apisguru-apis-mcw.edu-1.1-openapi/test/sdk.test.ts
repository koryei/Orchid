import { describe, expect, test } from "bun:test";
import {
  ALL_OPERATIONS,
  ApiError,
  RgdClient,
  SDK_ENDPOINTS,
  SDK_METHODS,
  SDK_METHOD_NAMES,
  buildUrl,
  createClient,
  getOperation,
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

describe("SDK endpoint manifest", () => {
  test("declares every operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(ALL_OPERATIONS.length);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("resolves operations by method and path", () => {
    const spec = getOperation("get", "/genes/{rgdId}");
    expect(spec?.operationId).toBe("getGeneByRgdIdUsingGET");
    expect(getOperation("POST", "/genes/{rgdId}")).toBeUndefined();
  });

  test("binds one convenience method per operationId", () => {
    const ids = new Set(ALL_OPERATIONS.map((entry) => entry.operationId));
    expect(SDK_METHOD_NAMES.length).toBe(ids.size);
    expect(new Set(SDK_METHOD_NAMES).size).toBe(SDK_METHOD_NAMES.length);
    for (const name of SDK_METHOD_NAMES) {
      expect(ids.has(name)).toBe(true);
    }
  });
});

describe("RgdClient", () => {
  test("reads a gene by RGD ID and parses JSON", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ rgdId: 6208, symbol: "Tp53" }) }]);
    const client = createClient({ baseUrl: "https://rgd.test/rgdws", fetch });
    const gene = (await client.getGeneByRgdIdUsingGET(6208)) as { symbol: string };
    expect(gene.symbol).toBe("Tp53");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://rgd.test/rgdws/genes/6208");
    expect(calls[0]?.headers.get("accept")).toBe("application/json");
  });

  test("encodes path values and rejects traversal", async () => {
    const { fetch, calls } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: "https://rgd.test/rgdws", fetch });
    await client.getGeneBySymbolUsingGET("Tp 53", 3);
    expect(calls[0]?.url).toBe("https://rgd.test/rgdws/genes/Tp%2053/3");
    expect(() => buildUrl("https://rgd.test", "/genes/{symbol}", { symbol: "../admin" })).toThrow();
  });

  test("rejects non-integer values for integer path parameters", async () => {
    const { fetch } = mockFetch([{ body: "{}" }]);
    const client = createClient({ baseUrl: "https://rgd.test/rgdws", fetch });
    await expect(client.getGeneByRgdIdUsingGET(1.5)).rejects.toThrow("must be an integer");
  });

  test("posts an annotation request body as JSON", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify([{ termAcc: "MP:0000001" }]) }]);
    const client = new RgdClient({ baseUrl: "https://rgd.test/rgdws", fetch });
    const result = await client.getAnnotationsUsingPOST({ termAcc: "MP:0000001", ids: ["1"] });
    expect(Array.isArray(result)).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ termAcc: "MP:0000001", ids: ["1"] });
  });

  test("retries 503 responses and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 503, body: "unavailable" },
      { body: JSON.stringify(["mammal", "rat"]) },
    ]);
    const client = createClient({ baseUrl: "https://rgd.test/rgdws", fetch, baseDelayMs: 1 });
    expect(await client.getGeneTypesUsingGET()).toEqual(["mammal", "rat"]);
    expect(calls.length).toBe(2);
  });

  test("honours Retry-After on 429 responses", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, headers: { "retry-after": "0" } },
      { body: JSON.stringify([{ name: "SNP" }]) },
    ]);
    const client = createClient({ baseUrl: "https://rgd.test/rgdws", fetch, baseDelayMs: 1 });
    await client.getMappedSSLPByPositionUsingGET("1", 1, 10, 360);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ message: "missing" }) }]);
    const client = createClient({ baseUrl: "https://rgd.test/rgdws", fetch, baseDelayMs: 1 });
    const failure = client.getStrainByRgdIdUsingGET(999);
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
    }
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ headers: { "X-Test": "a\r\nX-Evil: 1" } })).toThrow();
    expect(() => createClient({ headers: { "Bad Name": "value" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: "https://rgd.test/rgdws", fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getAllStrainsUsingGET()).rejects.toThrow();
  });

  test("dispatches by operationId and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch([{ body: "[]" }]);
    const client = createClient({ baseUrl: "https://rgd.test/rgdws", fetch });
    await client.callOperation("getAllStrainsUsingGET", { query: { page: 2 } });
    expect(calls[0]?.url).toBe("https://rgd.test/rgdws/strains/all?page=2");
    await expect(client.callOperation("nope")).rejects.toThrow("Unknown operationId");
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
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ rgdId: 6208, symbol: "Tp53" }) }]);
    const context = createToolContext({ baseUrl: "https://rgd.test/rgdws", fetch });
    const result = await callTool("rgd_getGeneByRgdIdUsingGET", { rgdId: 6208 }, context);
    expect(result).toEqual({ rgdId: 6208, symbol: "Tp53" });
    expect(calls[0]?.url).toBe("https://rgd.test/rgdws/genes/6208");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: "https://rgd.test/rgdws", fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("rgd_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("rgd_getGeneByRgdIdUsingGET", { rgdId: "abc" }, context)).rejects.toThrow();
    await expect(callTool("rgd_getAllStrainsUsingGET", { extra: 1 }, context)).rejects.toThrow();
  });

  test("lists tools without leaking handlers", () => {
    const listed = listTools();
    expect(listed.length).toBe(MCP_TOOLS.length);
    expect(Object.keys(listed[0] ?? {})).toEqual(["name", "description", "inputSchema"]);
  });
});
