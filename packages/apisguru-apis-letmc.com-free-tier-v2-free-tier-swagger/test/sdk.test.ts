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

const BASE = "https://live-api.letmc.com";

describe("SDK endpoint manifest", () => {
  test("covers every (METHOD, path) pair of the OpenAPI document exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(43);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /v2/tier1/{shortName}/company");
    expect(keys).toContain("GET /v2/tier1/{shortName}/sales/advertisedsales");
    expect(SDK_ENDPOINTS.every((e) => e.method === "GET")).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.path.startsWith("/v2/tier1/{shortName}/"))).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getCompany resolves the shortName path parameter and reads JSON", async () => {
    const company = { CompanyName: "Acme", ShortName: "acme" };
    const { fetch, calls } = mockFetch(() => json(company));
    const client = new OrchidClient({ fetch, shortName: "acme" });
    const result = await client.getCompany();
    expect(result).toEqual(company);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v2/tier1/acme/company`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAreas forwards offset and count as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Count: 1, Data: [{ Name: "London" }] }));
    const client = createClient({ fetch, shortName: "acme" });
    const page = await client.getAreas({ offset: 10, count: 25 });
    expect(page.Count).toBe(1);
    expect(page.Data?.[0]?.Name).toBe("London");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/tier1/acme/area/areas");
    expect(url.searchParams.get("offset")).toBe("10");
    expect(url.searchParams.get("count")).toBe("25");
  });

  test("getBranch encodes the branch ID and sends the ApiKey header", async () => {
    const { fetch, calls } = mockFetch(() => json({ Name: "Main" }));
    const client = new OrchidClient({ fetch, shortName: "acme", apiKey: "secret-key" });
    await client.getBranch("branch/one");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/tier1/acme/branch/branches/branch%2Fone");
    expect(calls[0]?.headers.get("ApiKey")).toBe("secret-key");
  });

  test("getAdvertisedTenancies serialises booleans, numbers and optional filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ Count: 0, Data: [] }));
    const client = new OrchidClient({ fetch, shortName: "acme" });
    await client.getAdvertisedTenancies({
      branchID: "b1",
      offset: 0,
      count: 5,
      rentMinimum: 500,
      wantSharedProperties: false,
      wantStudentProperties: true,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/tier1/acme/lettings/advertised");
    expect(url.searchParams.get("branchID")).toBe("b1");
    expect(url.searchParams.get("rentMinimum")).toBe("500");
    expect(url.searchParams.get("wantSharedProperties")).toBe("false");
    expect(url.searchParams.get("wantStudentProperties")).toBe("true");
    expect(url.searchParams.has("areaID")).toBe(false);
  });

  test("getSalesInstructionFeatures uses the instruction path and paging query", async () => {
    const { fetch, calls } = mockFetch(() => json({ Count: 1, Data: [{ Type: "Garden" }] }));
    const client = new OrchidClient({ fetch, shortName: "acme" });
    await client.getSalesInstructionFeatures("si-1", { offset: 0, count: 100 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/tier1/acme/sales/salesinstructions/si-1/features");
    expect(url.searchParams.get("count")).toBe("100");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ OID: "abc" })
    );
    const client = new OrchidClient({ fetch, shortName: "acme", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCounty("c1")).resolves.toEqual({ OID: "abc" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, shortName: "acme", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getStaff({ offset: 0, count: 1 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, shortName: "acme", maxRetries: 3 });
    await expect(client.getPhoto("p1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, shortName: "acme", maxRetries: 0 });
    await expect(client.getProperties({ offset: 0, count: 1 })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, shortName: "acme", maxRetries: 0 });
    await expect(client.getCounties({ offset: 0, count: 1 }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and unresolved path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2/tier1/{shortName}/company", { shortName: "acme" })).toThrow(
      "Unsupported protocol"
    );
    const ok = new OrchidClient({ shortName: "acme" });
    expect(() => ok.buildUrl("/v2/tier1/{shortName}/company", { shortName: "acme" })).not.toThrow();
    expect(() => ok.buildUrl("/v2/tier1/{shortName}/photo/photos/{photoID}")).toThrow(
      "Unresolved path parameter"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_areas handler validates input and executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ Count: 0, Data: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch, shortName: "acme" }));
    const tool = tools.find((entry) => entry.name === "list_areas");
    if (!tool) {
      throw new Error("list_areas tool missing");
    }
    const invalid = await tool.handler({ offset: -1, count: 10 });
    expect(invalid.isError).toBe(true);
    const result = await tool.handler({ offset: 0, count: 10 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"Count\":0,\"Data\":[]}");
    expect(calls).toHaveLength(1);
  });

  test("get_company handler reaches the company endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ ShortName: "acme" }));
    const server = createMcpServer(new OrchidClient({ fetch, shortName: "acme" }));
    const result = await server.callTool("get_company", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"ShortName\":\"acme\"}");
    expect(calls[0]?.url).toBe(`${BASE}/v2/tier1/acme/company`);
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, shortName: "acme" }));
    const failure = await server.callTool("get_tenancy", { tenancyID: "t1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(43);
  });
});
