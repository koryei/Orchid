import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import {
  MCP_TOOLS,
  buildInputSchema,
  createMcpServer,
  createMcpTools,
  pathParamNames,
  type McpToolResult,
} from "../src/mcp";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function mockFetch(
  handler: (call: RecordedCall, index: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchFn: FetchLike = async (input, init) => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return handler(call, calls.length - 1);
  };
  return { fetch: fetchFn, calls };
}

const BASE = "https://pi.example.com/piwebapi";

describe("OrchidClient", () => {
  test("GET / sends an Accept header and parses the JSON landing page", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ Links: { AssetServers: "/assetservers" } }));
    const client = createClient({ baseUrl: BASE, fetch });
    const home = await client.call<{ Links: { AssetServers: string } }>("GET /");
    expect(home.Links.AssetServers).toBe("/assetservers");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("substitutes and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ WebId: "abc" }));
    const client = new OrchidClient({ baseUrl: BASE, fetch });
    await client.call("GET /analyses/{webId}", { pathParams: { webId: "a/b c" } });
    expect(calls[0]?.url).toBe(`${BASE}/analyses/a%2Fb%20c`);
  });

  test("serializes scalar and repeated query parameters", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse([]));
    const client = new OrchidClient({ baseUrl: BASE, fetch });
    await client.call("GET /elements/{webId}/elements", {
      pathParams: { webId: "W1" },
      query: { maxCount: 10, searchFullHierarchy: true, nameFilter: ["a", "b"], empty: "" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/piwebapi/elements/W1/elements");
    expect(url.searchParams.get("maxCount")).toBe("10");
    expect(url.searchParams.get("searchFullHierarchy")).toBe("true");
    expect(url.searchParams.getAll("nameFilter")).toEqual(["a", "b"]);
    expect(url.searchParams.has("empty")).toBe(false);
  });

  test("POST sends the JSON body and a Content-Type header", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ Id: "s1" }, 201));
    const client = new OrchidClient({ baseUrl: BASE, fetch });
    await client.call("POST /elements/searchbyattribute", { body: { Attribute: "Name" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe('{"Attribute":"Name"}');
  });

  test("retries 429 responses honoring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, index) =>
      index === 0
        ? jsonResponse({ Message: "slow down" }, 429, { "Retry-After": "0" })
        : jsonResponse({ ok: true })
    );
    const client = new OrchidClient({ baseUrl: BASE, fetch, maxRetries: 1, baseDelayMs: 1 });
    const result = await client.call<{ ok: boolean }>("GET /system/status");
    expect(result.ok).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 responses and gives up with an ApiError", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ Message: "unavailable" }, 503));
    const client = new OrchidClient({ baseUrl: BASE, fetch, maxRetries: 2, baseDelayMs: 1 });
    let caught: unknown = null;
    try {
      await client.call("GET /system/versions");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(503);
    expect(calls).toHaveLength(3);
  });

  test("does not retry a 404 and surfaces the parsed error body", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ Errors: ["not found"] }, 404));
    const client = new OrchidClient({ baseUrl: BASE, fetch });
    let caught: unknown = null;
    try {
      await client.call("GET /points/{webId}", { pathParams: { webId: "missing" } });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(404);
    expect((caught as ApiError).body).toEqual({ Errors: ["not found"] });
    expect(calls).toHaveLength(1);
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new OrchidClient({ baseUrl: BASE, fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    let caught: unknown = null;
    try {
      await client.call("GET /channels/instances");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toBe("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = new OrchidClient({ baseUrl: BASE, fetch, headers: { "X-Bad": "a\r\nb" } });
    let caught: unknown = null;
    try {
      await client.call("GET /");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toContain("CRLF");
  });

  test("rejects cross-origin base URLs (SSRF guard)", () => {
    const client = new OrchidClient({ baseUrl: BASE });
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow("URL origin mismatch");
    expect(client.buildUrl("/system/status").href).toBe(`${BASE}/system/status`);
  });

  test("rejects a missing path parameter", () => {
    const client = new OrchidClient({ baseUrl: BASE });
    expect(() => client.buildUrl("/analyses/{webId}")).toThrow('Missing required path parameter "webId"');
  });

  test("findEndpoint resolves operationIds and rejects unknown operations", () => {
    const client = new OrchidClient({ baseUrl: BASE });
    const endpoint = client.findEndpoint("GET /");
    expect(endpoint.method).toBe("GET");
    expect(endpoint.path).toBe("/");
    expect(() => client.findEndpoint("GET /nope")).toThrow("Unknown operation");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict schemas", () => {
    expect(MCP_TOOLS.length).toBeGreaterThan(400);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path parameters become required schema fields", () => {
    const schema = buildInputSchema("/analyses/{webId}/securityentries/{name}");
    expect(pathParamNames("/analyses/{webId}/securityentries/{name}")).toEqual(["webId", "name"]);
    expect(schema.safeParse({ webId: "W", name: "N" }).success).toBe(true);
    expect(schema.safeParse({ webId: "W" }).success).toBe(false);
  });

  test("callTool invokes the SDK handler and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ Links: {} }));
    const client = new OrchidClient({ baseUrl: BASE, fetch });
    const server = createMcpServer(client);
    expect(server.tools.length).toBe(MCP_TOOLS.length);

    const tool = server.tools.find((entry) => entry.path === "/analyses/{webId}" && entry.method === "GET");
    expect(tool).toBeDefined();

    const result = await server.callTool(tool?.name ?? "", {
      webId: "W1",
      query: { selectedFields: "Name" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"Links":{}}');
    expect(calls[0]?.url).toBe(`${BASE}/analyses/W1?selectedFields=Name`);
  });

  test("callTool reports schema errors and unknown tools as isError", async () => {
    const client = new OrchidClient({ baseUrl: BASE });
    const server = createMcpServer(client);
    const tool = server.tools.find((entry) => entry.path === "/analyses/{webId}" && entry.method === "GET");
    const bad = await server.callTool(tool?.name ?? "", {});
    expect(bad.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });

  test("callTool surfaces HTTP failures as isError with the status prefix", async () => {
    const { fetch } = mockFetch(() => jsonResponse({ Errors: ["denied"] }, 401));
    const client = new OrchidClient({ baseUrl: BASE, fetch });
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.path === "/system/userinfo");
    expect(tool).toBeDefined();
    const result: McpToolResult = await tool?.handler({}) ?? { content: [] };
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("401:")).toBe(true);
  });
});
