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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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
  test("covers all 19 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(19);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.method === "GET")).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.path)).toContain("/api/v1/Rss/Bills/{id}.rss");
  });
});

describe("OrchidClient", () => {
  test("bill hits the templated path and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ billId: 42, shortTitle: "Education Bill" }));
    const bill = await new OrchidClient({ fetch }).bill(42);
    expect(bill.billId).toBe(42);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://bills-api.parliament.uk/api/v1/Bills/42");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("bills serialises every query filter, repeating array parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [], itemsPerPage: 0, totalResults: 0 }));
    const client = createClient({ fetch });
    await client.bills({
      searchTerm: "data",
      session: 37,
      currentHouse: "Commons",
      originatingHouse: "Lords",
      memberId: 7,
      departmentId: 3,
      billStage: [10, 11],
      billStagesExcluded: [12],
      isDefeated: false,
      isWithdrawn: true,
      billType: [1],
      sortOrder: "TitleAscending",
      billIds: [5, 6, 7],
      skip: 10,
      take: 25,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/Bills");
    expect(url.searchParams.getAll("BillStage")).toEqual(["10", "11"]);
    expect(url.searchParams.getAll("BillIds")).toEqual(["5", "6", "7"]);
    expect(url.searchParams.getAll("BillStagesExcluded")).toEqual(["12"]);
    expect(url.searchParams.getAll("BillType")).toEqual(["1"]);
    expect(url.searchParams.get("SearchTerm")).toBe("data");
    expect(url.searchParams.get("Session")).toBe("37");
    expect(url.searchParams.get("CurrentHouse")).toBe("Commons");
    expect(url.searchParams.get("OriginatingHouse")).toBe("Lords");
    expect(url.searchParams.get("MemberId")).toBe("7");
    expect(url.searchParams.get("DepartmentId")).toBe("3");
    expect(url.searchParams.get("IsDefeated")).toBe("false");
    expect(url.searchParams.get("IsWithdrawn")).toBe("true");
    expect(url.searchParams.get("SortOrder")).toBe("TitleAscending");
    expect(url.searchParams.get("Skip")).toBe("10");
    expect(url.searchParams.get("Take")).toBe("25");
  });

  test("omits unset query parameters and escapes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ billStageId: 1 }));
    const client = new OrchidClient({ fetch });
    await client.stagePublications(9, 3);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/Bills/9/Stages/3/Publications");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("RSS and download endpoints return raw text", async () => {
    const { fetch } = mockFetch(
      () => new Response("<rss><channel /></rss>", { status: 200, headers: { "Content-Type": "application/xml" } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.allBillsRss()).resolves.toBe("<rss><channel /></rss>");
    await expect(client.billRss(12)).resolves.toBe("<rss><channel /></rss>");
    await expect(client.downloadDocument(1, 2)).resolves.toBe("<rss><channel /></rss>");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ title: "slow down" }, 429, { "Retry-After": "0" })
        : json({ items: [{ id: 1, name: "First reading" }], itemsPerPage: 1, totalResults: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const page = await client.stages();
    expect(page.totalResults).toBe(1);
    expect(page.items?.[0]?.name).toBe("First reading");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.bill(3).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ title: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ title: "Not Found", status: 404 }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.bill(999)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.sittings()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.publicationTypes({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP base URLs and traversal paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/v1/Bills")).toThrow("Unsupported protocol");
    expect(() => client.buildUrl("/api/../secret")).toThrow("Unsafe request path");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(19);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_bill handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ billId: 8, shortTitle: "Finance Bill" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_bill");
    if (!tool) {
      throw new Error("get_bill tool missing");
    }
    const result = await tool.handler({ billId: 8 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"billId\":8,\"shortTitle\":\"Finance Bill\"}");
    expect(calls[0]?.url).toBe("https://bills-api.parliament.uk/api/v1/Bills/8");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ title: "Bad Request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_bill", { billId: -1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_bill", { billId: 4 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
    expect(server.name).toBe("apisguru-apis-parliament.uk-bills-v1-openapi");
  });
});
