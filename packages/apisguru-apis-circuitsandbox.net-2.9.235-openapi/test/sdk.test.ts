import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  queryParamsOf,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameOf } from "../src/mcp";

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

const specPath = path.resolve(
  import.meta.dir,
  "../../../specs/valid/apisguru-apis-circuitsandbox.net-2.9.235-openapi.json"
);

interface SpecDocument {
  paths: Record<string, Record<string, { operationId?: string }>>;
}

function specEndpoints(): string[] {
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as SpecDocument;
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const keys: string[] = [];
  for (const [p, ops] of Object.entries(doc.paths)) {
    for (const m of methods) {
      if (ops[m]) {
        keys.push(`${m.toUpperCase()} ${p}`);
      }
    }
  }
  return keys.sort();
}

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    const actual = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(actual).toEqual(specEndpoints());
    expect(new Set(actual).size).toBe(actual.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("declares required query parameters from the spec", () => {
    const required = queryParamsOf("getConversationsById")
      .filter(([, , isRequired]) => isRequired)
      .map(([name]) => name);
    expect(required).toEqual(["convIds"]);
    expect(queryParamsOf("getConversations").every(([, , isRequired]) => !isRequired)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("substitutes path parameters and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ convId: "c-1", type: "GROUP" }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const conversation = await client.call<{ convId: string }>("getConversationbyId", {
      path: { convId: "c 1/2" },
    });
    expect(conversation.convId).toBe("c-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://circuitsandbox.net/rest/v2/conversations/c%201%2F2");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("explodes array query parameters and skips undefined ones", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch });
    await client.call("getSpacesByIds", { query: { ids: ["a", "b"], results: undefined } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/rest/v2/spaces/ids");
    expect(url.searchParams.getAll("ids")).toEqual(["a", "b"]);
  });

  test("encodes form bodies as application/x-www-form-urlencoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ labelId: "l-1" }));
    const client = new OrchidClient({ fetch });
    await client.call("assignLabel", {
      path: { convId: "conv-9" },
      body: { label: "urgent" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://circuitsandbox.net/rest/v2/conversations/conv-9/label");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.body).toBe("label=urgent");
  });

  test("rejects calls that omit a required parameter before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("getPresence")).rejects.toThrow(
      'Missing required query parameter "userIds"'
    );
    await expect(client.call("assignLabel", { path: { convId: "c" } })).rejects.toThrow(
      'Missing required body field "label"'
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ userId: "u-1" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("getPresence", { query: { userIds: ["u-1"] } })).resolves.toEqual([
      { userId: "u-1" },
    ]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("getProfile").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("getWebHook")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("getSpaces")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("getSpaces", { options: { signal: controller.signal } })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols, missing path params and unknown operations", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test/rest" });
    expect(() => client.buildUrl("/spaces")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.buildUrl("/spaces/{id}/join")).toThrow('Missing path parameter "id"');
    await expect(httpsClient.call("nope")).rejects.toThrow("Unknown operation: nope");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.call("getSpaces")).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(specEndpoints());
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("tool names are unique snake_case identifiers", () => {
    expect(toolNameOf("getConversationbyId")).toBe("get_conversationby_id");
    expect(toolNameOf("v2GetDeviceInfos")).toBe("v2_get_device_infos");
    for (const tool of MCP_TOOLS) {
      expect(/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(tool.name)).toBe(true);
    }
  });

  test("handler executes the SDK call and returns the JSON payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ userId: "u-1", state: "AVAILABLE" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "getUserPresence");
    if (!tool) {
      throw new Error("getUserPresence tool missing");
    }
    const result = await tool.handler({ id: "u-1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ userId: "u-1", state: "AVAILABLE" });
    expect(calls[0]?.url).toBe("https://circuitsandbox.net/rest/v2/users/u-1/presence");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));

    const invalid = await server.callTool("search_user", {});
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const failure = await server.callTool("search_user", { name: "ada" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("passes query, path and body parameters to the right places", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("get_conversations", { results: 10, direction: "AFTER" });
    const listUrl = new URL(calls[0]?.url ?? "");
    expect(listUrl.searchParams.get("results")).toBe("10");
    expect(listUrl.searchParams.get("direction")).toBe("AFTER");

    await server.callTool("create_space_topic", { spaceId: "s-1", subject: "Hello", tags: ["a", "b"] });
    expect(calls[1]?.url).toBe("https://circuitsandbox.net/rest/v2/spaces/s-1/topic");
    const body = new URLSearchParams(calls[1]?.body ?? "");
    expect(body.get("subject")).toBe("Hello");
    expect(body.getAll("tags")).toEqual(["a", "b"]);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.name).toBe("apisguru-apis-circuitsandbox.net-2.9.235-openapi");
  });
});
