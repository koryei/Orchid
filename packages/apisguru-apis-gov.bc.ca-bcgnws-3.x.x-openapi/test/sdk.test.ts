import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /featureCategories",
      "GET /featureClasses",
      "GET /featureTypes",
      "GET /features/{featureId}",
      "GET /nameAuthorities",
      "GET /names/changes",
      "GET /names/decisions/recent",
      "GET /names/decisions/year",
      "GET /names/inside",
      "GET /names/near",
      "GET /names/notOfficial/search",
      "GET /names/official/search",
      "GET /names/search",
      "GET /names/{nameId}.{outputFormat}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getFeatureClasses forwards the required outputFormat", async () => {
    const payload = [{ id: 1, code: "M", name: "Mountain" }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getFeatureClasses({ outputFormat: "json" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://apps.gov.bc.ca");
    expect(url.pathname).toBe("/pub/bcgnws/featureClasses");
    expect(url.searchParams.get("outputFormat")).toBe("json");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getFeatureById interpolates and encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => new Response("<feature id=\"8879\" />", { status: 200 }));
    const client = createClient({ fetch });
    const body = await client.getFeatureById(8879);
    expect(body).toBe("<feature id=\"8879\" />");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/pub/bcgnws/features/8879");
  });

  test("searchNames forwards name text and every optional filter", async () => {
    const payload = { names: [{ nameId: 22474 }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.searchNames({
      outputFormat: "json",
      name: "Victoria*",
      exactSpelling: 1,
      featureClass: "M",
      featureCategory: "MTN",
      featureType: "MT",
      sortBy: "name",
      outputSRS: 3005,
      embed: 1,
      outputStyle: "detail",
      itemsPerPage: 50,
      startIndex: 2,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/pub/bcgnws/names/search");
    expect(url.searchParams.get("name")).toBe("Victoria*");
    expect(url.searchParams.get("exactSpelling")).toBe("1");
    expect(url.searchParams.get("featureClass")).toBe("M");
    expect(url.searchParams.get("featureCategory")).toBe("MTN");
    expect(url.searchParams.get("featureType")).toBe("MT");
    expect(url.searchParams.get("sortBy")).toBe("name");
    expect(url.searchParams.get("outputSRS")).toBe("3005");
    expect(url.searchParams.get("embed")).toBe("1");
    expect(url.searchParams.get("outputStyle")).toBe("detail");
    expect(url.searchParams.get("itemsPerPage")).toBe("50");
    expect(url.searchParams.get("startIndex")).toBe("2");
  });

  test("getNameById builds the dotted suffix path and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => new Response("{}", { status: 200 }));
    const client = new OrchidClient({ fetch, baseUrl: "https://test.apps.gov.bc.ca/pub/bcgnws/" });
    await client.getNameById(22474, "kml");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://test.apps.gov.bc.ca");
    expect(url.pathname).toBe("/pub/bcgnws/names/22474.kml");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.searchDecisionsByYear({ outputFormat: "xml", year: 2007, featureClass: undefined, sortBy: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual(["outputFormat", "year"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: 1 }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getFeatureTypes({ outputFormat: "json" })).resolves.toEqual([{ id: 1 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getNameAuthorities({ outputFormat: "json" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "missing parameter" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.searchNameChanges({ outputFormat: "json", fromDate: "2017-01-01", toDate: "2017-06-30" }))
      .rejects.toThrow("HTTP 400");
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
    await expect(client.getFeatureCategories({ outputFormat: "json" }, { signal: controller.signal }))
      .rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/featureClasses")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json([]));
    const injected = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(injected.getFeatureCategories({ outputFormat: "json" }))
      .rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("list_feature_categories handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 7, name: "Mountain" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_feature_categories");
    if (!tool) {
      throw new Error("list_feature_categories tool missing");
    }
    const result = await tool.handler({ outputFormat: "json" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":7,\"name\":\"Mountain\"}]");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("outputFormat")).toBe("json");
  });

  test("search_names_inside validates the bbox and forwards every filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ names: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("search_names_inside", { outputFormat: "json", bbox: "not-a-bbox" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("search_names_inside", {
      outputFormat: "kml",
      bbox: "-119,49,-118,50",
      itemsPerPage: 10,
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/pub/bcgnws/names/inside");
    expect(url.searchParams.get("bbox")).toBe("-119,49,-118,50");
    expect(url.searchParams.get("outputFormat")).toBe("kml");
    expect(url.searchParams.get("itemsPerPage")).toBe("10");
  });

  test("get_name handler interpolates the path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameId: 22474 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_name", { nameId: 22474, outputFormat: "html" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/pub/bcgnws/names/22474.html");
  });

  test("search_names_near reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("search_names_near", {
      outputFormat: "json",
      featurePoint: "-120,51",
      distance: "10",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
