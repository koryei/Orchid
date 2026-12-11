import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { ENDPOINT_TABLE } from "../src/endpoints/index";

interface Received {
  method: string;
  path: string;
  search: string;
  contentType: string | null;
  authorization: string | null;
  body: string;
}

const received: Received[] = [];
let baseUrl = "";
let server: ReturnType<typeof Bun.serve>;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      received.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        contentType: request.headers.get("Content-Type"),
        authorization: request.headers.get("Authorization"),
        body,
      });
      if (url.pathname.endsWith("/missing")) {
        return new Response(JSON.stringify({ message: "not found" }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(
        JSON.stringify({ ok: true, path: url.pathname, search: url.searchParams.get("q") }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}/api/v1`;
});

afterAll(() => {
  server.stop(true);
});

describe("Gitea SDK", () => {
  test("exposes one SDK endpoint per OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINT_TABLE.length);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(300);
    const unique = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(unique.size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.some((e) => e.operationId === "repoGet")).toBe(true);
  });

  test("GET by operationId fills path parameters and sends the token", async () => {
    const client = new OrchidClient({ baseUrl, token: "secret-token" });
    const result = await client.call<{ ok: boolean; path: string }>("repoGet", {
      pathParams: { owner: "gitea", repo: "tea" },
    });
    expect(result.ok).toBe(true);
    expect(result.path).toBe("/api/v1/repos/gitea/tea");
    const last = received.at(-1);
    expect(last?.method).toBe("GET");
    expect(last?.authorization).toBe("token secret-token");
  });

  test("encodes path parameters and forwards query parameters", async () => {
    const client = new OrchidClient({ baseUrl });
    const result = await client.call<{ search: string | null }>("repoSearch", {
      query: { q: "orchid sdk", limit: 5, topic: true, missing: undefined },
    });
    expect(result.search).toBe("orchid sdk");
    const last = received.at(-1);
    const params = new URLSearchParams(last?.search ?? "");
    expect(params.get("limit")).toBe("5");
    expect(params.get("topic")).toBe("true");
    expect(params.has("missing")).toBe(false);

    const encoded = client.buildUrl("/repos/{owner}/{repo}", {
      pathParams: { owner: "a b", repo: "c/d" },
    });
    expect(encoded.pathname).toBe("/api/v1/repos/a%20b/c%2Fd");
  });

  test("sends a JSON body for write operations", async () => {
    const client = new OrchidClient({ baseUrl });
    await client.call("issueCreateIssue", {
      pathParams: { owner: "gitea", repo: "tea" },
      body: { title: "hello", body: "world" },
    });
    const last = received.at(-1);
    expect(last?.method).toBe("POST");
    expect(last?.contentType).toBe("application/json");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ title: "hello", body: "world" });
  });

  test("surfaces non-2xx responses as ApiError", async () => {
    const client = new OrchidClient({ baseUrl, maxRetries: 0 });
    let caught: unknown = null;
    try {
      await client.send("GET", "/repos/{owner}/{repo}/missing", {
        pathParams: { owner: "o", repo: "r" },
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(404);
  });

  test("retries retryable status codes before succeeding", async () => {
    let hits = 0;
    const client = new OrchidClient({
      baseUrl,
      baseDelayMs: 1,
      fetch: async (input, init) => {
        hits += 1;
        if (hits === 1) {
          return new Response("busy", { status: 429, headers: { "Retry-After": "0" } });
        }
        return fetch(input, init);
      },
    });
    const result = await client.send<{ ok: boolean }>("GET", "/version");
    expect(result.ok).toBe(true);
    expect(hits).toBe(2);
  });

  test("rejects unknown operations and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl });
    let unknownMessage = "";
    try {
      await client.call("doesNotExist");
    } catch (error) {
      unknownMessage = error instanceof Error ? error.message : "";
    }
    expect(unknownMessage).toContain("Unknown operationId");
    let missingMessage = "";
    try {
      await client.call("repoGet", { pathParams: { owner: "gitea" } });
    } catch (error) {
      missingMessage = error instanceof Error ? error.message : "";
    }
    expect(missingMessage).toContain("Missing path parameter: repo");
  });
});

describe("Gitea MCP server", () => {
  test("builds one tool per endpoint with a strict Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(ENDPOINT_TABLE.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    const repoGet = MCP_TOOLS.find((t) => t.operationId === "repoGet");
    expect(repoGet?.name).toBe("repo_get");
    expect(repoGet?.inputSchema.safeParse({ pathParams: { owner: "gitea", repo: "tea" } }).success).toBe(true);
    expect(repoGet?.inputSchema.safeParse({ pathParams: { owner: "gitea" } }).success).toBe(false);
    expect(repoGet?.inputSchema.safeParse({ unexpected: 1 }).success).toBe(false);
  });

  test("handler executes the underlying SDK request", async () => {
    const mcp = createMcpServer(new OrchidClient({ baseUrl }));
    const result = await mcp.callTool("repo_get", { pathParams: { owner: "gitea", repo: "tea" } });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as { path: string };
    expect(payload.path).toBe("/api/v1/repos/gitea/tea");
    const listed = mcp.listTools();
    expect(listed.length).toBe(MCP_TOOLS.length);
  });

  test("handler reports invalid input and HTTP failures as tool errors", async () => {
    const mcp = createMcpServer(new OrchidClient({ baseUrl, maxRetries: 0 }));
    const invalid = await mcp.callTool("repo_get", { pathParams: { owner: "gitea" } });
    expect(invalid.isError).toBe(true);
    const failed = await mcp.callTool("repo_get", {
      pathParams: { owner: "o", repo: "missing" },
    });
    expect(failed.isError).toBe(true);
    expect(failed.content[0]?.text.startsWith("404:")).toBe(true);
    const unknown = await mcp.callTool("nope", {});
    expect(unknown.isError).toBe(true);
  });
});
