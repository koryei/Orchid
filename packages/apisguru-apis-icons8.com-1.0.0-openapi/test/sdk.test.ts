import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    expect(SDK_ENDPOINTS.filter((e) => e.method === "GET")).toHaveLength(6);
    expect(SDK_ENDPOINTS.filter((e) => e.method === "POST")).toHaveLength(2);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0 && e.path.startsWith("/"))).toBe(true);
    expect(SDK_ENDPOINTS[6]?.path).toBe("/api/task/web-font/collection");
    expect(SDK_ENDPOINTS[7]?.path).toBe("/api/task/web-font/icons");
  });
});

describe("OrchidClient", () => {
  test("categories fills path-template parameters into the query string", async () => {
    const payload = { parameters: { platform: "color", language: "en-US" }, result: { categories: [] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.categories({ platform: "color", language: "en-US" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.icons8.com");
    expect(url.pathname).toBe("/api/iconsets/v3/categories");
    expect(url.searchParams.get("platform")).toBe("color");
    expect(url.searchParams.get("language")).toBe("en-US");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("byCategory sends every documented parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: { category: [] } }));
    const client = createClient({ fetch });
    await client.byCategory({
      category: "free_icons",
      subcategory: "home_appliances",
      amount: 25,
      offset: 0,
      platform: "win10",
      language: "de-DE",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/iconsets/v3/category");
    expect(url.searchParams.get("category")).toBe("free_icons");
    expect(url.searchParams.get("subcategory")).toBe("home_appliances");
    expect(url.searchParams.get("amount")).toBe("25");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("platform")).toBe("win10");
    expect(url.searchParams.get("language")).toBe("de-DE");
  });

  test("latest omits an absent optional term and searchV3 sends exact_amount", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: {} }));
    const client = new OrchidClient({ fetch });
    await client.latest({ amount: 10, offset: 0, platform: "ios7", language: "en-US" });
    await client.searchV3({
      term: "home",
      amount: 5,
      offset: 5,
      platform: "android",
      language: "pt-BR",
      exact_amount: true,
    });
    const latestUrl = new URL(calls[0]?.url ?? "");
    expect(latestUrl.searchParams.has("term")).toBe(false);
    expect(latestUrl.pathname).toBe("/api/iconsets/v3/latest");
    const searchUrl = new URL(calls[1]?.url ?? "");
    expect(searchUrl.pathname).toBe("/api/iconsets/v3/search");
    expect(searchUrl.searchParams.get("term")).toBe("home");
    expect(searchUrl.searchParams.get("exact_amount")).toBe("true");
    expect(searchUrl.searchParams.get("offset")).toBe("5");
  });

  test("totals and searchV4 hit their documented paths", async () => {
    const icons = [{ id: "23756", name: "Sea Waves", platform: "win10" }];
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/v4/search") ? json({ icons, parameters: {} }) : json({ result: { total: [] } })
    );
    const client = new OrchidClient({ fetch });
    const totals = await client.totals({ since: "2014-12-31" });
    expect(totals.result).toEqual({ total: [] });
    const search = await client.searchV4({
      term: "sea",
      amount: 50,
      offset: 0,
      platform: "win10",
      language: "en-US",
    });
    expect(search.icons).toEqual(icons);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/iconsets/v3/total");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("since")).toBe("2014-12-31");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/iconsets/v4/search");
  });

  test("web-font endpoints POST the auth hash and task arguments", async () => {
    const payload = {
      result: { id: "abc-def", type: "create_web_font", status: "complete", results: { zip: "https://x/y.zip" } },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, authHash: "api-demo-user" });
    const fromCollection = await client.webFontFromCollection({
      collection: "bef787ce",
      font_name: "Material Very Basic",
      css_rules_case: "lowercase",
    });
    expect(fromCollection).toEqual(payload);
    const fromIcons = await client.webFontFromIcons({ collection: "bef787ce", font_name: "Icons" });
    expect(fromIcons.result?.id).toBe("abc-def");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const body = JSON.parse(calls[0]?.body ?? "{}") as {
      auth: { hash: string };
      task: { arguments: { collection: string; font_name: string; css_rules_case?: string } };
    };
    expect(body.auth.hash).toBe("api-demo-user");
    expect(body.task.arguments.collection).toBe("bef787ce");
    expect(body.task.arguments.font_name).toBe("Material Very Basic");
    expect(body.task.arguments.css_rules_case).toBe("lowercase");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/task/web-font/icons");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ result: {} })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.totals({ since: "2014-12-31" })).resolves.toEqual({ result: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.categories({ platform: "color", language: "en-US" }).catch((err: unknown) => err);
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
    await expect(client.latest({ amount: 1, offset: 0, platform: "color", language: "en-US" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.totals({ since: "2014-12-31" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.searchV4({ term: "home", amount: 1, offset: 0, platform: "all", language: "en-US" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/iconsets/v3/total?since={since}")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(8);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path.split("?")[0] ?? ""}`);
    expect(keys).toContain("GET /api/iconsets/v3/categories");
    expect(keys).toContain("GET /api/iconsets/v3/category");
    expect(keys).toContain("GET /api/iconsets/v3/latest");
    expect(keys).toContain("GET /api/iconsets/v3/search");
    expect(keys).toContain("GET /api/iconsets/v3/total");
    expect(keys).toContain("GET /api/iconsets/v4/search");
    expect(keys).toContain("POST /api/task/web-font/collection");
    expect(keys).toContain("POST /api/task/web-font/icons");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("categories handler validates its enum inputs", async () => {
    const { fetch } = mockFetch(() => json({ result: { categories: [] } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect((await server.callTool("icons8_categories", { platform: "nope", language: "en-US" })).isError).toBe(true);
    const ok = await server.callTool("icons8_categories", { platform: "color", language: "en-US" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify({ result: { categories: [] } }));
  });

  test("search_v4 handler executes the SDK call", async () => {
    const icons = [{ id: "1", name: "Home" }];
    const { fetch } = mockFetch(() => json({ icons }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "icons8_search_v4");
    if (!tool) {
      throw new Error("icons8_search_v4 tool missing");
    }
    const result = await tool.handler({ term: "home", amount: 1, offset: 0, platform: "all", language: "en-US" });
    expect(result.content[0]?.text).toBe(JSON.stringify({ icons }));
  });

  test("web-font handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("icons8_web_font_from_icons", {
      collection: "abc",
      font_name: "Icons",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("totals handler rejects a badly formatted date", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("icons8_totals", { since: "31/12/2014" });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
