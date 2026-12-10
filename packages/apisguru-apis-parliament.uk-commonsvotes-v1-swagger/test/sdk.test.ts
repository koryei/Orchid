import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CommonsVotesClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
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
    expect(SDK_ENDPOINTS).toHaveLength(5);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(5);
    expect(keys).toContain("GET /data/division/{divisionId}.{format}");
    expect(keys).toContain("GET /data/divisions.{format}/groupedbyparty");
    expect(keys).toContain("GET /data/divisions.{format}/membervoting");
    expect(keys).toContain("GET /data/divisions.{format}/search");
    expect(keys).toContain("GET /data/divisions.{format}/searchTotalResults");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("fillPath substitutes placeholders and rejects missing parameters", () => {
    expect(fillPath("/data/division/{divisionId}.{format}", { divisionId: 42, format: "json" })).toBe(
      "/data/division/42.json"
    );
    expect(fillPath("/data/divisions.{format}/search", { format: "xml" })).toBe(
      "/data/divisions.xml/search"
    );
    expect(() => fillPath("/data/division/{divisionId}.{format}", { format: "json" })).toThrow(
      "Missing path parameter: divisionId"
    );
  });
});

describe("CommonsVotesClient", () => {
  test("getDivisionById builds the path with id and format", async () => {
    const payload = { DivisionId: 7, Title: "Second reading" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new CommonsVotesClient({ fetch });
    await expect(client.getDivisionById({ divisionId: 7, format: "json" })).resolves.toEqual(
      payload
    );
    expect(calls[0]?.url).toBe("https://commonsvotes-api.parliament.uk/data/division/7.json");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("searchDivisions prefixes query parameter names and forwards paging", async () => {
    const result = [{ DivisionId: 1, Title: "Budget" }];
    const { fetch, calls } = mockFetch(() => json(result));
    const client = createClient({ fetch });
    await expect(
      client.searchDivisions({
        format: "json",
        queryParameters: { searchTerm: "budget", skip: 5, take: 10, memberId: 3 },
      })
    ).resolves.toEqual(result);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/data/divisions.json/search");
    expect(url.searchParams.get("queryParameters.searchTerm")).toBe("budget");
    expect(url.searchParams.get("queryParameters.skip")).toBe("5");
    expect(url.searchParams.get("queryParameters.take")).toBe("10");
    expect(url.searchParams.get("queryParameters.memberId")).toBe("3");
  });

  test("getVotingRecordsForMember omits undefined parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ MemberId: 9, MemberVotedAye: true }]));
    const client = new CommonsVotesClient({ fetch });
    const records = await client.getVotingRecordsForMember({
      format: "xml",
      queryParameters: { memberId: 9, includeWhenMemberWasTeller: false },
    });
    expect(records).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/data/divisions.xml/membervoting");
    expect(url.searchParams.get("queryParameters.memberId")).toBe("9");
    expect(url.searchParams.get("queryParameters.includeWhenMemberWasTeller")).toBe("false");
    expect(url.searchParams.has("queryParameters.skip")).toBe(false);
  });

  test("searchTotalResults returns the numeric count", async () => {
    const { fetch } = mockFetch(() => json(128));
    const client = new CommonsVotesClient({ fetch });
    await expect(
      client.searchTotalResults({ format: "json", queryParameters: { startDate: "2024-01-01" } })
    ).resolves.toBe(128);
  });

  test("getDivisionsGroupsByParty requests the grouped path", async () => {
    const payload = [{ DivisionId: 3, Ayes: [{ PartyName: "Labour", VoteCount: 20 }] }];
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new CommonsVotesClient({ fetch });
    await expect(
      client.getDivisionsGroupsByParty({ format: "json", queryParameters: { divisionNumber: 12 } })
    ).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/data/divisions.json/groupedbyparty");
    expect(url.searchParams.get("queryParameters.divisionNumber")).toBe("12");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const retryPayload = [{ DivisionId: 1 }, { DivisionId: 2 }];
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(retryPayload)
    );
    const client = new CommonsVotesClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.searchDivisions({ format: "json" })).resolves.toEqual(retryPayload);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for non-retryable failures without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new CommonsVotesClient({ fetch, maxRetries: 3 });
    const error = await client
      .getDivisionById({ divisionId: 999, format: "json" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON and unsafe base URLs", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CommonsVotesClient({ fetch, maxRetries: 0 });
    await expect(client.searchDivisions({ format: "json" })).rejects.toThrow(
      "Malformed JSON response"
    );
    expect(() => new CommonsVotesClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CommonsVotesClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.searchDivisions({ format: "json", signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new CommonsVotesClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.searchDivisions({ format: "json" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(5);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(5);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("tool names are unique and every operationId is represented", () => {
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(5);
    expect(MCP_TOOLS.map((t) => t.operationId)).toContain("Divisions_SearchTotalResults");
    expect(MCP_TOOLS.map((t) => t.operationId)).toContain("Divisions_GetDivisionById");
  });

  test("search_divisions handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ DivisionId: 5 }]));
    const tools = createMcpTools(new CommonsVotesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_divisions");
    if (!tool) {
      throw new Error("search_divisions tool missing");
    }
    const result = await tool.handler({ format: "json", searchTerm: "war", take: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"DivisionId":5}]');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/data/divisions.json/search");
    expect(url.searchParams.get("queryParameters.searchTerm")).toBe("war");
    expect(url.searchParams.get("queryParameters.take")).toBe("2");
  });

  test("get_division_by_id validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new CommonsVotesClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_division_by_id", { format: "json" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_division_by_id", { divisionId: 1, format: "json" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(
      new CommonsVotesClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
    expect(server.name).toBe("apisguru-apis-parliament.uk-commonsvotes-v1-swagger");
  });
});
