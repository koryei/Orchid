import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Setting,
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const sampleSetting: Setting = {
  name: "projects/123/settings/gcp-enableMyFeature",
  etag: "abc123",
  localValue: { booleanValue: true },
  effectiveValue: { booleanValue: true },
  metadata: { dataType: "BOOLEAN", displayName: "My Feature", readOnly: false },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "GET /v1/{parent}/settings",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getSetting hits /v1/{name} with the view query and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleSetting));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.getSetting({
      name: "projects/123/settings/gcp-enableMyFeature",
      view: "SETTING_VIEW_EFFECTIVE_VALUE",
    });
    expect(result).toEqual(sampleSetting);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://resourcesettings.googleapis.com");
    expect(url.pathname).toBe("/v1/projects/123/settings/gcp-enableMyFeature");
    expect(url.searchParams.get("view")).toBe("SETTING_VIEW_EFFECTIVE_VALUE");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("patchSetting sends a JSON body and uses PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleSetting));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.patchSetting({
      name: "folders/9/settings/name",
      setting: { localValue: { stringValue: "on" }, etag: "e1" },
      quotaUser: "user-1",
    });
    expect(result.name).toBe(sampleSetting.name);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/folders/9/settings/name");
    expect(url.searchParams.get("quotaUser")).toBe("user-1");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ localValue: { stringValue: "on" }, etag: "e1" });
  });

  test("listSettings forwards paging parameters", async () => {
    const payload = { settings: [sampleSetting], nextPageToken: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listSettings({
      parent: "organizations/42",
      pageSize: 25,
      pageToken: "tok",
      view: "SETTING_VIEW_BASIC",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/organizations/42/settings");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("view")).toBe("SETTING_VIEW_BASIC");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { message: "rate limited" } }, 429, { "Retry-After": "0" })
        : json({ settings: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSettings({ parent: "projects/1" })).resolves.toEqual({ settings: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSetting({ name: "projects/1/settings/a" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getSetting({ name: "projects/1/settings/a" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listSettings({ parent: "projects/1" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in the name parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleSetting));
    const client = new OrchidClient({ fetch });
    await expect(client.getSetting({ name: "projects/1/../../etc" })).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json(sampleSetting));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.getSetting({ name: "projects/1/settings/a" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSettings({ parent: "projects/1" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/x")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "GET /v1/{parent}/settings",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_setting handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(sampleSetting));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_setting");
    if (!tool) {
      throw new Error("get_setting tool missing");
    }
    const result = await tool.handler({ name: "projects/123/settings/gcp-enableMyFeature" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(sampleSetting));
  });

  test("patch_setting handler validates the resource name", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(sampleSetting)).fetch }));
    const invalid = await server.callTool("patch_setting", { name: "not-a-setting-name", setting: {} });
    expect(invalid.isError).toBe(true);
    const valid = await server.callTool("patch_setting", {
      name: "organizations/7/settings/flag",
      setting: { localValue: { stringValue: "x" } },
    });
    expect(valid.isError).toBeUndefined();
  });

  test("list_settings reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("list_settings", { parent: "projects/1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
    expect(server.name).toBe("apisguru-apis-googleapis.com-resourcesettings-v1-openapi");
  });
});
