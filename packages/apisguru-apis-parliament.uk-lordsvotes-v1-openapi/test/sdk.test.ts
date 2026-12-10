import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LordsVotesClient,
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

const division = {
  divisionId: 42,
  number: 3,
  date: "2024-01-15T16:00:00Z",
  title: "Finance Bill",
  contents: [{ memberId: 1, name: "Lord A", party: "Labour" }],
  notContents: [{ memberId: 2, name: "Lord B", party: "Conservative" }],
  memberContentCount: 1,
  memberNotContentCount: 1,
  authoritativeContentCount: 1,
  authoritativeNotContentCount: 1,
  divisionHadTellers: false,
  isWhipped: true,
  isGovernmentContent: true,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /data/Divisions/groupedbyparty",
      "GET /data/Divisions/membervoting",
      "GET /data/Divisions/search",
      "GET /data/Divisions/searchTotalResults",
      "GET /data/Divisions/{divisionId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("LordsVotesClient", () => {
  test("getDivision encodes the path id and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => json(division));
    const client = new LordsVotesClient({ fetch });
    const result = await client.getDivision(42);
    expect(result.divisionId).toBe(42);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://lordsvotes-api.parliament.uk/data/Divisions/42");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDivision rejects invalid ids without calling the network", async () => {
    const { fetch, calls } = mockFetch(() => json(division));
    const client = new LordsVotesClient({ fetch });
    await expect(client.getDivision(-1)).rejects.toThrow("Invalid divisionId");
    await expect(client.getDivision(1.5)).rejects.toThrow("Invalid divisionId");
    expect(calls).toHaveLength(0);
  });

  test("searchDivisions forwards every filter and paging parameter", async () => {
    const { fetch, calls } = mockFetch(() => json([division]));
    const client = createClient({ fetch });
    const result = await client.searchDivisions({
      searchTerm: "finance",
      memberId: 7,
      includeWhenMemberWasTeller: true,
      startDate: "2020-01-01",
      endDate: "2024-01-01",
      divisionNumber: 12,
      totalVotesCastComparator: "GreaterThan",
      totalVotesCastValueToCompare: 100,
      majorityComparator: "LessThanOrEqualTo",
      majorityValueToCompare: 5,
      skip: 25,
      take: 50,
    });
    expect(result).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/data/Divisions/search");
    expect(url.searchParams.get("SearchTerm")).toBe("finance");
    expect(url.searchParams.get("MemberId")).toBe("7");
    expect(url.searchParams.get("IncludeWhenMemberWasTeller")).toBe("true");
    expect(url.searchParams.get("StartDate")).toBe("2020-01-01");
    expect(url.searchParams.get("EndDate")).toBe("2024-01-01");
    expect(url.searchParams.get("DivisionNumber")).toBe("12");
    expect(url.searchParams.get("TotalVotesCast.Comparator")).toBe("GreaterThan");
    expect(url.searchParams.get("TotalVotesCast.ValueToCompare")).toBe("100");
    expect(url.searchParams.get("Majority.Comparator")).toBe("LessThanOrEqualTo");
    expect(url.searchParams.get("Majority.ValueToCompare")).toBe("5");
    expect(url.searchParams.get("skip")).toBe("25");
    expect(url.searchParams.get("take")).toBe("50");
  });

  test("omits unset optional query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new LordsVotesClient({ fetch });
    await client.searchDivisions();
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("searchTotalResults decodes a bare integer", async () => {
    const { fetch } = mockFetch(() => json(1234));
    const client = new LordsVotesClient({ fetch });
    await expect(client.searchTotalResults({ searchTerm: "finance" })).resolves.toBe(1234);
  });

  test("groupedByParty and memberVoting hit their own paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("groupedbyparty")
        ? json([{ divisionId: 1, contentCount: 2, notContentCount: 3 }])
        : json([{ memberId: 9, memberWasContent: true, memberWasTeller: false }])
    );
    const client = new LordsVotesClient({ fetch });
    const grouped = await client.groupedByParty({ searchTerm: "a" });
    const voting = await client.memberVoting({ memberId: 9, take: 5 });
    expect(grouped[0]?.contentCount).toBe(2);
    expect(voting[0]?.memberWasContent).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/data/Divisions/groupedbyparty");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/data/Divisions/membervoting");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("MemberId")).toBe("9");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("take")).toBe("5");
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(division)
    );
    const client = new LordsVotesClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDivision(42)).resolves.toMatchObject({ divisionId: 42 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new LordsVotesClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchDivisions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new LordsVotesClient({ fetch, maxRetries: 3 });
    await expect(client.getDivision(42)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new LordsVotesClient({ fetch, maxRetries: 0 });
    await expect(client.searchTotalResults()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new LordsVotesClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.searchDivisions({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new LordsVotesClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/data/Divisions/search")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json([]));
    const injectable = new LordsVotesClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(injectable.searchDivisions()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /data/Divisions/groupedbyparty",
      "GET /data/Divisions/membervoting",
      "GET /data/Divisions/search",
      "GET /data/Divisions/searchTotalResults",
      "GET /data/Divisions/{divisionId}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_division handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(division));
    const tools = createMcpTools(new LordsVotesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_division");
    if (!tool) {
      throw new Error("get_division tool missing");
    }
    const result = await tool.handler({ divisionId: 42 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").divisionId).toBe(42);
  });

  test("member_voting requires a memberId", async () => {
    const { fetch } = mockFetch(() => json([]));
    const server = createMcpServer(new LordsVotesClient({ fetch }));
    const invalid = await server.callTool("member_voting", { take: 10 });
    expect(invalid.isError).toBe(true);
    const valid = await server.callTool("member_voting", { memberId: 9 });
    expect(valid.isError).toBeUndefined();
    expect(valid.content[0]?.text).toBe("[]");
  });

  test("HTTP failures are reported as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new LordsVotesClient({ fetch }));
    const failure = await server.callTool("search_divisions", { searchTerm: "x" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new LordsVotesClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
