import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LuisClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    const url = new URL(String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const APP_ID = "363187f1-c573-46b3-bc4c-ae01d686e68e";
const VERSION = "0.1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /apps/");
    expect(keys).toContain("POST /apps/{appId}/versions/{versionId}/train");
    expect(keys).toContain("PATCH /apps/{appId}/versions/{versionId}/closedlists/{clEntityId}");
    expect(keys).toContain("GET /apps/customprebuiltdomains/{culture}");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("LuisClient", () => {
  test("appsList sends paging query parameters and the subscription header", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: APP_ID, name: "MyFirstDummyApp" }]));
    const client = new LuisClient({ fetch, apiKey: "secret-key" });
    const apps = await client.appsList({ skip: 0, take: 100 });
    expect(apps).toEqual([{ id: APP_ID, name: "MyFirstDummyApp" }]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/luis/api/v2.0/apps/");
    expect(url.searchParams.get("take")).toBe("100");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("appsGet substitutes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: APP_ID, name: "app" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/luis/api/v2.0" });
    await client.appsGet({ appId: APP_ID });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/luis/api/v2.0/apps/${APP_ID}`);
  });

  test("versionsUpdate serializes the JSON body and keeps the trailing slash", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Success", message: "Operation Successful" }));
    const client = new LuisClient({ fetch });
    const result = await client.versionsUpdate({ appId: APP_ID, versionId: VERSION }, { version: "1.0" });
    expect(result).toEqual({ code: "Success", message: "Operation Successful" });
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/luis/api/v2.0/apps/${APP_ID}/versions/${VERSION}/`);
    expect(calls[0]?.body).toBe(JSON.stringify({ version: "1.0" }));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("modelDeleteSubList combines integer and uuid path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Success" }));
    const client = new LuisClient({ fetch });
    await client.modelDeleteSubList({
      appId: APP_ID,
      versionId: VERSION,
      clEntityId: "8713b104-78ec-4c4f-9f96-f2e53562cc16",
      subListId: 123,
    });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).toBe(
      `/luis/api/v2.0/apps/${APP_ID}/versions/${VERSION}/closedlists/8713b104-78ec-4c4f-9f96-f2e53562cc16/sublists/123`
    );
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("appsDownloadQueryLogs returns raw CSV text", async () => {
    const csv = "\"Query\",\"UTC DateTime\"\n\"hello\",01/31/2017";
    const { fetch } = mockFetch(() => new Response(csv, { status: 200 }));
    const client = new LuisClient({ fetch });
    await expect(client.appsDownloadQueryLogs({ appId: APP_ID })).resolves.toBe(csv);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ status: "Queued" })
    );
    const client = new LuisClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.trainTrainVersion({ appId: APP_ID, versionId: VERSION });
    expect(result).toEqual({ status: "Queued" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorType: "unavailable" }, 503));
    const client = new LuisClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.appsListCortanaEndpoints().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorType: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorType: "unauthorized" }, 401));
    const client = new LuisClient({ fetch, maxRetries: 3 });
    await expect(client.appsListDomains()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new LuisClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.appsListSupportedCultures({ signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unsafe path parameters", () => {
    const client = new LuisClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/apps/")).toThrow("Unsupported protocol");
    const safe = new LuisClient({ baseUrl: "https://example.test" });
    expect(() => safe.buildUrl("/apps/{appId}", { appId: "../../etc/passwd" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => safe.buildUrl("/apps/{appId}")).toThrow("Missing required path parameter");
  });

  test("call rejects unknown operation ids", async () => {
    const client = new LuisClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("Not_An_Operation")).rejects.toThrow("Unknown operation");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("appsGet handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ id: APP_ID, name: "app" }));
    const tools = createMcpTools(new LuisClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "Apps_Get");
    if (!tool) {
      throw new Error("Apps_Get tool missing");
    }
    const result = await tool.handler({ appId: APP_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: APP_ID, name: "app" }));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errorType: "unauthorized" }, 401));
    const server = createMcpServer(new LuisClient({ fetch }));
    const invalid = await server.callTool("Apps_Get", { appId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("Apps_Get", { appId: APP_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("forwards query and body fields for write operations", async () => {
    const { fetch, calls } = mockFetch(() => json(["number", "ordinal"]));
    const server = createMcpServer(new LuisClient({ fetch }));
    const result = await server.callTool("Model_AddPrebuilt", {
      appId: APP_ID,
      versionId: VERSION,
      body: ["number", "ordinal"],
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/luis/api/v2.0/apps/${APP_ID}/versions/${VERSION}/prebuilts`);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify(["number", "ordinal"]));
  });

  test("unknown tools return an error result and listTools covers the catalogue", async () => {
    const server = createMcpServer(new LuisClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
