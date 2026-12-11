import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  operationIdFor,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const ROOT_ENDPOINT = SDK_ENDPOINTS[0];
const ROOT_ID = ROOT_ENDPOINT?.operationId ?? "get";
const ROOT_TOOL = MCP_TOOLS[0];
const USERNAME_ENDPOINT = SDK_ENDPOINTS.find((entry) => entry.path === "/users/{username}");

describe("SDK endpoint manifest", () => {
  test("derives stable operation ids from method and path", () => {
    expect(operationIdFor("GET", "/repos/{owner}/{repo}/issues")).toBe("getReposOwnerRepoIssues");
    expect(operationIdFor("GET", "/")).toBe("get");
    expect(operationIdFor("PATCH", "/orgs/{org}")).toBe("patchOrgsOrg");
  });

  test("exposes a non-empty catalogue with unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.path.startsWith("/"))).toBe(true);
  });

  test("first catalogue entry is the API root", () => {
    expect(ROOT_ENDPOINT?.method).toBe("GET");
    expect(ROOT_ENDPOINT?.path).toBe("/");
    expect(ROOT_ID).toBe("get");
  });
});

describe("OrchidClient", () => {
  test("substitutes path parameters and encodes them", async () => {
    if (!USERNAME_ENDPOINT) {
      throw new Error("users endpoint missing");
    }
    const { fetch, calls } = mockFetch(() => json({ id: 1 }));
    const client = new OrchidClient({ fetch, baseUrl: "https://ghe.test/api/v3" });
    await client.call(USERNAME_ENDPOINT.operationId, { path: { username: "octo cat/../x" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://ghe.test");
    expect(url.pathname).toBe("/api/v3/users/octo%20cat%2F..%2Fx");
    expect(calls[0]?.method).toBe(USERNAME_ENDPOINT.method);
  });

  test("forwards query parameters, auth header and JSON body", async () => {
    const postEndpoint = SDK_ENDPOINTS.find((entry) => entry.method === "POST");
    if (!postEndpoint) {
      throw new Error("POST endpoint missing");
    }
    const { fetch, calls } = mockFetch(() => json({ ok: true }, 201));
    const client = createClient({ fetch, token: "test-token" });
    await client.call(postEndpoint.operationId, {
      query: { per_page: 5, empty: "", missing: undefined },
      body: { name: "octo" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("per_page")).toBe("5");
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.has("missing")).toBe(false);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("X-GitHub-Api-Version")).toBe("2022-11-28");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe('{"name":"octo"}');
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call(ROOT_ID)).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call(ROOT_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call(ROOT_ID)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call(ROOT_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unknown operations", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/repos/{owner}/{repo}", { owner: "octocat" })).toThrow(
      "Missing path parameter: repo"
    );
    expect(() => client.call("notARealOperation")).toThrow("Unknown operation");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call(ROOT_ID, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("paginate follows the Link rel=next header", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json([{ id: 1 }], 200, { Link: '<https://api.github.com/page/2>; rel="next"' })
        : json([{ id: 2 }])
    );
    const client = new OrchidClient({ fetch });
    const pages: unknown[] = [];
    for await (const page of client.paginate(ROOT_ID)) {
      pages.push(page);
    }
    expect(pages).toEqual([[{ id: 1 }], [{ id: 2 }]]);
    expect(calls).toHaveLength(2);
  });
});

describe("live mock HTTP server", () => {
  let server: ReturnType<typeof Bun.serve> | null = null;
  let baseUrl = "";
  const seen: string[] = [];

  beforeAll(() => {
    server = Bun.serve({
      port: 0,
      fetch(request) {
        const url = new URL(request.url);
        seen.push(`${request.method} ${url.pathname}`);
        if (url.pathname.endsWith("/zen")) {
          return new Response(JSON.stringify({ zen: "Keep it logically awesome." }), {
            headers: { "Content-Type": "application/json" },
          });
        }
        if (url.pathname.endsWith("/rate_limit")) {
          return new Response(JSON.stringify({ resources: { core: { limit: 5000 } } }), {
            status: 200,
            headers: { "Content-Type": "application/json", "Retry-After": "0" },
          });
        }
        return new Response(JSON.stringify({ message: "Not Found" }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
      },
    });
    baseUrl = `http://127.0.0.1:${server.port}/api/v3`;
  });

  afterAll(() => {
    server?.stop(true);
    server = null;
  });

  test("performs a real HTTP round trip against the mock server", async () => {
    const client = new OrchidClient({ baseUrl });
    const zen = await client.call<{ zen: string }>("getZen");
    expect(zen.zen).toBe("Keep it logically awesome.");
    expect(seen).toContain("GET /api/v3/zen");
  });

  test("maps a 404 from the server to an ApiError", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    const error = await client.call("getMeta").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
  });

  test("MCP tool handler talks to the mock server", async () => {
    const tools = createMcpTools(new OrchidClient({ baseUrl }));
    const zenTool = tools.find((tool) => tool.path === "/zen");
    if (!zenTool) {
      throw new Error("zen tool missing");
    }
    const result = await zenTool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("logically awesome");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const endpointKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(toolKeys).toEqual(endpointKeys);
    for (const tool of MCP_TOOLS.slice(0, 25)) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("root tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ current_user_url: "https://api.github.com/user" })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("root tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"current_user_url":"https://api.github.com/user"}');
    expect(calls[0]?.method).toBe("GET");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const toolName = ROOT_TOOL?.name ?? "get";
    const invalid = await server.callTool(toolName, { bogus: true });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool(toolName, {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("path parameter validation is enforced by the input schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.path === "/users/{username}");
    if (!tool) {
      throw new Error("username tool missing");
    }
    expect(tool.inputSchema.safeParse({ path: { username: "octocat" } }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ path: {} }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ path: { username: "" } }).success).toBe(false);
  });
});
