import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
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

const SANDBOX = "https://sandbox.gwells.test/api/v1/";

describe("SDK endpoint manifest", () => {
  test("declares 24 unique operations with no duplicates", () => {
    expect(SDK_ENDPOINTS.length).toBe(24);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(24);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.method === "GET")).toBe(true);
  });
});

describe("GwellsClient", () => {
  test("lists aquifer demand codes with pagination query parameters", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ count: 1, results: [{ code: "H", description: "High" }] }) },
    ]);
    const client = createClient({ baseUrl: SANDBOX, fetch });
    const page = await client.listAquiferDemandCodes({ limit: 10, offset: 5 });
    expect(page.count).toBe(1);
    expect(page.results[0]?.code).toBe("H");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/api/v1/aquifer-codes/demand/");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("5");
  });

  test("reads a well by tag number and encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ well_tag_number: 12345, owner_full_name: "Ada" }) },
    ]);
    const client = createClient({ baseUrl: SANDBOX, fetch });
    const well = await client.getWell(12345);
    expect(well.well_tag_number).toBe(12345);
    expect(well.owner_full_name).toBe("Ada");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/wells/12345");
  });

  test("lists files for an aquifer as a structured file list", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ public: [{ name: "a.pdf", url: "https://files.test/a.pdf" }], private: [] }) },
    ]);
    const client = createClient({ baseUrl: SANDBOX, fetch });
    const files = await client.listAquiferFiles("42");
    expect(files.public?.[0]?.name).toBe("a.pdf");
    expect(files.private).toEqual([]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/aquifers/42/files");
  });

  test("rejects path traversal and CRLF header injection", () => {
    expect(() => buildUrl(SANDBOX, "/wells/{tag}/files", { tag: "../../admin" })).toThrow();
    expect(() => createClient({ token: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
  });

  test("sends the bearer token when configured", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify([]) }]);
    const client = createClient({ baseUrl: SANDBOX, fetch, token: "jwt-token" });
    await client.listSurveys();
    expect(calls[0]?.headers.get("authorization")).toBe("Bearer jwt-token");
    expect(calls[0]?.headers.get("accept")).toBe("application/json");
  });

  test("retries a 503 response and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 503, body: "unavailable" },
      { body: JSON.stringify([{ owner_full_name: "Ada", well_tag_number: 1 }]) },
    ]);
    const client = createClient({ baseUrl: SANDBOX, fetch, baseDelayMs: 1 });
    const tags = await client.searchWellTags();
    expect(tags.length).toBe(1);
    expect(calls.length).toBe(2);
  });

  test("honours Retry-After on a 429 response", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, headers: { "retry-after": "0" }, body: "slow down" },
      { body: JSON.stringify({ count: 0, results: [] }) },
    ]);
    const client = createClient({ baseUrl: SANDBOX, fetch, baseDelayMs: 1 });
    const page = await client.listWells();
    expect(page.count).toBe(0);
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 404, body: JSON.stringify({ detail: "Not found." }) }]);
    const client = createClient({ baseUrl: SANDBOX, fetch, baseDelayMs: 1 });
    const failure = client.getAquifer(999);
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(404);
      expect((error as ApiError).body).toEqual({ detail: "Not found." });
    }
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: SANDBOX, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getConfig()).rejects.toThrow();
  });

  test("returns undefined for an empty successful response body", async () => {
    const { fetch } = mockFetch([{ status: 200, body: "" }]);
    const client = createClient({ baseUrl: SANDBOX, fetch });
    expect(await client.getKeycloakConfig()).toBeUndefined();
  });
});

describe("MCP server tools", () => {
  test("exposes one tool per endpoint with strict schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      const listed = listTools().find((entry) => entry.name === tool.name);
      expect(listed?.description.length).toBeGreaterThan(0);
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(covered.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ aquifer_id: 7, aquifer_name: "Langley" }) }]);
    const context = createToolContext({ baseUrl: SANDBOX, fetch });
    const result = await callTool("gwells_aquifers_read", { aquiferId: 7 }, context);
    expect(result).toEqual({ aquifer_id: 7, aquifer_name: "Langley" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/aquifers/7/");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: SANDBOX, fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("gwells_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("gwells_aquifers_read", { aquiferId: -1 }, context)).rejects.toThrow();
    await expect(callTool("gwells_config_list", { extra: 1 }, context)).rejects.toThrow();
  });

  test("searches wells by tag through the tool registry", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify([{ owner_full_name: "Ada", well_tag_number: 55 }]) },
    ]);
    const context = createToolContext({ baseUrl: SANDBOX, fetch });
    const result = (await callTool("gwells_wells_tags_list", { search: "Ada" }, context)) as WellTagResult[];
    expect(result[0]?.well_tag_number).toBe(55);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/wells/tags/");
    expect(url.searchParams.get("search")).toBe("Ada");
  });
});

interface WellTagResult {
  readonly owner_full_name: string;
  readonly well_tag_number?: number;
}
