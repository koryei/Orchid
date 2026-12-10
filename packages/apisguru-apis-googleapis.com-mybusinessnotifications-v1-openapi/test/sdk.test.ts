import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NotificationSetting,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const setting: NotificationSetting = {
  name: "accounts/123/notificationSetting",
  notificationTypes: ["NEW_REVIEW", "GOOGLE_UPDATE"],
  pubsubTopic: "projects/p/topics/notifications",
};

const RESOURCE = "accounts/123/notificationSetting";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/{name}",
      "PATCH /v1/{name}",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "mybusinessnotifications.accounts.getNotificationSetting",
      "mybusinessnotifications.accounts.updateNotificationSetting",
    ]);
  });
});

describe("OrchidClient", () => {
  test("getNotificationSetting hits GET /v1/{name} and decodes the setting", async () => {
    const { fetch, calls } = mockFetch(() => json(setting));
    const client = new OrchidClient({ fetch });
    const result = await client.getNotificationSetting({ name: RESOURCE });
    expect(result).toEqual(setting);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://mybusinessnotifications.googleapis.com/v1/${RESOURCE}`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeNull();
  });

  test("getNotificationSetting forwards Google-standard query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(setting));
    const client = createClient({ fetch });
    await client.getNotificationSetting({
      name: RESOURCE,
      query: { xgafv: "2", alt: "json", prettyPrint: true, quotaUser: "worker-1", key: "k-1" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("worker-1");
    expect(url.searchParams.get("key")).toBe("k-1");
    expect(url.searchParams.get("access_token")).toBeNull();
  });

  test("updateNotificationSetting PATCHes the JSON body with updateMask", async () => {
    const { fetch, calls } = mockFetch(() => json(setting));
    const client = new OrchidClient({ fetch });
    await client.updateNotificationSetting({
      name: RESOURCE,
      updateMask: "notification_setting",
      body: { pubsubTopic: setting.pubsubTopic, notificationTypes: ["NEW_REVIEW"] },
    });
    expect(calls[0]?.method).toBe("PATCH");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1/${RESOURCE}`);
    expect(url.searchParams.get("updateMask")).toBe("notification_setting");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      pubsubTopic: setting.pubsubTopic,
      notificationTypes: ["NEW_REVIEW"],
    });
  });

  test("updateNotificationSetting without a body sends no payload", async () => {
    const { fetch, calls } = mockFetch(() => json(setting));
    const client = new OrchidClient({ fetch });
    await client.updateNotificationSetting({ name: RESOURCE });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBeNull();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBeNull();
  });

  test("keeps resource-name slashes and encodes unsafe segment characters", async () => {
    const { fetch, calls } = mockFetch(() => json(setting));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getNotificationSetting({ name: "accounts/12 3/notificationSetting" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/accounts/12%203/notificationSetting");
  });

  test("rejects path traversal segments in resource names", () => {
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => client.getNotificationSetting({ name: "accounts/../../admin" })).toThrow(
      "traversal segment"
    );
    expect(() => client.updateNotificationSetting({ name: "accounts//notificationSetting" })).toThrow(
      "empty segment"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" })
        : json(setting)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getNotificationSetting({ name: RESOURCE })).resolves.toEqual(setting);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getNotificationSetting({ name: RESOURCE })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.updateNotificationSetting({ name: RESOURCE })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getNotificationSetting({ name: RESOURCE })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getNotificationSetting({ name: RESOURCE }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and empty path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/x")).toThrow("Unsupported protocol");
    expect(() => client.getNotificationSetting({ name: "" })).toThrow("must not be empty");
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch } = mockFetch(() => json(setting));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nb" }, maxRetries: 0 });
    await expect(client.getNotificationSetting({ name: RESOURCE })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool handlers execute the matching SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(setting));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const byName = new Map(tools.map((tool) => [tool.name, tool]));

    const getTool = byName.get("get_notification_setting");
    const patchTool = byName.get("update_notification_setting");
    if (!getTool || !patchTool) {
      throw new Error("notification tools missing");
    }

    const got = await getTool.handler({ name: RESOURCE });
    expect(got.isError).toBeUndefined();
    expect(JSON.parse(got.content[0]?.text ?? "{}")).toEqual(setting);

    const patched = await patchTool.handler({
      name: RESOURCE,
      updateMask: "notification_setting",
      body: { pubsubTopic: setting.pubsubTopic },
    });
    expect(patched.isError).toBeUndefined();

    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/v1/${RESOURCE}`,
      `/v1/${RESOURCE}`,
    ]);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));

    const invalid = await server.callTool("get_notification_setting", { name: "accounts/123" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("notificationSetting");

    const badEnum = await server.callTool("update_notification_setting", {
      name: RESOURCE,
      body: { notificationTypes: ["NOT_A_TYPE"] },
    });
    expect(badEnum.isError).toBe(true);

    const failure = await server.callTool("update_notification_setting", { name: RESOURCE });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_SERVER.tools).toHaveLength(SDK_ENDPOINTS.length);
  });
});
