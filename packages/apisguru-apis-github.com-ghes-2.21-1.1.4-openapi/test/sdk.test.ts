import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  parseEndpointTable,
  type FetchLike,
} from "../src/client";
import {
  MCP_TOOLS,
  buildInputSchema,
  createMcpServer,
  createMcpTools,
  pathParamNames,
  toolName,
} from "../src/mcp";
import { SPEC_PATH, expectedEndpointKeys } from "./codegen";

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

function specKeys(): Set<string> {
  const spec = JSON.parse(fs.readFileSync(SPEC_PATH, "utf8")) as unknown;
  return new Set(expectedEndpointKeys(spec));
}

const REPO_GET_TOOL = "repos_owner_repo_get_get";

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const spec = specKeys();
    const missing = [...spec].filter((key) => !keys.has(key));
    expect(missing).toEqual([]);
    expect(keys.size).toBe(spec.size);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("operation ids are unique", () => {
    const ids = SDK_ENDPOINTS.map((e) => e.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("parseEndpointTable expands methods per path", () => {
    const parsed = parseEndpointTable("/repos/{owner}/{repo} GET PATCH DELETE\n/ GET");
    expect(parsed.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /repos/{owner}/{repo}",
      "PATCH /repos/{owner}/{repo}",
      "DELETE /repos/{owner}/{repo}",
      "GET /",
    ]);
    expect(parsed[0]?.operationId).toBe("repos-owner-repo-get");
    expect(parsed[3]?.operationId).toBe("root-get");
  });
});

describe("OrchidClient", () => {
  test("root hits / and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ current_user_url: "https://api.github.com/user" })
    );
    const client = new OrchidClient({ fetch, baseUrl: "https://ghe.test/api/v3" });
    const root = await client.root();
    expect(root.current_user_url).toBe("https://api.github.com/user");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://ghe.test/api/v3/");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.github.v3+json");
  });

  test("path parameters are encoded and query params forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 1 }]));
    const client = createClient({ fetch, token: "secret-token" });
    const repos = await client.listOrgRepos("octo org", {
      query: { type: "all", per_page: 1, empty: "" },
    });
    expect(repos).toEqual([{ id: 1 }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/orgs/octo%20org/repos");
    expect(url.searchParams.get("type")).toBe("all");
    expect(url.searchParams.get("per_page")).toBe("1");
    expect(url.searchParams.has("empty")).toBe(false);
    expect(calls[0]?.headers.get("Authorization")).toBe("token secret-token");
  });

  test("POST serializes the body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ number: 7 }, 201));
    const client = new OrchidClient({ fetch });
    const issue = await client.createIssue("octo", "hello", { title: "Bug" });
    expect(issue.number).toBe(7);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe('{"title":"Bug"}');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getMeta()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getEmojis().catch((err: unknown) => err);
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
    await expect(client.getRateLimit()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getMeta()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMeta({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/meta")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient({ baseUrl: "https://example.test/api/v3" });
    expect(httpsClient.buildUrl("/meta").toString()).toBe("https://example.test/api/v3/meta");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.getMeta()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("getRepo substitutes both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ full_name: "octo/hello" }));
    const client = new OrchidClient({ fetch });
    await expect(client.getRepo("octo", "hello")).resolves.toEqual({ full_name: "octo/hello" });
    expect(calls[0]?.url).toBe("https://api.github.com/repos/octo/hello");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const spec = specKeys();
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...spec].filter((key) => !keys.has(key))).toEqual([]);
    expect(keys.size).toBe(spec.size);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      const names = pathParamNames(tool.path);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      if (names.length === 0) {
        expect(tool.inputSchema.safeParse({}).success).toBe(true);
        continue;
      }
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
      const complete: Record<string, string> = {};
      for (const name of names) {
        complete[name] = "x";
      }
      expect(tool.inputSchema.safeParse(complete).success).toBe(true);
    }
  });

  test("pathParamNames and toolName derive stable identifiers", () => {
    expect(pathParamNames("/repos/{owner}/{repo}/issues/{issue_number}")).toEqual([
      "owner",
      "repo",
      "issue_number",
    ]);
    expect(toolName({ method: "GET", path: "/meta", operationId: "meta/get" })).toBe("meta_get_get");
    expect(buildInputSchema("/meta").safeParse({}).success).toBe(true);
  });

  test("get_meta handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ installed_version: "2.21.0" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "meta-get");
    if (!tool) {
      throw new Error("meta-get tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"installed_version":"2.21.0"}');
    expect(calls[0]?.url).toBe("https://api.github.com/meta");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool(REPO_GET_TOOL, {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool(REPO_GET_TOOL, { owner: "octo", repo: "hello" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls[0]?.url).toBe("https://api.github.com/repos/octo/hello");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
