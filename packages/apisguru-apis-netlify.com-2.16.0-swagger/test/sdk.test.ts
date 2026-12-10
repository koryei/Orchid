import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /sites");
    expect(keys).toContain("POST /sites/{site_id}/deploys");
    expect(keys).toContain("PUT /sites/{site_id}/services/{addon}/instances/{instance_id}");
    expect(keys).toContain("GET /{account_slug}/members/{member_id}");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
  });
});

describe("OrchidClient", () => {
  test("getCurrentUser hits /user with bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "u1", email: "a@b.c" }]));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const user = await client.operations.getCurrentUser();
    expect(user).toEqual([{ id: "u1", email: "a@b.c" }]);
    expect(calls[0]?.url).toBe("https://api.netlify.com/api/v1/user");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("path parameters are encoded into the URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "s1", name: "demo" }));
    const client = createClient({ fetch });
    const site = await client.operations.getSite({ path: { site_id: "a b/c" } });
    expect(site).toEqual({ id: "s1", name: "demo" });
    expect(calls[0]?.url).toBe("https://api.netlify.com/api/v1/sites/a%20b%2Fc");
  });

  test("missing path parameter throws before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.call("GET", "/sites/{site_id}", {}, undefined)
    ).rejects.toThrow("Missing path parameter: site_id");
    expect(calls).toHaveLength(0);
  });

  test("createSite posts a JSON body and forwards query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "new" }, 201));
    const client = new OrchidClient({ fetch });
    const site = await client.operations.createSite({
      query: { configure_dns: true },
      body: { name: "my-site" },
    });
    expect(site).toEqual({ id: "new" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/sites");
    expect(url.searchParams.get("configure_dns")).toBe("true");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "my-site" });
  });

  test("updateEnvVar sends a PUT with keyed path and query", async () => {
    const { fetch, calls } = mockFetch(() => json({ key: "API_KEY" }));
    const client = new OrchidClient({ fetch });
    await client.operations.updateEnvVar({
      path: { account_id: "acc", key: "API_KEY" },
      query: { site_id: "s1" },
      body: { values: [{ value: "v", context: "all" }] },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.pathname).toBe("/api/v1/accounts/acc/env/API_KEY");
    expect(url.searchParams.get("site_id")).toBe("s1");
  });

  test("204 responses resolve to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.operations.deleteSite({ path: { site_id: "s1" } })).resolves.toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operations.listSites()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 502 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad gateway" }, 502));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operations.listSites().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toEqual({ message: "bad gateway" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operations.getCurrentUser()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operations.listSites()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operations.listSites({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/sites")).toThrow("Unsupported protocol");
    const injectable = new OrchidClient({
      headers: { "X-Test": "a\r\nB: c" },
      fetch: mockFetch(() => json({})).fetch,
    });
    await expect(injectable.request("GET", "/sites", {})).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ bogus: true }).success).toBe(false);
    }
  });

  test("path-scoped tools require their path parameters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "getSiteDeploy");
    if (!tool) throw new Error("getSiteDeploy tool missing");
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ path: { site_id: "s" } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ path: { site_id: "s", deploy_id: "d" } }).success).toBe(true);
  });

  test("list_sites handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "s1" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_sites");
    if (!tool) throw new Error("list_sites tool missing");
    const result = await tool.handler({ query: { per_page: 1 } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":\"s1\"}]");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("per_page")).toBe("1");
  });

  test("get_site handler interpolates path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "s9" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_site", { path: { site_id: "s9" } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url).toBe("https://api.netlify.com/api/v1/sites/s9");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_site", { unexpected: 1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_site", { body: { name: "x" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
