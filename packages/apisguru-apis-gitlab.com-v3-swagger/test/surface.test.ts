import { describe, expect, test } from "bun:test";
import * as orchid from "../src/index";
import {
  ApiError,
  OPERATIONS_BY_ID,
  OrchidClient,
  SDK_ENDPOINTS,
  TimeoutError,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { SafeOrchidClient, createSafeClient } from "../src/safe-client";
import {
  SecurityError,
  assertBoundedString,
  assertSafeKeys,
  redactDeep,
  safeErrorMessage,
} from "../src/security";
import { TokenProvider } from "../src/token-provider";

interface Call {
  url: URL;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (call: Call) => Response): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const call: Call = {
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    };
    calls.push(call);
    return handler(call);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("public surface", () => {
  test("index re-exports the client, MCP, hardened client, token provider and security helpers", () => {
    expect(orchid.OrchidClient).toBe(OrchidClient);
    expect(orchid.createClient).toBe(createClient);
    expect(orchid.SafeOrchidClient).toBe(SafeOrchidClient);
    expect(orchid.createSafeClient).toBe(createSafeClient);
    expect(orchid.TokenProvider).toBe(TokenProvider);
    expect(typeof orchid.createTokenProvider).toBe("function");
    expect(typeof orchid.assertSafePathParam).toBe("function");
    expect(orchid.MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    expect(orchid.MCP_SERVER.tools.length).toBe(SDK_ENDPOINTS.length);
  });

  test("OPERATIONS_BY_ID resolves every operation of the manifest to its method and path", () => {
    expect(OPERATIONS_BY_ID.size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const found = OPERATIONS_BY_ID.get(endpoint.operationId);
      expect(found?.method).toBe(endpoint.method);
      expect(found?.path).toBe(endpoint.path);
    }
    const version = OPERATIONS_BY_ID.get("getV3Version");
    expect(version).toEqual({ method: "GET", path: "/v3/version", operationId: "getV3Version" });
    expect(OPERATIONS_BY_ID.get("getV3DoesNotExist")).toBeUndefined();
  });

  test("factories return instances of their documented classes", () => {
    expect(createClient()).toBeInstanceOf(OrchidClient);
    expect(createSafeClient()).toBeInstanceOf(SafeOrchidClient);
    expect(createSafeClient()).toBeInstanceOf(OrchidClient);
  });
});

describe("URL building", () => {
  test("keeps a base path prefix and normalises trailing slashes", () => {
    const withPrefix = new OrchidClient({ baseUrl: "https://gitlab.com/api/v4" });
    expect(withPrefix.buildUrl("/v3/version").pathname).toBe("/api/v4/v3/version");
    const trailing = new OrchidClient({ baseUrl: "https://gitlab.com/api/" });
    expect(trailing.buildUrl("v3/version").pathname).toBe("/api/v3/version");
    expect(trailing.buildUrl("v3/version").origin).toBe("https://gitlab.com");
  });

  test("appends the private token as a query parameter only when configured", () => {
    const header = new OrchidClient({ privateToken: "t1" });
    expect(header.buildUrl("/v3/version").searchParams.has("private_token")).toBe(false);
    const query = new OrchidClient({ privateToken: "t1", tokenQueryParam: "private_token" });
    expect(query.buildUrl("/v3/version").searchParams.get("private_token")).toBe("t1");
    const anonymous = new OrchidClient({ tokenQueryParam: "private_token" });
    expect(anonymous.buildUrl("/v3/version").searchParams.has("private_token")).toBe(false);
  });
});

describe("request pipeline", () => {
  test("per-call headers are merged over client headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, headers: { "X-Base": "base" }, maxRetries: 0 });
    await client.call("getV3Version", { options: { headers: { "X-Trace": "abc" } } });
    expect(calls[0]?.headers.get("X-Base")).toBe("base");
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("requestRaw exposes the status, text and parsed data of a successful response", async () => {
    const { fetch } = mockFetch(() => json({ id: 9 }, 200));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const raw = await client.requestRaw("getV3ProjectsId", { path: { id: 9 } });
    expect(raw.status).toBe(200);
    expect(raw.ok).toBe(true);
    expect(raw.text).toBe('{"id":9}');
    expect(raw.data).toEqual({ id: 9 });
  });

  test("ApiError and TimeoutError carry their metadata", () => {
    const api = new ApiError("boom", 500, { message: "boom" });
    expect(api.name).toBe("ApiError");
    expect(api.message).toBe("boom");
    expect(api.status).toBe(500);
    expect(api.body).toEqual({ message: "boom" });
    const timeout = new TimeoutError("slow", false);
    expect(timeout.name).toBe("TimeoutError");
    expect(timeout.timedOut).toBe(false);
    expect(timeout instanceof Error).toBe(true);
  });
});

describe("token provider", () => {
  const clock = (): number => 1_000_000;

  test("the default skew treats a token that expires soon as expired", () => {
    const provider = new TokenProvider({
      initial: { accessToken: "near", expiresAt: clock() + 20_000 },
      now: clock,
      refresh: async () => ({ accessToken: "fresh", expiresAt: clock() + 60_000 }),
    });
    expect(provider.isExpired()).toBe(true);
    const relaxed = new TokenProvider({
      initial: { accessToken: "near", expiresAt: clock() + 20_000 },
      now: clock,
      skewMs: 0,
      refresh: async () => ({ accessToken: "fresh", expiresAt: clock() + 60_000 }),
    });
    expect(relaxed.isExpired()).toBe(false);
  });

  test("snapshot and refreshCount describe the state before any refresh", () => {
    const provider = new TokenProvider({
      initial: { accessToken: "t0", refreshToken: "r0", expiresAt: clock() + 60_000 },
      now: clock,
      refresh: async () => ({ accessToken: "t1", expiresAt: clock() + 60_000 }),
    });
    expect(provider.snapshot().accessToken).toBe("t0");
    expect(provider.refreshCount).toBe(0);
  });

  test("invalidate keeps the refresh token and performs exactly one refresh", async () => {
    const seen: { value: string | undefined } = { value: undefined };
    const provider = new TokenProvider({
      initial: { accessToken: "t0", refreshToken: "r0", expiresAt: clock() + 60_000 },
      now: clock,
      skewMs: 0,
      refresh: async (refreshToken) => {
        seen.value = refreshToken;
        return { accessToken: "t1", refreshToken: "r1", expiresAt: clock() + 60_000 };
      },
    });
    provider.invalidate();
    expect(provider.isExpired()).toBe(true);
    expect(provider.snapshot().refreshToken).toBe("r0");
    const tokens = await Promise.all([provider.getToken(), provider.getToken(), provider.getToken()]);
    expect(seen.value).toBe("r0");
    expect(new Set(tokens)).toEqual(new Set(["t1"]));
    expect(provider.refreshCount).toBe(1);
    expect(provider.snapshot().refreshToken).toBe("r1");
  });
});

describe("security helpers", () => {
  test("assertBoundedString accepts short values and rejects oversized ones", () => {
    expect(assertBoundedString("ok", "label")).toBe("ok");
    expect(() => assertBoundedString("x".repeat(8193), "label")).toThrow(SecurityError);
  });

  test("assertSafeKeys rejects pollution keys", () => {
    expect(() => assertSafeKeys({ safe_key: 1 })).not.toThrow();
    const hostile = JSON.parse('{"__proto__": 1}') as Record<string, unknown>;
    expect(() => assertSafeKeys(hostile)).toThrow(SecurityError);
  });

  test("redactDeep renames unsafe keys and redacts secrets in nested values", () => {
    const hostile = JSON.parse('{"__proto__": "private_token=leaked", "list": ["glpat-abcdef123456"]}') as Record<
      string,
      unknown
    >;
    const redacted = redactDeep(hostile) as Record<string, unknown>;
    expect(Object.keys(redacted)).toContain("redacted_key");
    expect(JSON.stringify(redacted)).not.toContain("leaked");
    expect(JSON.stringify(redacted)).not.toContain("glpat-abcdef123456");
  });

  test("safeErrorMessage caps the message length", () => {
    const message = safeErrorMessage(new Error("x".repeat(1000)));
    expect(message.length).toBe(512);
    expect(safeErrorMessage("not an error")).toBe("Unknown error");
  });
});

describe("MCP catalogue", () => {
  test("tool names are normalised, unique and lowercase", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(/^[a-z0-9_]+$/.test(name)).toBe(true);
    }
    const trigger = MCP_TOOLS.find(
      (tool) => tool.operationId === "postV3ProjectsId(refRef)triggerBuilds"
    );
    expect(trigger?.name).toBe("post_v3_projects_id_ref_ref_trigger_builds");
  });

  test("each tool description names its method, path and operationId", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.description).toBe(`${tool.method} ${tool.path} (${tool.operationId})`);
    }
  });

  test("path parameters are required by the generated schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "postV3ProjectsId(refRef)triggerBuilds");
    if (!tool) {
      throw new Error("trigger builds tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ id: 1 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ id: 1, ref: "main" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ id: 1, ref: "main", extra: true }).success).toBe(false);
  });

  test("listTools mirrors the catalogue and unknown tools fail cleanly", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => json([]) }));
    const listed = server.listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    expect(listed[0]?.name).toBe(MCP_TOOLS[0]?.name);
    expect(typeof listed[0]?.inputSchema.safeParse).toBe("function");
    const unknown = await server.callTool("no_such_tool", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool");
  });

  test("callTool dispatches a path operation and returns its JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 4, name: "kept" }));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("get_v3_projects_id", { id: 4 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"id":4,"name":"kept"}');
    expect(calls[0]?.url.pathname).toBe("/api/v3/projects/4");
    expect(calls[0]?.method).toBe("GET");
  });
});
