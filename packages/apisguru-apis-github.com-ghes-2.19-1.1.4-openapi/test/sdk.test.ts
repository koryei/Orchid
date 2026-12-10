import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  pathParamNames,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";
import { ENDPOINT_TRIPLES } from "../src/endpoints";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TRIPLES.length);
    expect(SDK_ENDPOINTS.length).toBe(516);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(keys).toContain("GET /repos/{owner}/{repo}/issues");
    expect(keys).toContain("POST /repos/{owner}/{repo}/issues");
  });
});

describe("OrchidClient", () => {
  test("getZen hits GET /zen and decodes a plain-text payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response("Keep it logically awesome.", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.getZen()).resolves.toBe("Keep it logically awesome.");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.github.com/zen");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.github.v3+json");
  });

  test("getApiRoot decodes JSON from the root endpoint", async () => {
    const payload = { current_user_url: "https://api.github.com/user", zen: "https://api.github.com/zen" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const result = await createClient({ fetch }).getApiRoot();
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/");
  });

  test("call resolves path params, query params and forwards the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json([{ number: 1, title: "Bug" }]));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const issues = await client.call<{ number: number; title: string }[]>("issues/list-for-repo", {
      pathParams: { owner: "octocat", repo: "hello world" },
      query: { state: "open", per_page: 10, labels: "bug,help wanted", sort: undefined, milestone: "" },
    });
    expect(issues).toEqual([{ number: 1, title: "Bug" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/repos/octocat/hello%20world/issues");
    expect(url.searchParams.get("state")).toBe("open");
    expect(url.searchParams.get("per_page")).toBe("10");
    expect(url.searchParams.get("labels")).toBe("bug,help wanted");
    expect(url.searchParams.has("sort")).toBe(false);
    expect(url.searchParams.has("milestone")).toBe(false);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("POST operations serialize a JSON body with the right method", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 42, number: 7 }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.call<{ id: number }>("issues/create", {
      pathParams: { owner: "octocat", repo: "hello-world" },
      body: { title: "Found a bug", body: "Details here" },
    });
    expect(created.id).toBe(42);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ title: "Found a bug", body: "Details here" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "rate limited" }, 429, { "Retry-After": "0" }) : new Response("ok")
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getZen()).resolves.toBe("ok");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the decoded body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getZen().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Bad credentials" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getRateLimit()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.request("GET", "/zen", { signal: controller.signal })).rejects.toThrow();
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/zen")).toThrow("Unsupported protocol");
    expect(() => client.buildUrl("/repos/{owner}/{repo}", { owner: "octocat" })).toThrow(
      "Missing path parameter: repo"
    );
    expect(pathParamNames("/repos/{owner}/{repo}/issues/{issue_number}")).toEqual([
      "owner",
      "repo",
      "issue_number",
    ]);
    expect(() => client.endpointFor("does/not-exist")).toThrow("Unknown operationId");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "ok\r\nInjected: 1" } });
    await expect(client.getZen()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("honours Retry-After on 502 before succeeding", async () => {
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? json({}, 502, { "Retry-After": "0" }) : json(["ok"])
    );
    const client = new OrchidClient({ fetch, maxRetries: 1 });
    const result = await client.request<string[]>("GET", "/gitignore/templates");
    expect(result).toEqual(["ok"]);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(toolNameFor("repos/get")).toBe("repos_get");
    expect(toolNameFor("enterprise-admin/list-global-webhooks")).toBe(
      "enterprise_admin_list_global_webhooks"
    );
  });

  test("tool keys match the SDK manifest exactly", () => {
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
  });

  test("handler executes the SDK call for a GET operation", async () => {
    const { fetch, calls } = mockFetch(() => json(["Actionscript", "Android"]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "gitignore_get_all_templates");
    if (!tool) {
      throw new Error("gitignore_get_all_templates tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[\"Actionscript\",\"Android\"]");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/gitignore/templates");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "Not Found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("repos_get", {
      pathParams: { owner: "octocat", repo: "missing" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);

    const badShape = await server.callTool("repos_get", { body: null, unexpected: "field" });
    expect(badShape.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
