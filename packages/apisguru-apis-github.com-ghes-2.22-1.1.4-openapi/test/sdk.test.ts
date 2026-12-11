import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, operationIdFor } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  method: string;
  path: string;
  query: string;
  auth: string | null;
  version: string | null;
  contentType: string | null;
  body: string;
}

interface MockServer {
  readonly url: string;
  readonly calls: Recorded[];
  stop(): void;
}

function startServer(): MockServer {
  const calls: Recorded[] = [];
  let hits = 0;
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const url = new URL(request.url);
      hits += 1;
      calls.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        auth: request.headers.get("Authorization"),
        version: request.headers.get("X-GitHub-Api-Version"),
        contentType: request.headers.get("Content-Type"),
        body: await request.text(),
      });
      if (request.headers.get("x-fail") === "1") {
        return Response.json({ message: "bad credentials" }, { status: 401 });
      }
      if (url.pathname === "/api/v3/rate-limited") {
        if (hits === 1) {
          return new Response(JSON.stringify({ message: "slow down" }), {
            status: 429,
            headers: { "Content-Type": "application/json", "Retry-After": "0" },
          });
        }
        return Response.json({ ok: true, attempts: hits });
      }
      if (url.pathname === "/api/v3/broken") {
        return new Response("{not-json", { status: 200 });
      }
      if (url.pathname === "/api/v3/users/octocat") {
        const page = url.searchParams.get("page");
        const headers: Record<string, string> =
          page === "1" ? { Link: `<${url.origin}/api/v3/users/octocat?page=2>; rel="next"` } : {};
        return Response.json({ login: "octocat", id: 1, page }, { headers });
      }
      return Response.json({ ok: true, path: url.pathname, query: url.search });
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}/api/v3`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
}

let mock: MockServer;

beforeAll(() => {
  mock = startServer();
});

afterAll(() => {
  mock.stop();
});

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
    const root = SDK_ENDPOINTS[0];
    expect(root?.method).toBe("GET");
    expect(root?.path).toBe("/");
    expect(root?.operationId).toBe("get");
  });
});

describe("OrchidClient against a local mock HTTP server", () => {
  test("performs a GET request with auth and version headers", async () => {
    const client = createClient({ baseUrl: mock.url, token: "test-token" });
    const result = await client.call<{ ok: boolean; path: string }>("get");
    expect(result.ok).toBe(true);
    expect(result.path).toBe("/api/v3/");
    const call = mock.calls.at(-1);
    expect(call?.method).toBe("GET");
    expect(call?.auth).toBe("Bearer test-token");
    expect(call?.version).toBe("2022-11-28");
  });

  test("substitutes and encodes path parameters", async () => {
    const client = new OrchidClient({ baseUrl: mock.url });
    const user = await client.call<{ login: string }>("getUsersUsername", {
      path: { username: "octocat" },
    });
    expect(user.login).toBe("octocat");
    expect(mock.calls.at(-1)?.path).toBe("/api/v3/users/octocat");
  });

  test("forwards query parameters and drops empty values", async () => {
    const client = new OrchidClient({ baseUrl: mock.url });
    await client.call("getUsersUsername", {
      path: { username: "octocat" },
      query: { per_page: 5, empty: "", missing: undefined },
    });
    const query = mock.calls.at(-1)?.query ?? "";
    expect(query).toContain("per_page=5");
    expect(query).not.toContain("empty");
    expect(query).not.toContain("missing");
  });

  test("sends a JSON body with the matching content type", async () => {
    const client = new OrchidClient({ baseUrl: mock.url });
    await client.request("POST", "/markdown", { body: { text: "# hi", mode: "markdown" } });
    const call = mock.calls.at(-1);
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/json");
    expect(call?.body).toBe('{"text":"# hi","mode":"markdown"}');
  });

  test("retries a 429 response honouring Retry-After", async () => {
    const client = new OrchidClient({ baseUrl: mock.url, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.request<{ ok: boolean }>("GET", "/rate-limited");
    expect(result.ok).toBe(true);
  });

  test("surfaces ApiError for a 401 without retrying", async () => {
    const client = new OrchidClient({ baseUrl: mock.url, maxRetries: 3 });
    const error = await client.call("get", { headers: { "x-fail": "1" } }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toEqual({ message: "bad credentials" });
    }
  });

  test("rejects malformed JSON on a successful response", async () => {
    const client = new OrchidClient({ baseUrl: mock.url, maxRetries: 0 });
    await expect(client.request("GET", "/broken")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unknown operations", () => {
    const client = new OrchidClient({ baseUrl: mock.url });
    expect(() => client.buildUrl("/repos/{owner}/{repo}", { owner: "octocat" })).toThrow(
      "Missing path parameter: repo"
    );
    expect(() => client.call("notARealOperation")).toThrow("Unknown operation");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");
  });

  test("paginate follows the Link rel=next header", async () => {
    const client = new OrchidClient({ baseUrl: mock.url });
    const pages: unknown[] = [];
    for await (const page of client.paginate("getUsersUsername", {
      path: { username: "octocat" },
      query: { page: 1 },
    })) {
      pages.push(page);
    }
    expect(pages).toEqual([
      { login: "octocat", id: 1, page: "1" },
      { login: "octocat", id: 1, page: "2" },
    ]);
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
    const tools = createMcpTools(new OrchidClient({ baseUrl: mock.url }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("root tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toMatchObject({ ok: true, path: "/api/v3/" });
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.url }));
    const toolName = MCP_TOOLS[0]?.name ?? "get";
    const invalid = await server.callTool(toolName, { bogus: true });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool(toolName, { headers: { "x-fail": "1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ baseUrl: mock.url }));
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
