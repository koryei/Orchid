import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  getEndpoint,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, buildInputSchema, createMcpServer, createMcpTools, pathParamNames } from "../src/mcp";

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

const specPath = join(
  dirname(import.meta.path),
  "..",
  "..",
  "..",
  "specs",
  "valid",
  "apisguru-apis-dracoon.team-4.42.3-openapi.json"
);

function specEndpoints(): string[] {
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as {
    paths: Record<string, Record<string, unknown>>;
  };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const keys: string[] = [];
  for (const [route, operations] of Object.entries(doc.paths)) {
    for (const method of methods) {
      if (operations[method] && typeof operations[method] === "object") {
        keys.push(`${method.toUpperCase()} ${route}`);
      }
    }
  }
  return keys;
}

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    const expected = specEndpoints();
    const actual = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(actual).toEqual(expected);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(250);
    expect(new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("getEndpoint resolves operation ids and rejects unknown ones", () => {
    const endpoint = getEndpoint("ping");
    expect(endpoint.method).toBe("GET");
    expect(endpoint.path).toBe("/v4/auth/ping");
    expect(() => getEndpoint("doesNotExist")).toThrow("Unknown operation");
  });
});

describe("OrchidClient", () => {
  test("call sends method, auth header and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ authMethods: ["basic"] }));
    const client = new OrchidClient({ fetch, token: "session-token" });
    const result = await client.call<{ authMethods: string[] }>("requestAuthConfig");
    expect(result).toEqual({ authMethods: ["basic"] });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://dracoon.team/api/v4/system/config/settings/auth");
    expect(calls[0]?.headers.get("X-Sds-Auth-Token")).toBe("session-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("call substitutes path parameters and serializes query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 7 }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.call("requestNode", {
      path: { node_id: 7 },
      query: { offset: 0, limit: 10, empty: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v4/nodes/7");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.has("empty")).toBe(false);
  });

  test("call sends a JSON body and service token for write operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 1 }, 201));
    const client = new OrchidClient({ fetch, serviceToken: "service-token" });
    await client.call("createGroup", { body: { name: "admins" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("X-Sds-Service-Token")).toBe("service-token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "admins" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("ping")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("ping").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("ping")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("ping")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("ping", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unresolved path templates", () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/v4/auth/ping")).toThrow("Unsupported protocol");
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v4/nodes/{node_id}")).toThrow("Missing path parameter");
    const url = client.buildUrl("/v4/nodes/{node_id}", { node_id: "evil/../x" });
    expect(url.pathname).toBe("/api/v4/nodes/evil%2F..%2Fx");
  });

  test("blocks prototype pollution query keys and header CRLF injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/v4/auth/ping", {}, polluted)).toThrow("Illegal query parameter");
    await expect(
      client.call("ping", { headers: { "X-Test": "value\r\nInjected: 1" } })
    ).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(specEndpoints());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("path parameter extraction and schema shape follow the path template", () => {
    expect(pathParamNames("/v4/nodes/rooms/{room_id}/groups")).toEqual(["room_id"]);
    const schema = buildInputSchema({ method: "GET", path: "/v4/nodes/{node_id}", operationId: "requestNode" });
    expect(schema.safeParse({ node_id: 5 }).success).toBe(true);
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ node_id: 5, unexpected: true }).success).toBe(false);
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ expires: "2024-01-01" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "requestSystemTime");
    if (!tool) {
      throw new Error("requestSystemTime tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ expires: "2024-01-01" });
    expect(calls[0]?.url).toBe("https://dracoon.team/api/v4/public/time");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("requestNode", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("requestNode", { node_id: 1 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text).toContain("HTTP 401");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
