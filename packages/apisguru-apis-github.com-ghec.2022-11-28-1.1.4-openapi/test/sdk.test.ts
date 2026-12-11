import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "../src/client";
import { findEndpoint } from "../src/table";
import { MCP_TOOLS, buildInputSchema, createMcpServer, createMcpTools } from "../src/mcp";

interface Received {
  method: string;
  path: string;
  query: string;
  auth: string | null;
  accept: string | null;
  body: string;
}

const received: Received[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let flaky = 0;

/** Behaviour of the mock HTTP server is selected with the `mode` query parameter. */
beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      received.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        auth: request.headers.get("Authorization"),
        accept: request.headers.get("Accept"),
        body,
      });

      const mode = url.searchParams.get("mode");
      if (mode === "rate-limited") {
        flaky += 1;
        if (flaky === 1) {
          return new Response(JSON.stringify({ message: "slow down" }), {
            status: 429,
            headers: { "Retry-After": "0", "Content-Type": "application/json" },
          });
        }
        return Response.json({ ok: true });
      }
      if (mode === "broken") {
        return new Response(JSON.stringify({ message: "boom" }), {
          status: 502,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (mode === "malformed") {
        return new Response("{not-json", { status: 200 });
      }
      if (mode === "empty") {
        return new Response(null, { status: 204 });
      }
      if (url.pathname.startsWith("/repos/") && request.method === "GET") {
        return Response.json({ full_name: url.pathname.slice(1), private: false });
      }
      if (url.pathname === "/gists" && request.method === "POST") {
        return Response.json({ id: "abc123", posted: body }, { status: 201 });
      }
      return Response.json({ path: url.pathname, method: request.method });
    },
  });
  baseUrl = `http://localhost:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(options: Partial<ConstructorParameters<typeof OrchidClient>[0]> = {}): OrchidClient {
  return new OrchidClient({ baseUrl, maxRetries: 1, baseDelayMs: 1, ...options });
}

describe("endpoint manifest", () => {
  test("derives a large, unique, fully described operation table from the OpenAPI document", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(900);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.path.startsWith("/"))).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("includes known GitHub REST operations", () => {
    expect(findEndpoint("GET", "/")).toBeDefined();
    expect(findEndpoint("GET", "/repos/{owner}/{repo}")).toBeDefined();
    expect(findEndpoint("DELETE", "/gists/{gist_id}")).toBeDefined();
    expect(findEndpoint("GET", "/does/not/exist")).toBeUndefined();
  });
});

describe("OrchidClient", () => {
  test("performs a real GET against the mock server with auth and media type headers", async () => {
    const sdk = client({ token: "test-token" });
    const result = await sdk.request<{ path: string }>("GET", "/");
    expect(result.path).toBe("/");
    const last = received[received.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.auth).toBe("Bearer test-token");
    expect(last?.accept).toBe("application/vnd.github+json");
  });

  test("substitutes and escapes path parameters", async () => {
    const result = await client().request<{ full_name: string }>("GET", "/repos/{owner}/{repo}", {
      path: { owner: "octo cat", repo: "hello/world" },
    });
    expect(result.full_name).toBe("repos/octo%20cat/hello%2Fworld");
    expect(received[received.length - 1]?.path).toBe("/repos/octo%20cat/hello%2Fworld");
  });

  test("serializes query parameters and drops empty values", async () => {
    await client().request("GET", "/", { query: { q: "is:open", page: 2, per_page: undefined, sort: "" } });
    expect(received[received.length - 1]?.query).toBe("?q=is%3Aopen&page=2");
  });

  test("sends a JSON body for mutating operations", async () => {
    const result = await client().request<{ id: string; posted: string }>("POST", "/gists", {
      body: { description: "demo", public: false },
    });
    expect(result.id).toBe("abc123");
    expect(JSON.parse(result.posted)).toEqual({ description: "demo", public: false });
    expect(received[received.length - 1]?.body).toBe('{"description":"demo","public":false}');
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    await expect(client().request("GET", "/meta", { query: { mode: "rate-limited" } })).resolves.toEqual({
      ok: true,
    });
  });

  test("surfaces ApiError after exhausting retries on 502", async () => {
    const error = await client()
      .request("GET", "/meta", { query: { mode: "broken" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toEqual({ message: "boom" });
    }
  });

  test("rejects malformed JSON on a successful response", async () => {
    await expect(
      client({ maxRetries: 0 }).request("GET", "/meta", { query: { mode: "malformed" } })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for an empty 204 response", async () => {
    await expect(
      client().request("DELETE", "/gists/{gist_id}", { path: { gist_id: "1" }, query: { mode: "empty" } })
    ).resolves.toBeUndefined();
  });

  test("rejects unknown endpoints, missing path params and cross-origin URLs", async () => {
    await expect(client().request("GET", "/nope")).rejects.toThrow("Unknown endpoint");
    await expect(client().request("GET", "/repos/{owner}/{repo}", { path: { owner: "a" } })).rejects.toThrow(
      "Missing path parameter: repo"
    );
    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/")).toThrow("Unsupported protocol");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(client({ maxRetries: 0 }).request("GET", "/", {}, { signal: controller.signal })).rejects.toThrow(
      "Request aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("generates required path parameters from the path template", () => {
    const schema = buildInputSchema("/repos/{owner}/{repo}/issues/{issue_number}");
    expect(schema.safeParse({ path: { owner: "o", repo: "r", issue_number: 1 } }).success).toBe(true);
    expect(schema.safeParse({ path: { owner: "o", repo: "r" } }).success).toBe(false);
    expect(buildInputSchema("/").safeParse({}).success).toBe(true);
  });

  test("tool handlers execute real SDK calls against the mock server", async () => {
    const tools = createMcpTools(client());
    const tool = tools.find((entry) => entry.method === "GET" && entry.path === "/repos/{owner}/{repo}");
    if (!tool) {
      throw new Error("repository tool missing");
    }
    const result = await tool.handler({ path: { owner: "octocat", repo: "hello-world" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("repos/octocat/hello-world");
  });

  test("invalid input and unknown tools are reported as tool errors", async () => {
    const server = createMcpServer(client());
    const repo = createMcpTools(client()).find((entry) => entry.path === "/repos/{owner}/{repo}");
    if (!repo) {
      throw new Error("repository tool missing");
    }
    const invalid = await server.callTool(repo.name, { path: { owner: "octocat" } });
    expect(invalid.isError).toBe(true);
    const unknownTool = await server.callTool("does_not_exist", {});
    expect(unknownTool.isError).toBe(true);
    expect(server.listTools().length).toBe(SDK_ENDPOINTS.length);
  });
});
