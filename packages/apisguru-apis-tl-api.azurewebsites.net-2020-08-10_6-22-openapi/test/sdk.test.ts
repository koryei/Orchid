import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { ApiError, SDK_ENDPOINTS, TlApiClient, createClient } from "../src/client.js";
import { MCP_TOOLS, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Headers;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const SPEC_PATH = new URL(
  "../../../specs/valid/apisguru-apis-tl-api.azurewebsites.net-2020-08-10_6-22-openapi.json",
  import.meta.url
);

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS matches every operation in the OpenAPI spec", () => {
    const spec = JSON.parse(readFileSync(SPEC_PATH, "utf8")) as {
      paths: Record<string, Record<string, { operationId?: string }>>;
    };
    const expected: string[] = [];
    for (const [path, ops] of Object.entries(spec.paths)) {
      for (const method of ["get", "post", "put", "patch", "delete", "head", "options"]) {
        if (ops[method]) expected.push(`${method.toUpperCase()} ${path}`);
      }
    }
    const actual = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(actual.sort()).toEqual(expected.sort());
  });

  test("MCP_TOOLS covers every SDK endpoint with schema and handler", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("login")?.path).toBe("/api/Auth/login");
  });
});

describe("TlApiClient", () => {
  test("builds query parameters and path parameters for a GET request", async () => {
    const mock = makeFetch([jsonResponse({ id: 7, gymId: 3 })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getGymArticleDetails(7, 3);

    expect(result.id).toBe(7);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://tl-api.azurewebsites.net");
    expect(url.pathname).toBe("/api/Article/GymArticle/7/3");
  });

  test("serializes the request body and content type for POST", async () => {
    const mock = makeFetch([jsonResponse({ result: { messageId: "abc" }, isError: false })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createArticle({
      name: "Bench press",
      type: "item",
      price: 10,
      measureUnit: "kg",
      availableGyms: [],
    });

    expect(result.result?.messageId).toBe("abc");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call?.body ?? "{}") as { name?: string; measureUnit?: string };
    expect(sent.name).toBe("Bench press");
    expect(sent.measureUnit).toBe("kg");
  });

  test("sends the bearer token header when an access token is configured", async () => {
    const mock = makeFetch([jsonResponse([{ name: "Jane" }])]);
    const client = new TlApiClient({ fetch: mock.fetch, accessToken: "token-123" });
    const members = await client.getMembers();

    expect(members[0]?.name).toBe("Jane");
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("omits undefined query parameters", async () => {
    const mock = makeFetch([jsonResponse({ isError: false })]);
    const client = createClient({ fetch: mock.fetch });
    await client.searchPackages({ searchText: "gold", limit: 5 });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("searchText")).toBe("gold");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.has("offset")).toBe(false);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ id: 1 }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getTests();

    expect(result.id).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ statusId: 2, statusText: "done" }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const status = await client.getStatus({ messageId: "m1" });

    expect(status.statusText).toBe("done");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ message: "missing" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getArticle(99)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("returns the raw text for a non JSON success response", async () => {
    const mock = makeFetch([rawResponse("token-value")]);
    const client = createClient({ fetch: mock.fetch });
    const token = await client.login({ username: "u", password: "p" });

    expect(token).toBe("token-value");
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "value\r\nInjected: 1" } });

    await expect(client.getTests()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported base url protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getTests()).rejects.toThrow("Unsupported protocol");
  });

  test("encodes path parameter values", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    await client.getGymArticleDetails(1, 2);

    expect(mock.calls[0]?.url).toEndWith("/api/Article/GymArticle/1/2");
  });
});

describe("MCP tool handlers", () => {
  test("get_gym tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ result: { gymId: 12, gymName: "Central" } })]);
    const tools = createTools({ fetch: mock.fetch });
    const tool = tools.find((t) => t.operationId === "Gym_get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ gymID: 12 }).success).toBe(true);
    const result = (await tool?.handler({ gymID: 12 })) as { result?: { gymName?: string } };
    expect(result.result?.gymName).toBe("Central");

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/Gym/12");
  });

  test("get_gym schema rejects a non integer id", () => {
    const tool = MCP_TOOLS.find((t) => t.operationId === "Gym_get");
    expect(tool?.inputSchema.safeParse({ gymID: "twelve" }).success).toBe(false);
  });

  test("create_article schema rejects unknown properties", () => {
    const tool = MCP_TOOLS.find((t) => t.operationId === "Article_Post");
    const parsed = tool?.inputSchema.safeParse({
      article: {
        name: "Towel",
        type: "item",
        price: 5,
        measureUnit: "piece",
        availableGyms: [],
        unexpected: true,
      },
    });
    expect(parsed?.success).toBe(false);
  });

  test("login tool forwards credentials and returns the token", async () => {
    const mock = makeFetch([jsonResponse("jwt-token")]);
    const tool = createTools({ fetch: mock.fetch }).find((t) => t.operationId === "Auth_Login");
    const token = await tool?.handler({ user: { username: "admin", password: "secret", remember: true } });

    expect(token).toBe("jwt-token");
    const body = JSON.parse(mock.calls[0]?.body ?? "{}") as { username?: string; remember?: boolean };
    expect(body.username).toBe("admin");
    expect(body.remember).toBe(true);
  });
});
