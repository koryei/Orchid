import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ShopScriptTagsEnvelope,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const SPEC_ENDPOINTS = [
  "POST /appstore/v1/application_charges.json",
  "DELETE /appstore/v1/installation.json",
  "POST /appstore/v1/recurring_application_charges/{recurringApplicationChargeId}/usage_charges.json",
  "GET /appstore/v1/script_tags.json",
  "POST /appstore/v1/script_tags.json",
  "DELETE /appstore/v1/script_tags/{scriptTagId}.json",
  "GET /appstore/v1/script_tags/{scriptTagId}.json",
  "PUT /appstore/v1/script_tags/{scriptTagId}.json",
  "GET /v1/inline_script_tags.json",
  "POST /v1/inline_script_tags.json",
  "DELETE /v1/inline_script_tags/{inlineScriptTagId}.json",
  "GET /v1/inline_script_tags/{inlineScriptTagId}.json",
  "PUT /v1/inline_script_tags/{inlineScriptTagId}.json",
  "GET /v1/script_tags.json",
  "POST /v1/script_tags.json",
  "DELETE /v1/script_tags/{scriptTagId}.json",
  "GET /v1/script_tags/{scriptTagId}.json",
  "PUT /v1/script_tags/{scriptTagId}.json",
];

function sorted(values: readonly string[]): string[] {
  return [...values].sort();
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(SPEC_ENDPOINTS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getShopScriptTags sends a bearer token and decodes the envelope", async () => {
    const payload: ShopScriptTagsEnvelope = {
      script_tags: [{ id: 1342332, display_scope: "shop", src: "https://example.com/a.js" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "secret-token" });
    const result = await client.getShopScriptTags();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.shop-pro.jp/appstore/v1/script_tags.json");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createShopScriptTag posts the script_tag body as JSON", async () => {
    const payload = { script_tag: { id: 42, src: "https://example.com/a.js", integrity: "sha384-abc" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.createShopScriptTag({ src: "https://example.com/a.js", integrity: "sha384-abc" });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      script_tag: { src: "https://example.com/a.js", integrity: "sha384-abc" },
    });
  });

  test("path parameters are URL-encoded and interpolated", async () => {
    const { fetch, calls } = mockFetch(() => json({ script_tag: { id: 7 } }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getShopScriptTag(7);
    expect(calls[0]?.url).toBe("https://example.test/api/appstore/v1/script_tags/7.json");
  });

  test("createUsageCharge forwards the usage charge token header", async () => {
    const { fetch, calls } = mockFetch(() => json({ usage_charge: { id: "X20SHDG", point: 100 } }));
    const client = new OrchidClient({ fetch });
    const result = await client.createUsageCharge(
      "F3WQ1S",
      { point: 100, description: "2019/4 メール送信分" },
      { usageChargeToken: "api-token-1" }
    );
    expect(result.usage_charge?.id).toBe("X20SHDG");
    expect(calls[0]?.url).toBe(
      "https://api.shop-pro.jp/appstore/v1/recurring_application_charges/F3WQ1S/usage_charges.json"
    );
    expect(calls[0]?.headers.get("X-Appstore-Usage-Charge-Token")).toBe("api-token-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      usage_charge: { point: 100, description: "2019/4 メール送信分" },
    });
  });

  test("deleteInstallation resolves the uninstallation payload", async () => {
    const payload = {
      account_id: "PA00000000",
      application_charge_source_id: "5S1DAG",
      recurring_application_charge_id: "F3WQ1S",
      uninstalled_at: 1569920014,
      usage_charge: { api_token: "token", closing_on: 1572598664 },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteInstallation();
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("204 No Content responses resolve to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteShopScriptTag(3)).resolves.toBeUndefined();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ script_tags: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getShopScriptTags()).resolves.toEqual({ script_tags: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getShopScriptTags().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getInlineScriptTags()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getScriptTags()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getShopScriptTags({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/appstore/v1/script_tags.json")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ script_tags: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getShopScriptTags()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(sorted(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`))).toEqual(sorted(SPEC_ENDPOINTS));
    expect(MCP_TOOLS).toHaveLength(SPEC_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_shop_script_tags handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ script_tags: [{ id: 1 }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_shop_script_tags");
    if (!tool) {
      throw new Error("get_shop_script_tags tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"script_tags\":[{\"id\":1}]}");
  });

  test("get_inline_script_tag validates input and forwards the path id", async () => {
    const { fetch, calls } = mockFetch(() => json({ inline_script_tag: { id: 9 } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_inline_script_tag", { inlineScriptTagId: "9" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_inline_script_tag", { inlineScriptTagId: 9 });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/inline_script_tags/9.json");
  });

  test("create_usage_charge reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("create_usage_charge", {
      recurringApplicationChargeId: "F3WQ1S",
      usage_charge: { point: 100, description: "mail" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_ENDPOINTS.length);
  });
});
