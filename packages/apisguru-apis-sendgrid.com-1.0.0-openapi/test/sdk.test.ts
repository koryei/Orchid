import { describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toToolName } from "../src/mcp";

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
    const raw = input instanceof Request ? input.url : String(input);
    const url = new URL(raw);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const SPEC = path.join(process.cwd(), "specs/valid/apisguru-apis-sendgrid.com-1.0.0-openapi.json");
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

interface Operation {
  operationId?: string;
}

function specEndpointKeys(): string[] {
  const doc: { paths?: Record<string, Record<string, Operation | undefined>> } = JSON.parse(
    fs.readFileSync(SPEC, "utf8")
  );
  const keys: string[] = [];
  for (const [p, ops] of Object.entries(doc.paths ?? {})) {
    for (const m of METHODS) {
      if (ops[m] && typeof ops[m] === "object") {
        keys.push(`${m.toUpperCase()} ${p}`);
      }
    }
  }
  return keys.sort();
}

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI paths and methods with unique operationIds", () => {
    const expected = specEndpointKeys();
    const actual = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(actual).toEqual(expected);
    const ids = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });

  test("endpoint() resolves operations by operationId", () => {
    const client = new OrchidClient();
    expect(client.endpoint("POST_mail-send")).toEqual({
      method: "POST",
      path: "/mail/send",
      operationId: "POST_mail-send",
    });
    expect(client.endpoint("nope")).toBeUndefined();
  });
});

describe("OrchidClient", () => {
  test("GET request hits base URL with bearer auth and JSON accept header", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: [] }));
    const client = createClient({ fetch, apiKey: "SG.test" });
    const res = await client.get("/api_keys", { query: { limit: 5 } });
    expect(res.status).toBe(200);
    expect(res.data).toEqual({ result: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/api_keys");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer SG.test");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("POST substitutes path placeholders, encodes them and serialises the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 1 }, 201));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/v3" });
    await client.request("POST", "/asm/groups/{group_id}/suppressions/{email}", {
      path: { group_id: 42, email: "a+b@example.com" },
      body: { recipient_emails: ["x@example.com"] },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/asm/groups/42/suppressions/a%2Bb%40example.com");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ recipient_emails: ["x@example.com"] });
  });

  test("missing path parameter throws before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.get("/alerts/{alert_id}")).rejects.toThrow("Missing required path parameter: alert_id");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: ["slow down"] }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get("/stats")).resolves.toMatchObject({ data: { ok: true } });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with status and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: ["down"] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get("/stats").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: ["down"] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: ["bad key"] }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get("/user/profile")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful JSON response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.get("/scopes")).rejects.toThrow("Malformed JSON response");
  });

  test("returns plain text bodies untouched", async () => {
    const { fetch } = mockFetch(() => new Response("id,clicks\n1,10", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const res = await client.get<string>("/marketing/stats/singlesends/export");
    expect(res.data).toBe("id,clicks\n1,10");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.get("/stats", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/stats")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "value\r\nInjected: 1" } });
    await expect(client.get("/stats")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("fillPath encodes values and leaves static segments intact", () => {
    expect(fillPath("/user/webhooks/parse/settings/{hostname}", { hostname: "ex ample.com" })).toBe(
      "/user/webhooks/parse/settings/ex%20ample.com"
    );
    expect(fillPath("/stats")).toBe("/stats");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const expected = specEndpointKeys();
    expect(MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort()).toEqual(expected);
    const names = new Set(MCP_TOOLS.map((t) => t.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool names are deterministic snake_case identifiers", () => {
    expect(toToolName("GET_access_settings-activity")).toBe("get_access_settings_activity");
    expect(toToolName("post_/designs")).toBe("post_designs");
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ nickname: "Example" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.path === "/marketing/senders" && entry.method === "POST");
    if (!tool) {
      throw new Error("POST /marketing/senders tool missing");
    }
    const result = await tool.handler({ body: { nickname: "Example" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"nickname":"Example"}');
    expect(calls[0]?.method).toBe("POST");
  });

  test("handler reports validation errors and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: ["bad key"] }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool(MCP_TOOLS[0]?.name ?? "", { unexpected: true });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool(MCP_TOOLS[0]?.name ?? "", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
