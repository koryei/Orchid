import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiError, DfareportingClient, SDK_ENDPOINTS, buildUrl, encodePathSegment, pathParams } from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

interface Captured {
  method: string;
  path: string;
  search: string;
  contentType: string | null;
  body: string;
}

const captured: Captured[] = [];
let hits = 0;
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? "" : await request.text();
      captured.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        contentType: request.headers.get("content-type"),
        body,
      });
      hits += 1;
      if (url.pathname.endsWith("/retry-me") && hits < 3) {
        return new Response(JSON.stringify({ error: "busy" }), {
          status: 503,
          headers: { "content-type": "application/json", "retry-after": "0" },
        });
      }
      if (url.pathname.endsWith("/missing")) {
        return new Response(JSON.stringify({ message: "gone" }), { status: 404 });
      }
      return new Response(JSON.stringify({ ok: true, path: url.pathname, search: url.search, body }), {
        headers: { "content-type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function client(): DfareportingClient {
  return new DfareportingClient({ baseUrl, accessToken: "test-token", maxRetries: 3, baseDelayMs: 1 });
}

describe("dfareporting sdk", () => {
  test("exposes a non-trivial endpoint manifest", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThanOrEqual(5);
    const first = SDK_ENDPOINTS[0];
    expect(typeof first?.method).toBe("string");
    expect(first?.path.startsWith("/")).toBe(true);
    expect(typeof first?.operationId).toBe("string");
  });

  test("performs a real GET request and parses JSON", async () => {
    const result = await client().request<{ ok: boolean }>("GET", "/userprofiles");
    expect(result.ok).toBe(true);
    const last = captured[captured.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.path).toBe("/userprofiles");
  });

  test("substitutes and encodes path parameters", async () => {
    await client().request("GET", "/userprofiles/{profileId}", { profileId: "1234" });
    expect(captured[captured.length - 1]?.path).toBe("/userprofiles/1234");
    expect(pathParams("/a/{id}/b/{other}")).toEqual(["id", "other"]);
    expect(() => encodePathSegment("../etc/passwd")).toThrow();
    expect(encodePathSegment("a b")).toBe("a%20b");
  });

  test("serializes query parameters including repeated arrays", async () => {
    await client().request("GET", "/userprofiles/{profileId}/ads", { profileId: "9" }, {
      query: { maxResults: 5, active: true, ids: ["1", "2"], missing: undefined },
    });
    const last = captured[captured.length - 1];
    expect(last?.search).toBe("?maxResults=5&active=true&ids=1&ids=2");
  });

  test("sends a JSON body for mutating operations", async () => {
    await client().request("POST", "/userprofiles/{profileId}/campaigns", { profileId: "7" }, { body: { name: "Q3" } });
    const last = captured[captured.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.contentType).toContain("application/json");
    expect(last?.body).toBe('{"name":"Q3"}');
  });

  test("retries transient 503 responses and then succeeds", async () => {
    hits = 0;
    const result = await client().request<{ ok: boolean }>("GET", "/retry-me");
    expect(result.ok).toBe(true);
    expect(hits).toBe(3);
  });

  test("raises ApiError on a non-retryable status", async () => {
    const error = await client()
      .request("GET", "/missing")
      .catch((reason: unknown) => reason);
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).status).toBe(404);
  });

  test("rejects URLs that escape the configured origin", () => {
    expect(() => buildUrl("http://127.0.0.1:1", "/a/{id}", { id: "x/../y" })).toThrow();
  });
});

describe("dfareporting mcp tools", () => {
  test("every tool has a strict schema with safeParse and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      const empty = tool.inputSchema.safeParse({});
      expect(empty.success).toBe(pathParams(tool.path).length === 0);
    }
  });

  test("input schemas require every path parameter", () => {
    const tool = MCP_TOOLS.find((candidate) => pathParams(candidate.path).length >= 2);
    expect(tool).toBeDefined();
    const names = pathParams(tool?.path ?? "");
    const complete: Record<string, string> = {};
    for (const name of names) complete[name] = "1";
    expect(tool?.inputSchema.safeParse(complete).success).toBe(true);
    const [first, ...rest] = names;
    expect(tool?.inputSchema.safeParse({ [first ?? ""]: "1", ...Object.fromEntries(rest.map((n) => [n, "1"]).slice(0, -1)) }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...complete, extra: "nope" }).success).toBe(false);
  });

  test("tool handlers execute against the mock server", async () => {
    const context = createToolContext({ baseUrl, accessToken: "test-token" });
    const tool = MCP_TOOLS.find((candidate) => candidate.operationId === "dfareporting.userProfiles.list");
    expect(tool).toBeDefined();
    const result = await callTool(tool?.name ?? "", { query: { maxResults: 3 } }, context);
    expect((result as { ok: boolean }).ok).toBe(true);
    const last = captured[captured.length - 1];
    expect(last?.path).toBe("/userprofiles");
    expect(last?.search).toBe("?maxResults=3");
  });

  test("unknown tool names are rejected", async () => {
    const context = createToolContext({ baseUrl });
    const error = await callTool("does_not_exist", {}, context).catch((reason: unknown) => reason);
    expect(error instanceof Error).toBe(true);
  });
});
