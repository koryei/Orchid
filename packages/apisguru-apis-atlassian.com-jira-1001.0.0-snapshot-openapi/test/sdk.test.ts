import { describe, expect, test } from "bun:test";
import {
  ApiError,
  JiraClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function asUrl(input: string | URL | Request): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

function mockFetch(responses: Array<() => Response>, calls: RecordedCall[] = []): FetchLike {
  return async (input, init) => {
    calls.push({
      url: asUrl(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses.shift();
    if (!next) {
      throw new Error("mock fetch has no queued response");
    }
    return next();
  };
}

function jsonResponse(payload: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const ISSUE_PATH = "/rest/api/3/issue/{issueIdOrKey}";

describe("JiraClient", () => {
  test("buildUrl substitutes and encodes path parameters and query values", () => {
    const client = new JiraClient({ baseUrl: "https://example.atlassian.net" });
    const url = client.buildUrl(ISSUE_PATH, { issueIdOrKey: "PROJ 1/2" }, { expand: "changelog", startAt: 0, blank: "" });
    expect(url.origin).toBe("https://example.atlassian.net");
    expect(url.pathname).toBe("/rest/api/3/issue/PROJ%201%2F2");
    expect(url.searchParams.get("expand")).toBe("changelog");
    expect(url.searchParams.get("startAt")).toBe("0");
    expect(url.searchParams.has("blank")).toBe(false);
  });

  test("buildUrl rejects missing path parameters and keeps hostile paths on the configured origin", () => {
    const client = new JiraClient({ baseUrl: "https://example.atlassian.net" });
    expect(() => client.buildUrl(ISSUE_PATH)).toThrow("Missing path parameter: issueIdOrKey");
    const hostile = client.buildUrl("https://evil.test/rest/api/3/myself");
    expect(hostile.origin).toBe("https://example.atlassian.net");
    expect(hostile.pathname).toBe("/https://evil.test/rest/api/3/myself");
  });

  test("GET sends bearer auth, Accept header, and parses the JSON body", async () => {
    const calls: RecordedCall[] = [];
    const client = new JiraClient({
      baseUrl: "https://example.atlassian.net",
      token: "secret-token",
      fetch: mockFetch([() => jsonResponse({ key: "PROJ-1", id: "10001" })], calls),
    });
    const issue = await client.request<{ key: string; id: string }>("GET", ISSUE_PATH, {
      pathParams: { issueIdOrKey: "PROJ-1" },
      query: { fields: "summary" },
    });
    expect(issue).toEqual({ key: "PROJ-1", id: "10001" });
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe("https://example.atlassian.net/rest/api/3/issue/PROJ-1?fields=summary");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.body).toBeUndefined();
  });

  test("POST serialises the body as JSON and uses basic auth when configured", async () => {
    const calls: RecordedCall[] = [];
    const client = new JiraClient({
      baseUrl: "https://example.atlassian.net",
      email: "dev@example.com",
      apiToken: "api-token",
      fetch: mockFetch([() => jsonResponse({ id: "10002", key: "PROJ-2" }, 201)], calls),
    });
    const created = await client.request<{ id: string }>("POST", "/rest/api/3/issue", {
      body: { fields: { summary: "Hello" } },
    });
    expect(created.id).toBe("10002");
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe(`Basic ${btoa("dev@example.com:api-token")}`);
    expect(call?.body).toBe(JSON.stringify({ fields: { summary: "Hello" } }));
  });

  test("retries 429 responses and honours Retry-After before succeeding", async () => {
    const calls: RecordedCall[] = [];
    const client = new JiraClient({
      baseUrl: "https://example.atlassian.net",
      maxRetries: 2,
      baseDelayMs: 1,
      fetch: mockFetch(
        [
          () => jsonResponse({ message: "slow down" }, 429, { "Retry-After": "0" }),
          () => jsonResponse({ id: "1", key: "PROJ-3" }, 200),
        ],
        calls
      ),
    });
    const issue = await client.request<{ key: string }>("GET", ISSUE_PATH, { pathParams: { issueIdOrKey: "PROJ-3" } });
    expect(issue.key).toBe("PROJ-3");
    expect(calls).toHaveLength(2);
  });

  test("throws ApiError with status and body for non-retryable failures", async () => {
    const client = new JiraClient({
      baseUrl: "https://example.atlassian.net",
      fetch: mockFetch([() => jsonResponse({ errorMessages: ["Issue does not exist"] }, 404)]),
    });
    const error = await client
      .request("GET", ISSUE_PATH, { pathParams: { issueIdOrKey: "NOPE-1" } })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).body).toEqual({ errorMessages: ["Issue does not exist"] });
  });

  test("throws ApiError when a successful response contains malformed JSON", async () => {
    const client = new JiraClient({
      baseUrl: "https://example.atlassian.net",
      fetch: mockFetch([() => new Response("{not-json", { status: 200 })]),
    });
    const error = await client.request("GET", "/rest/api/3/myself").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toBe("Malformed JSON response");
  });

  test("rejects CRLF injection in header values", async () => {
    const client = new JiraClient({
      baseUrl: "https://example.atlassian.net",
      headers: { "X-Test": "value\r\nInjected: 1" },
      fetch: mockFetch([() => jsonResponse({})]),
    });
    await expect(client.request("GET", "/rest/api/3/myself")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("times out slow requests through AbortController", async () => {
    const hangingFetch: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new JiraClient({
      baseUrl: "https://example.atlassian.net",
      timeoutMs: 5,
      maxRetries: 0,
      fetch: hangingFetch,
    });
    await expect(client.request("GET", "/rest/api/3/myself")).rejects.toThrow("aborted");
  });

  test("callOperation resolves an operationId and rejects unknown ones", async () => {
    const calls: RecordedCall[] = [];
    const client = new JiraClient({
      baseUrl: "https://example.atlassian.net",
      fetch: mockFetch([() => jsonResponse({ id: "1", key: "PROJ-4" })], calls),
    });
    const issue = await client.callOperation<{ key: string }>("getIssue", { pathParams: { issueIdOrKey: "PROJ-4" } });
    expect(issue.key).toBe("PROJ-4");
    expect(calls[0]?.url).toBe("https://example.atlassian.net/rest/api/3/issue/PROJ-4");
    await expect(client.callOperation("nope")).rejects.toThrow("Unknown operationId: nope");
  });

  test("createClient returns a configured JiraClient", () => {
    const client = createClient({ baseUrl: "https://other.atlassian.net" });
    expect(client).toBeInstanceOf(JiraClient);
    expect(client.baseUrl).toBe("https://other.atlassian.net");
  });
});

describe("endpoint manifest", () => {
  test("covers the Jira Cloud REST API surface without duplicate routes", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThanOrEqual(499);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "POST", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS"]).toContain(endpoint.method);
    }
  });
});

describe("MCP server", () => {
  test("exposes one strictly validated tool with an executable handler per endpoint", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
      expect(tool.inputSchema.safeParse({ unknownField: 1 }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("tool catalogue mirrors the SDK endpoint manifest exactly", () => {
    const sdk = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const mcp = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(mcp.size).toBe(sdk.size);
    for (const key of sdk) {
      expect(mcp.has(key)).toBe(true);
    }
  });

  test("handler executes the bound SDK operation and returns text content", async () => {
    const calls: RecordedCall[] = [];
    const client = new JiraClient({
      baseUrl: "https://example.atlassian.net",
      fetch: mockFetch([() => jsonResponse({ key: "PROJ-5", id: "5" })], calls),
    });
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.operationId === "getIssue");
    expect(tool).toBeDefined();
    const result = await (tool as (typeof tools)[number]).handler({
      pathParams: { issueIdOrKey: "PROJ-5" },
      query: { fields: "summary" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ key: "PROJ-5", id: "5" }));
    expect(calls[0]?.url).toBe("https://example.atlassian.net/rest/api/3/issue/PROJ-5?fields=summary");
  });

  test("handler reports schema violations and API failures as error results", async () => {
    const client = new JiraClient({
      baseUrl: "https://example.atlassian.net",
      fetch: mockFetch([() => jsonResponse({ errorMessages: ["gone"] }, 404)]),
    });
    const server = createMcpServer(client);
    const invalid = await server.callTool("getIssue", { pathParams: { issueIdOrKey: "PROJ-6" }, extra: true });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("getIssue", { pathParams: { issueIdOrKey: "PROJ-6" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404: ")).toBe(true);

    const unknown = await server.callTool("does-not-exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("listTools returns name, description and schema for every tool", () => {
    const server = createMcpServer(new JiraClient({ baseUrl: "https://example.atlassian.net" }));
    const listed = server.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });
});
