import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PropertyMortgageResults,
  type ReceivershipCaseResults,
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

const baseParams = {
  shortName: "acme",
  branchID: "42",
  startDate: "2024-01-01T00:00:00Z",
  offset: 0,
  count: 50,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v3/reporting/{shortName}/mortgagesbycreateddate",
      "GET /v3/reporting/{shortName}/mortgagesbyupdateddate",
      "GET /v3/reporting/{shortName}/repossesionsbycreateddate",
      "GET /v3/reporting/{shortName}/repossesionsbyupdateddate",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.method === "GET" && e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("mortgagesByCreatedDate encodes path and query parameters", async () => {
    const payload: PropertyMortgageResults = {
      Count: 1,
      Data: [{ MortgageAccountNumber: "M-1", Type: "InterestOnlySVR" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.mortgagesByCreatedDate(baseParams);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://live-api.letmc.com");
    expect(url.pathname).toBe("/v3/reporting/acme/mortgagesbycreateddate");
    expect(url.searchParams.get("branchID")).toBe("42");
    expect(url.searchParams.get("startDate")).toBe("2024-01-01T00:00:00Z");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("count")).toBe("50");
  });

  test("mortgagesByUpdatedDate hits the updated-date path and sends the ApiKey header", async () => {
    const { fetch, calls } = mockFetch(() => json({ Count: 0, Data: [] }));
    const client = createClient({ fetch, apiKey: "secret-key" });
    await client.mortgagesByUpdatedDate({ ...baseParams, offset: 10, count: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/reporting/acme/mortgagesbyupdateddate");
    expect(url.searchParams.get("offset")).toBe("10");
    expect(url.searchParams.get("count")).toBe("5");
    expect(calls[0]?.headers.get("ApiKey")).toBe("secret-key");
  });

  test("repossessionsByCreatedDate decodes receivership results", async () => {
    const payload: ReceivershipCaseResults = {
      Count: 1,
      Data: [{ CaseDetails: { Status: "Opened", Tenure: "Freehold" }, ExitStrategy: [], Litigation: [] }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.repossessionsByCreatedDate(baseParams);
    expect(result.Data?.[0]?.CaseDetails?.Status).toBe("Opened");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/reporting/acme/repossesionsbycreateddate");
  });

  test("repossessionsByUpdatedDate percent-encodes the short name", async () => {
    const { fetch, calls } = mockFetch(() => json({ Count: 0, Data: [] }));
    const client = new OrchidClient({ fetch });
    await client.repossessionsByUpdatedDate({ ...baseParams, shortName: "a b/c" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/reporting/a%20b%2Fc/repossesionsbyupdateddate");
  });

  test("sends basic auth credentials when configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ Count: 0, Data: [] }));
    const client = new OrchidClient({ fetch, basicAuth: { username: "user", password: "pass" } });
    await client.mortgagesByCreatedDate(baseParams);
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Count: 0, Data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.mortgagesByCreatedDate(baseParams)).resolves.toEqual({ Count: 0, Data: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.repossessionsByCreatedDate(baseParams).catch((err: unknown) => err);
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
    await expect(client.mortgagesByUpdatedDate(baseParams)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.repossessionsByUpdatedDate(baseParams)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.mortgagesByCreatedDate(baseParams, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v3/reporting")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({ Count: 0, Data: [] }));
    const injecting = new OrchidClient({ fetch, apiKey: "bad\r\nvalue" });
    await expect(injecting.mortgagesByCreatedDate(baseParams)).rejects.toThrow("Invalid CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v3/reporting/{shortName}/mortgagesbycreateddate",
      "GET /v3/reporting/{shortName}/mortgagesbyupdateddate",
      "GET /v3/reporting/{shortName}/repossesionsbycreateddate",
      "GET /v3/reporting/{shortName}/repossesionsbyupdateddate",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ ...baseParams, count: 5000 }).success).toBe(false);
    }
  });

  test("mortgages_by_created_date handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ Count: 2, Data: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "mortgages_by_created_date");
    if (!tool) {
      throw new Error("mortgages_by_created_date tool missing");
    }
    const result = await tool.handler(baseParams);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"Count\":2,\"Data\":[]}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/reporting/acme/mortgagesbycreateddate");
  });

  test("repossessions tools reject invalid input and report HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("repossessions_by_updated_date", { ...baseParams, offset: -1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("repossessions_by_created_date", baseParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
