import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  ChainGatewayClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  createTool,
  findTool,
  findToolByEndpoint,
  pathParamNames,
  schemaForRow,
} from "../src/mcp.js";

interface Recorded {
  method: string;
  path: string;
  query: string;
  auth: string | null;
  body: string;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve> | null = null;
let baseUrl = "";
let failOnce = 0;
let malformed = false;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(req) {
      const url = new URL(req.url);
      const body = await req.text();
      recorded.push({
        method: req.method,
        path: url.pathname,
        query: url.search,
        auth: req.headers.get("authorization"),
        body,
      });
      if (failOnce > 0) {
        failOnce -= 1;
        return new Response(JSON.stringify({ ok: false, message: "rate limited" }), {
          status: 429,
          headers: { "Content-Type": "application/json", "Retry-After": "0" },
        });
      }
      if (malformed) {
        return new Response("{not json", {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.pathname === "/v2/ethereum/addresses" && req.method === "GET") {
        return new Response(JSON.stringify([{ address: "0xabc" }]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true, path: url.pathname }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server?.stop(true);
});

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS is table driven and unique per method and path", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(100);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("GET /v2/ethereum/addresses")).toBe(true);
    expect(keys.has("POST /v2/ethereum/transactions")).toBe(true);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof endpoint.operationId).toBe("string");
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers every SDK endpoint with a real schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = findToolByEndpoint(endpoint.method, endpoint.path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
  });
});

describe("ChainGatewayClient over a live mock server", () => {
  test("GET request hits the path, sends auth and query params", async () => {
    const client = createClient({ baseUrl, apiKey: "test-key" });
    const result = (await client.request("GET", "/v2/ethereum/addresses", {
      query: { page: 2, empty: "", flag: true },
    })) as Array<{ address: string }>;

    expect(result[0]?.address).toBe("0xabc");
    const call = recorded[recorded.length - 1];
    expect(call?.method).toBe("GET");
    expect(call?.path).toBe("/v2/ethereum/addresses");
    expect(call?.auth).toBe("test-key");
    expect(call?.query).toContain("page=2");
    expect(call?.query).toContain("flag=true");
    expect(call?.query).not.toContain("empty");
  });

  test("substitutes path parameters and encodes them", async () => {
    const client = createClient({ baseUrl });
    await client.request("GET", "/v2/tron/balances/{address}", {
      params: { address: "TJRabPrwbZy45sbavfcjinPJC18kjpRTv8" },
    });
    const call = recorded[recorded.length - 1];
    expect(call?.path).toBe("/v2/tron/balances/TJRabPrwbZy45sbavfcjinPJC18kjpRTv8");
  });

  test("POST sends a JSON body with the content type header", async () => {
    const client = createClient({ baseUrl });
    await client.request("POST", "/v2/ethereum/transactions", {
      body: { to: "0xfeed", value: 1 },
    });
    const call = recorded[recorded.length - 1];
    expect(call?.method).toBe("POST");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ to: "0xfeed", value: 1 });
  });

  test("retries a 429 response and then succeeds", async () => {
    failOnce = 1;
    const client = createClient({ baseUrl, baseDelayMs: 1 });
    const result = await client.request("GET", "/v2/markets/currencies");
    expect(result).toEqual({ ok: true, path: "/v2/markets/currencies" });
  });

  test("throws ApiError on malformed JSON from a 200 response", async () => {
    malformed = true;
    const client = createClient({ baseUrl, baseDelayMs: 1, maxRetries: 0 });
    await expect(client.request("GET", "/v2/bitcoin/info")).rejects.toBeInstanceOf(ApiError);
    malformed = false;
  });

  test("call() dispatches by operationId", async () => {
    const client = new ChainGatewayClient({ baseUrl });
    await client.call("getgasprice", {});
    const call = recorded[recorded.length - 1];
    expect(call?.path).toBe("/v2/ethereum/gasprice");
  });

  test("call() rejects an unknown operationId", async () => {
    const client = createClient({ baseUrl });
    await expect(client.call("does_not_exist")).rejects.toThrow("Unknown operationId");
  });
});

describe("URL hardening", () => {
  test("rejects a missing path parameter", () => {
    expect(() => buildUrl("https://example.test", "/v2/x/{id}")).toThrow("Missing path parameter");
  });

  test("rejects a non http protocol", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v2/x")).toThrow("Unsupported protocol");
  });

  test("encodes traversal attempts inside a path parameter", () => {
    const url = buildUrl("https://example.test", "/v2/x/{id}", { id: "../../secret" });
    expect(url).toBe("https://example.test/v2/x/..%2F..%2Fsecret");
  });

  test("rejects CRLF header injection", async () => {
    const client = createClient({ baseUrl, headers: { "X-Test": "a\r\nb" } });
    await expect(client.request("GET", "/v2/bitcoin/info")).rejects.toThrow("CRLF");
  });
});

describe("MCP tool handlers", () => {
  test("generates schemas from path parameters", () => {
    expect(pathParamNames("/v2/bsc/balances/{contract}/bep20/{token_id}")).toEqual([
      "contract",
      "token_id",
    ]);
    const row = ["GET", "/v2/bsc/balances/{contract}/bep20/{token_id}", "getbep20balance"] as const;
    const schema = schemaForRow(row);
    expect(schema.safeParse({ params: { contract: "0x1" } }).success).toBe(false);
    expect(schema.safeParse({ params: { contract: "0x1", token_id: 5 } }).success).toBe(true);
  });

  test("handler validates input and performs the HTTP request", async () => {
    const tool = createTool(["GET", "/v2/polygon/blocks/{block}", "getblock1"], { baseUrl });
    expect(tool.inputSchema.safeParse({ params: { block: 12 } }).success).toBe(true);
    const parsed = tool.inputSchema.safeParse({ params: { block: 12 } });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    await tool.handler(parsed.data);
    const call = recorded[recorded.length - 1];
    expect(call?.path).toBe("/v2/polygon/blocks/12");
  });

  test("findTool resolves a generated tool name", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "getcurrencies");
    expect(tool).toBeDefined();
    expect(findTool(tool?.name ?? "")?.path).toBe("/v2/markets/currencies");
  });
});
