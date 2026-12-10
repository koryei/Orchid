import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import {
  ApiError,
  DEFAULT_BASE_URL,
  DisplayVideoClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

type Handler = (url: URL, init: RequestInit | undefined, call: number) => Response;

function mockFetch(handler: Handler): { fetch: FetchLike; calls: Recorded[] } {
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

const SPEC_RELATIVE = path.join(
  "specs",
  "valid",
  "apisguru-apis-googleapis.com-displayvideo-v2-openapi.json"
);

interface SpecDocument {
  paths?: Record<string, Record<string, unknown>>;
}

function specOperationKeys(): readonly string[] {
  const candidates = [
    path.join(process.cwd(), SPEC_RELATIVE),
    path.join(import.meta.dir, "..", "..", "..", "..", SPEC_RELATIVE),
  ];
  const specPath = candidates.find((candidate) => fs.existsSync(candidate));
  if (!specPath) {
    throw new Error(`OpenAPI spec not found at ${SPEC_RELATIVE}`);
  }
  const doc = JSON.parse(fs.readFileSync(specPath, "utf8")) as SpecDocument;
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const keys: string[] = [];
  for (const [specPathKey, operations] of Object.entries(doc.paths ?? {})) {
    for (const method of methods) {
      if (operations[method] && typeof operations[method] === "object") {
        keys.push(`${method.toUpperCase()} ${specPathKey}`);
      }
    }
  }
  return keys;
}

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations with no duplicates", () => {
    const expected = [...specOperationKeys()].sort();
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(expected.length).toBeGreaterThan(100);
    expect(new Set(actual).size).toBe(actual.length);
    expect([...actual].sort()).toEqual(expected);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("DisplayVideoClient", () => {
  test("builds same-origin URLs with path and query parameters", () => {
    const client = new DisplayVideoClient();
    const url = client.buildUrl(
      "/v2/advertisers/{advertiserId}/campaigns",
      { advertiserId: "42" },
      {
        pageSize: 10,
        filter: "entityStatus=\"ENTITY_STATUS_ACTIVE\"",
        lineItemIds: ["1", "2"],
        skip: undefined,
      }
    );
    expect(url.origin).toBe("https://displayvideo.googleapis.com");
    expect(url.pathname).toBe("/v2/advertisers/42/campaigns");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("entityStatus=\"ENTITY_STATUS_ACTIVE\"");
    expect(url.searchParams.getAll("lineItemIds")).toEqual(["1", "2"]);
    expect(url.searchParams.has("skip")).toBe(false);
    expect(DEFAULT_BASE_URL).toBe("https://displayvideo.googleapis.com");
  });

  test("rejects traversal, missing path params and unsupported protocols", () => {
    const client = new DisplayVideoClient();
    expect(() =>
      client.buildUrl("/v2/advertisers/{advertiserId}", { advertiserId: "../secret" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v2/advertisers/{advertiserId}", {})).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      new DisplayVideoClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2/users")
    ).toThrow("Unsupported protocol");
  });

  test("sends bearer credentials and executes a GET with query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ advertisers: [{ advertiserId: "1" }] }));
    const client = new DisplayVideoClient({ fetch, accessToken: "token-abc", apiKey: "key-123" });
    const result = await client.call("displayvideo.advertisers.list", {
      query: { partnerId: "7" },
    });
    expect(result).toEqual({ advertisers: [{ advertiserId: "1" }] });
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(call?.headers.get("X-Goog-Api-Key")).toBe("key-123");
    expect(new URL(call?.url ?? "").searchParams.get("partnerId")).toBe("7");
  });

  test("posts JSON bodies for mutating operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ campaignId: "9" }));
    const client = createClient({ fetch });
    const result = await client.request("POST", "/v2/advertisers/{advertiserId}/campaigns", {
      pathParams: { advertiserId: "5" },
      body: { displayName: "Spring", entityStatus: "ENTITY_STATUS_ACTIVE" },
    });
    expect(result).toEqual({ campaignId: "9" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      displayName: "Spring",
      entityStatus: "ENTITY_STATUS_ACTIVE",
    });
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ users: [] })
    );
    const client = new DisplayVideoClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("displayvideo.users.list")).resolves.toEqual({ users: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for non-retryable failures without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 404 } }, 404));
    const client = new DisplayVideoClient({ fetch, maxRetries: 3 });
    const error = await client
      .request("GET", "/v2/advertisers/{advertiserId}", { pathParams: { advertiserId: "1" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: 404 } });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects unknown operations and CRLF header injection", async () => {
    const client = new DisplayVideoClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("displayvideo.nope.nothing")).rejects.toThrow("Unknown operationId");
    await expect(client.request("GET", "/v2/unknown")).rejects.toThrow("Unknown operation");
    const injected = new DisplayVideoClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
    });
    await expect(injected.call("displayvideo.users.list")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per SDK endpoint", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("validates required path parameters", () => {
    const tool = MCP_TOOLS.find(
      (entry) => entry.operationId === "displayvideo.advertisers.campaigns.get"
    );
    if (!tool) {
      throw new Error("campaigns.get tool missing");
    }
    expect(tool.inputSchema.safeParse({ advertiserId: "1" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ advertiserId: "1", campaignId: "2" }).success).toBe(true);
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ campaignId: "77", displayName: "Launch" }));
    const tools = createMcpTools(new DisplayVideoClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.operationId === "displayvideo.advertisers.campaigns.get"
    );
    if (!tool) {
      throw new Error("campaigns.get tool missing");
    }
    const result = await tool.handler({ advertiserId: "1", campaignId: "77" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      campaignId: "77",
      displayName: "Launch",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/advertisers/1/campaigns/77");
  });

  test("reports HTTP failures and invalid input as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401 } }, 401));
    const server = createMcpServer(new DisplayVideoClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("advertisers_get", { advertiserId: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("advertisers_get", { advertiserId: "1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools fail and listTools matches the catalogue", async () => {
    const server = createMcpServer(
      new DisplayVideoClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-displayvideo-v2-openapi");
    expect(server.version).toBe("v2");
  });
});
