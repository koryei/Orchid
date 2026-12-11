import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { ENDPOINTS } from "../src/endpoints";
import { MCP_TOOLS, callTool, getTool } from "../src/mcp";
import { SDK_ENDPOINTS, WalletObjectsApiError, buildUrl, createClient, pathParamNames } from "../src/client";

type Captured = {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
  body: string;
};

const captured: Captured[] = [];
let server: ReturnType<typeof Bun.serve>;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    fetch: async (req: Request): Promise<Response> => {
      const url = new URL(req.url);
      const body = await req.text();
      captured.push({
        method: req.method,
        pathname: url.pathname,
        search: url.searchParams,
        headers: req.headers,
        body,
      });
      if (url.pathname.endsWith("/missing")) {
        return new Response(JSON.stringify({ error: { message: "not found" } }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true, path: url.pathname }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });
});

afterAll(() => {
  server.stop(true);
});

function baseUrl(): string {
  return `http://127.0.0.1:${server.port}`;
}

describe("walletobjects SDK", () => {
  test("SDK_ENDPOINTS exposes every endpoint row once", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(ENDPOINTS.length);
    expect(keys.has("GET /walletobjects/v1/loyaltyClass")).toBe(true);
    expect(keys.has("POST /walletobjects/v1/jwt")).toBe(true);
  });

  test("GET list endpoint sends query parameters and parses JSON", async () => {
    captured.length = 0;
    const client = createClient({ baseUrl: baseUrl(), accessToken: "token-1" });
    const result = await client.request("GET", "/walletobjects/v1/loyaltyClass", {
      query: { issuerId: "338800000001", maxResults: 20, token: undefined },
    });
    expect(result).toEqual({ ok: true, path: "/walletobjects/v1/loyaltyClass" });
    const last = captured[captured.length - 1];
    expect(last?.method).toBe("GET");
    expect(last?.pathname).toBe("/walletobjects/v1/loyaltyClass");
    expect(last?.search.get("issuerId")).toBe("338800000001");
    expect(last?.search.get("maxResults")).toBe("20");
    expect(last?.search.has("token")).toBe(false);
    expect(last?.headers.get("authorization")).toBe("Bearer token-1");
  });

  test("path parameters are encoded and JSON bodies are sent", async () => {
    captured.length = 0;
    const client = createClient({ baseUrl: baseUrl(), apiKey: "key-1" });
    await client.callByOperationId("walletobjects.issuer.get", {
      pathParams: { resourceId: "3388/0001 2" },
    });
    const last = captured[captured.length - 1];
    expect(last?.pathname).toBe("/walletobjects/v1/issuer/3388%2F0001%202");
    expect(last?.search.get("key")).toBe("key-1");

    captured.length = 0;
    await client.request("POST", "/walletobjects/v1/jwt", { body: { jwt: "a.b.c" } });
    const posted = captured[captured.length - 1];
    expect(posted?.method).toBe("POST");
    expect(posted?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(posted?.body ?? "{}")).toEqual({ jwt: "a.b.c" });
  });

  test("non-2xx responses raise WalletObjectsApiError", async () => {
    const client = createClient({ baseUrl: baseUrl() });
    let caught: unknown;
    try {
      await client.request("GET", "/walletobjects/v1/issuer/missing");
    } catch (err) {
      caught = err;
    }
    expect(caught instanceof WalletObjectsApiError).toBe(true);
    expect((caught as WalletObjectsApiError).status).toBe(404);
  });

  test("buildUrl and pathParamNames handle templates without client state", () => {
    expect(pathParamNames("/walletobjects/v1/privateContent/{issuerId}/uploadPrivateImage")).toEqual([
      "issuerId",
    ]);
    expect(buildUrl("https://walletobjects.googleapis.com/", "/walletobjects/v1/smartTap", {})).toBe(
      "https://walletobjects.googleapis.com/walletobjects/v1/smartTap"
    );
    expect(() => buildUrl(baseUrl(), "/walletobjects/v1/issuer/{resourceId}", {})).toThrow(
      /missing path parameter/
    );
  });
});

describe("walletobjects MCP server", () => {
  test("MCP_TOOLS covers every endpoint with a Zod schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const row of ENDPOINTS) {
      expect(keys.has(`${row.method} ${row.path}`)).toBe(true);
    }
  });

  test("generated input schemas require path parameters", () => {
    const tool = getTool("walletobjects.loyaltyclass.get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ resourceId: "338800000001.1" }).success).toBe(true);
    const listTool = getTool("walletobjects.loyaltyclass.list");
    expect(listTool?.inputSchema.safeParse({}).success).toBe(true);
    expect(listTool?.inputSchema.safeParse({ query: { maxResults: 5 } }).success).toBe(true);
    expect(listTool?.inputSchema.safeParse({ query: { maxResults: { nested: true } } }).success).toBe(
      false
    );
  });

  test("MCP tool handlers execute real requests against the mock server", async () => {
    captured.length = 0;
    const client = createClient({ baseUrl: baseUrl(), accessToken: "token-2" });
    const result = await callTool(
      "walletobjects.transitclass.addmessage",
      { resourceId: "338800000001.7", body: { message: { header: "Hi" } } },
      client
    );
    expect(result).toEqual({
      ok: true,
      path: "/walletobjects/v1/transitClass/338800000001.7/addMessage",
    });
    const last = captured[captured.length - 1];
    expect(last?.method).toBe("POST");
    expect(last?.pathname).toBe("/walletobjects/v1/transitClass/338800000001.7/addMessage");
    expect(JSON.parse(last?.body ?? "{}")).toEqual({ message: { header: "Hi" } });
  });

  test("MCP tool handlers reject invalid input before calling the network", async () => {
    captured.length = 0;
    const client = createClient({ baseUrl: baseUrl() });
    let failed = false;
    try {
      await callTool("walletobjects.offerobject.get", {}, client);
    } catch {
      failed = true;
    }
    expect(failed).toBe(true);
    expect(captured.length).toBe(0);
  });
});

describe("OpenAPI parity", () => {
  const specPath = path.resolve(
    import.meta.dir,
    "../../../specs/valid/apisguru-apis-walletobjects.googleapis.com-pay-passes-v1-openapi.json"
  );

  test("every spec operation is implemented in the SDK and the MCP server", () => {
    const raw = JSON.parse(fs.readFileSync(specPath, "utf8")) as Record<string, unknown>;
    const paths = raw["paths"] as Record<string, Record<string, unknown>> | undefined;
    expect(paths).toBeDefined();
    const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
    const expected: string[] = [];
    for (const [route, ops] of Object.entries(paths ?? {})) {
      for (const method of methods) {
        if (ops && typeof ops[method] === "object" && ops[method] !== null) {
          expected.push(`${method.toUpperCase()} ${route}`);
        }
      }
    }
    expect(expected.length).toBeGreaterThan(0);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const key of expected) {
      expect(sdkKeys.has(key)).toBe(true);
      expect(mcpKeys.has(key)).toBe(true);
    }
  });
});
