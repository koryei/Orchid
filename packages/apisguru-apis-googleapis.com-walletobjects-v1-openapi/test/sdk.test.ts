import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SDKError,
  WalletObjectsClient,
  appendQuery,
  callTool,
  findTool,
  parseRetryAfter,
  resolvePath,
} from "../src/index";

interface Recorded {
  method: string;
  path: string;
  query: string;
  body: string;
  auth: string | null;
}

const recorded: Recorded[] = [];
let hits = 0;
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" ? "" : await request.text();
      recorded.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        body,
        auth: request.headers.get("authorization"),
      });
      if (url.pathname.endsWith("/flaky")) {
        hits += 1;
        if (hits < 3) {
          return new Response(JSON.stringify({ error: "try again" }), {
            status: 429,
            headers: { "content-type": "application/json", "retry-after": "0" },
          });
        }
        return Response.json({ ok: true, attempts: hits });
      }
      if (url.pathname.endsWith("/boom")) {
        return new Response(JSON.stringify({ error: { code: 500 } }), {
          status: 500,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.pathname.endsWith("/text")) {
        return new Response("plain payload", {
          status: 200,
          headers: { "content-type": "text/plain" },
        });
      }
      return Response.json({ ok: true, method: request.method, path: url.pathname });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

describe("SDK endpoint manifest", () => {
  test("covers every spec operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(97);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("GET /walletobjects/v1/eventTicketClass")).toBe(true);
    expect(
      keys.has("POST /walletobjects/v1/transitObject/{resourceId}/uploadRotatingBarcodeValues")
    ).toBe(true);
  });

  test("MCP tools mirror the SDK manifest with real schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      if (!tool.path.includes("{")) {
        expect(tool.inputSchema.safeParse({}).success).toBe(true);
      }
    }
    const withPathTool = MCP_TOOLS.find((t) => t.path.includes("{resourceId}"));
    expect(withPathTool?.inputSchema.safeParse({ resourceId: "issuer-1.class-1" }).success).toBe(
      true
    );
    expect(withPathTool?.inputSchema.safeParse({}).success).toBe(false);
  });

  test("findTool returns undefined for unknown tool names", () => {
    expect(findTool("does_not_exist")).toBeUndefined();
  });
});

describe("client requests", () => {
  test("issues GET with query parameters and bearer auth", async () => {
    recorded.length = 0;
    const client = new WalletObjectsClient({ baseUrl, accessToken: "token-abc" });
    const result = await client.request<{ ok: boolean }>("GET", "/walletobjects/v1/issuer", {
      query: { maxResults: 5, token: undefined },
    });
    expect(result.ok).toBe(true);
    expect(recorded.length).toBe(1);
    expect(recorded[0]?.method).toBe("GET");
    expect(recorded[0]?.query).toBe("?maxResults=5");
    expect(recorded[0]?.auth).toBe("Bearer token-abc");
  });

  test("substitutes path parameters and serializes JSON bodies", async () => {
    recorded.length = 0;
    const client = new WalletObjectsClient({ baseUrl, apiKey: "key-1" });
    await client.request("PATCH", "/walletobjects/v1/giftCardClass/{resourceId}", {
      pathParams: { resourceId: "issuer 1/class" },
      body: { id: "issuer 1/class" },
    });
    expect(recorded[0]?.method).toBe("PATCH");
    expect(recorded[0]?.path).toBe("/walletobjects/v1/giftCardClass/issuer%201%2Fclass");
    expect(recorded[0]?.query).toBe("?key=key-1");
    expect(JSON.parse(recorded[0]?.body ?? "{}")).toEqual({ id: "issuer 1/class" });
  });

  test("retries 429 responses honoring Retry-After", async () => {
    recorded.length = 0;
    hits = 0;
    const client = new WalletObjectsClient({ baseUrl, maxRetries: 3 });
    const result = await client.request<{ ok: boolean; attempts: number }>("GET", "/flaky");
    expect(result.ok).toBe(true);
    expect(result.attempts).toBe(3);
    expect(recorded.length).toBe(3);
  });

  test("throws SDKError on exhausted server errors", async () => {
    const client = new WalletObjectsClient({ baseUrl, maxRetries: 0 });
    let caught: unknown;
    try {
      await client.request("GET", "/boom");
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof SDKError).toBe(true);
    const sdkError = caught as SDKError;
    expect(sdkError.status).toBe(500);
    expect(sdkError.operationId).toBe("get /boom");
  });

  test("returns raw text bodies when the content type is not JSON", async () => {
    const client = new WalletObjectsClient({ baseUrl });
    const result = await client.request<string>("GET", "/text");
    expect(result).toBe("plain payload");
  });

  test("call() dispatches by operationId from the endpoint table", async () => {
    recorded.length = 0;
    const client = new WalletObjectsClient({ baseUrl });
    await client.call("walletobjects.smarttap.insert", { body: { smartTap: {} } });
    expect(recorded[0]?.method).toBe("POST");
    expect(recorded[0]?.path).toBe("/walletobjects/v1/smartTap");
  });

  test("describe() reports parameters for a known operation", () => {
    const client = new WalletObjectsClient({ baseUrl });
    const described = client.describe("walletobjects.permissions.update");
    expect(described?.method).toBe("PUT");
    expect(described?.params).toEqual(["resourceId:p"]);
    expect(client.describe("nope.nope")).toBeUndefined();
  });

  test("rejects requests missing a required path parameter", async () => {
    const client = new WalletObjectsClient({ baseUrl });
    await expect(client.request("GET", "/walletobjects/v1/issuer/{resourceId}")).rejects.toThrow();
  });
});

describe("MCP tool handlers", () => {
  test("handler executes the SDK request end to end", async () => {
    recorded.length = 0;
    const name = MCP_TOOLS.find((t) => t.operationId === "walletobjects.issuer.get")?.name ?? "";
    const result = await callTool(name, { resourceId: "1234" }, { baseUrl });
    expect((result as { ok: boolean }).ok).toBe(true);
    expect(recorded[0]?.path).toBe("/walletobjects/v1/issuer/1234");
  });

  test("handler rejects invalid input via the Zod schema", async () => {
    const name = MCP_TOOLS.find((t) => t.operationId === "walletobjects.issuer.get")?.name ?? "";
    await expect(callTool(name, {}, { baseUrl })).rejects.toThrow();
  });
});

describe("pure helpers", () => {
  test("resolvePath rejects missing parameters", () => {
    expect(() => resolvePath("/a/{resourceId}", {})).toThrow();
    expect(resolvePath("/a/{resourceId}", { resourceId: "x y" })).toBe("/a/x%20y");
  });

  test("appendQuery skips nullish values and parseRetryAfter handles seconds", () => {
    const url = appendQuery(new URL("https://example.test/p"), { a: 1, b: undefined, c: null });
    expect(url.search).toBe("?a=1");
    expect(parseRetryAfter("2")).toBe(2000);
    expect(parseRetryAfter(null)).toBeNull();
  });
});
