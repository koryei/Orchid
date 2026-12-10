import { describe, expect, test } from "bun:test";
import { ApiError, HealthIdClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
  test("covers all 73 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(73);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(73);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(keys).toContain("DELETE /v1/account/profile");
    expect(keys).toContain("GET /v1/ha/lgd/districts");
    expect(keys).toContain("POST /v1/search/searchByMobile");
  });
});

describe("HealthIdClient", () => {
  test("getStates decodes a JSON array from the LGD states endpoint", async () => {
    const states = [{ code: "1", name: "Jharkhand" }];
    const { fetch } = mockFetch(() => json(states));
    const client = new HealthIdClient({ fetch });
    const result = await client.getStates();
    expect(result).toEqual(states as never);
  });

  test("getStates records method, URL and default headers", async () => {
    const { fetch, calls } = mockFetch(() => json([{ code: "1", name: "Jharkhand" }]));
    const client = createClient({ fetch });
    await client.getStates();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://healthidsbx.ndhm.gov.in/api/v1/ha/lgd/states");
    expect(calls[0]?.headers.get("Accept-Language")).toBe("en-US");
    expect(calls[0]?.headers.get("X-Token")).toBeNull();
  });

  test("getDistricts forwards stateCode as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json([{ code: "01", name: "Bokaro" }]));
    const client = new HealthIdClient({ fetch });
    const districts = await client.getDistricts("20");
    expect(districts[0]?.name).toBe("Bokaro");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/ha/lgd/districts");
    expect(url.searchParams.get("stateCode")).toBe("20");
  });

  test("body endpoints send JSON and X-Token/Health-ID headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ txnId: "8f14e45f-ceea-467f-a8b7-4d5a9cc1c1e1" }));
    const client = new HealthIdClient({ fetch });
    const txn = await client.initiateAuth(
      { authMethod: "MOBILE_OTP", healthid: "demo@ndhm" },
      { token: "Bearer abc", healthId: "demo@ndhm", acceptLanguage: "en-GB" }
    );
    expect(txn.txnId).toBe("8f14e45f-ceea-467f-a8b7-4d5a9cc1c1e1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("X-Token")).toBe("Bearer abc");
    expect(calls[0]?.headers.get("Health-ID")).toBe("demo@ndhm");
    expect(calls[0]?.headers.get("Accept-Language")).toBe("en-GB");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ authMethod: "MOBILE_OTP", healthid: "demo@ndhm" });
  });

  test("DELETE endpoints work without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new HealthIdClient({ fetch });
    const result = await client.deleteAccount();
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json("cert")
    );
    const client = new HealthIdClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCert()).resolves.toBe("cert");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new HealthIdClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCert().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new HealthIdClient({ fetch, maxRetries: 3 });
    await expect(client.getAccount()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new HealthIdClient({ fetch });
    await expect(client.getCert({ token: "a\r\nX-Evil: 1" })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects non-http protocols and cross-origin base URLs", () => {
    const client = new HealthIdClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/auth/cert")).toThrow("Unsupported protocol");
    const ok = new HealthIdClient({ baseUrl: "https://example.test/api/" });
    expect(ok.buildUrl("/v1/auth/cert").toString()).toBe("https://example.test/api/v1/auth/cert");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new HealthIdClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCert({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(73);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(73);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(73);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("MCP tool keys match the SDK endpoint manifest exactly", () => {
    const sdk = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    const mcp = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    expect(mcp).toEqual(sdk);
  });

  test("get_states_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ code: "1", name: "Jharkhand" }]));
    const tools = createMcpTools(new HealthIdClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_states_get");
    if (!tool) {
      throw new Error("get_states_get tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('[{"code":"1","name":"Jharkhand"}]');
  });

  test("a body tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new HealthIdClient({ fetch }));
    const name = "initiate_auth_post";
    const invalid = await server.callTool(name, { body: "not-an-object" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool(name, { body: { authMethod: "PASSWORD" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("a query tool forwards stateCode and an options-only tool works", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/districts") ? json([{ code: "01", name: "Bokaro" }]) : json({ tags: {} })
    );
    const server = createMcpServer(new HealthIdClient({ fetch }));
    const districts = await server.callTool("get_districts_get", { stateCode: "20" });
    expect(districts.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("stateCode")).toBe("20");
    const tags = await server.callTool("get_tags_get", { token: "Bearer t" });
    expect(tags.isError).toBeUndefined();
    expect(calls[1]?.headers.get("X-Token")).toBe("Bearer t");
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new HealthIdClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(73);
  });
});
