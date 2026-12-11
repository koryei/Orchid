import { describe, expect, test } from "bun:test";
import {
  CHIME_OPERATION_IDS,
  ChimeApiError,
  ChimeClient,
  DEFAULT_CHIME_BASE_URL,
  SDK_ENDPOINTS,
  appendQuery,
  buildUrl,
  decodeBody,
  endpointPathParams,
  expandPath,
  findEndpoint,
  retryDelay,
  sanitizeHeader,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpTools, findTool, toCallOptions, toolName } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

/** Stateful mock transport: queues responses and records every request. */
function mockFetch(responses: Array<{ status: number; body: string; headers?: Record<string, string> }>): {
  fetch: FetchLike;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  let index = 0;
  const fetch: FetchLike = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers);
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[Math.min(index, responses.length - 1)];
    index += 1;
    const chosen = next ?? { status: 200, body: "{}" };
    return new Response(chosen.body, { status: chosen.status, headers: chosen.headers ?? {} });
  };
  return { fetch, calls };
}

describe("endpoint manifest", () => {
  test("covers the Amazon Chime API with unique operation ids", () => {
    expect(SDK_ENDPOINTS.length).toBe(191);
    const ids = new Set(CHIME_OPERATION_IDS);
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    expect(findEndpoint("GetAccount")).toEqual({
      method: "GET",
      path: "/accounts/{accountId}",
      operationId: "GetAccount",
    });
    expect(findEndpoint("ValidateE911Address")?.method).toBe("POST");
  });

  test("extracts path placeholders in declaration order", () => {
    const endpoint = findEndpoint("AssociatePhoneNumberWithUser");
    expect(endpoint).toBeDefined();
    expect(endpointPathParams(endpoint!)).toEqual(["accountId", "userId"]);
    expect(endpointPathParams(findEndpoint("ListAccounts")!)).toEqual([]);
  });

  test("every MCP tool mirrors an SDK endpoint with a schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.method).toBe(tool.method.toUpperCase());
    }
    expect(toolName("GetAccount")).toBe("get_account");
    expect(findTool("list_users")?.path).toBe("/accounts/{accountId}/users");
  });
});

describe("path and URL helpers", () => {
  test("expands and encodes path parameters", () => {
    expect(expandPath("/accounts/{accountId}", { accountId: "acc 1" })).toBe("/accounts/acc%201");
    expect(() => expandPath("/accounts/{accountId}", {})).toThrow("Missing path parameter");
    expect(() => expandPath("/accounts/{accountId}", { accountId: ".." })).toThrow("Invalid path parameter");
    expect(() => expandPath("/accounts/{accountId}", { accountId: "a/b" })).toThrow("Invalid path parameter");
  });

  test("appends query parameters before the fragment", () => {
    expect(appendQuery("/channels#app-instance-arn", { max: 5, empty: "" })).toBe(
      "/channels?max=5#app-instance-arn"
    );
    expect(appendQuery("/accounts", {})).toBe("/accounts");
    expect(appendQuery("/accounts?x=1", { y: true })).toBe("/accounts?x=1&y=true");
  });

  test("blocks SSRF and unsupported protocols", () => {
    expect(buildUrl(DEFAULT_CHIME_BASE_URL, "/accounts").toString()).toBe(
      "https://service.chime.aws.amazon.com/accounts"
    );
    expect(() => buildUrl(DEFAULT_CHIME_BASE_URL, "//evil.example.com/x")).toThrow("foreign origin");
    expect(() => buildUrl(DEFAULT_CHIME_BASE_URL, "/a\\b")).toThrow("foreign origin");
    expect(() => buildUrl("ftp://service.chime.aws.amazon.com", "/accounts")).toThrow("Unsupported protocol");
  });

  test("sanitizes headers, decodes bodies and backs off", () => {
    expect(sanitizeHeader("application/json")).toBe("application/json");
    expect(() => sanitizeHeader("a\r\nb")).toThrow("CRLF");
    expect(decodeBody('{"a":1}')).toEqual({ a: 1 });
    expect(decodeBody("plain")).toBe("plain");
    expect(decodeBody("")).toBeUndefined();
    expect(retryDelay("2", 0, 10)).toBe(2000);
    expect(retryDelay(null, 2, 10)).toBe(30);
  });
});

describe("ChimeClient", () => {
  test("calls an operation by id with path params, query and body", async () => {
    const { fetch, calls } = mockFetch([{ status: 200, body: '{"Account":{"AccountId":"a1"}}' }]);
    const client = new ChimeClient({
      baseUrl: DEFAULT_CHIME_BASE_URL,
      fetch,
      accessKeyId: "AKIAEXAMPLE",
      sessionToken: "session",
    });
    const result = await client.call("BatchUpdateUser", {
      path: { accountId: "a1" },
      body: { UpdateUserRequestItems: [{ UserId: "u1" }] },
    });
    expect(result).toEqual({ Account: { AccountId: "a1" } });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://service.chime.aws.amazon.com/accounts/a1/users");
    expect(calls[0]?.body).toBe('{"UpdateUserRequestItems":[{"UserId":"u1"}]}');
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(calls[0]?.headers.get("x-amz-access-key-id")).toBe("AKIAEXAMPLE");
    expect(calls[0]?.headers.get("x-amz-security-token")).toBe("session");
  });

  test("appends query parameters for list operations", async () => {
    const { fetch, calls } = mockFetch([{ status: 200, body: '{"Users":[]}' }]);
    const client = new ChimeClient({ baseUrl: DEFAULT_CHIME_BASE_URL, fetch });
    await client.call("ListUsers", { path: { accountId: "a1" }, query: { "max-results": 5 } });
    expect(calls[0]?.url).toBe("https://service.chime.aws.amazon.com/accounts/a1/users?max-results=5");
  });

  test("retries throttled responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, body: '{"Code":"ThrottledClientException"}', headers: { "Retry-After": "0" } },
      { status: 503, body: "unavailable" },
      { status: 200, body: '{"Account":{}}' },
    ]);
    const client = new ChimeClient({ baseUrl: DEFAULT_CHIME_BASE_URL, fetch, baseDelayMs: 1 });
    const result = await client.call("GetAccount", { path: { accountId: "a1" } });
    expect(result).toEqual({ Account: {} });
    expect(calls).toHaveLength(3);
  });

  test("throws ChimeApiError for non-retryable failures", async () => {
    const { fetch } = mockFetch([{ status: 404, body: '{"Code":"NotFoundException"}' }]);
    const client = new ChimeClient({ baseUrl: DEFAULT_CHIME_BASE_URL, fetch });
    const error = await client.call("GetAccount", { path: { accountId: "a1" } }).catch((err: unknown) => err);
    expect(error instanceof ChimeApiError).toBe(true);
    expect((error as ChimeApiError).status).toBe(404);
    expect((error as ChimeApiError).body).toEqual({ Code: "NotFoundException" });
  });

  test("rejects unknown operations and forged paths", async () => {
    const { fetch } = mockFetch([{ status: 200, body: "{}" }]);
    const client = new ChimeClient({ baseUrl: DEFAULT_CHIME_BASE_URL, fetch });
    await expect(client.call("NotARealOperation")).rejects.toThrow("Unknown operation");
    await expect(
      client.request("GET", "/accounts/{accountId}", { path: { accountId: "../admin" } })
    ).rejects.toThrow("Invalid path parameter");
  });
});

describe("MCP tools", () => {
  test("validates arguments with strict Zod schemas", async () => {
    const { fetch, calls } = mockFetch([{ status: 200, body: '{"Account":{}}' }]);
    const tools = createMcpTools(new ChimeClient({ baseUrl: DEFAULT_CHIME_BASE_URL, fetch }));
    const getAccount = tools.find((tool) => tool.operationId === "GetAccount");
    expect(getAccount).toBeDefined();
    expect(getAccount!.inputSchema.safeParse({ accountId: "a1" }).success).toBe(true);
    expect(getAccount!.inputSchema.safeParse({ accountId: "a1", extra: 1 }).success).toBe(false);
    expect(getAccount!.inputSchema.safeParse({}).success).toBe(false);
    const result = await getAccount!.handler({ accountId: "a1" });
    expect(result).toEqual({ Account: {} });
    expect(calls[0]?.url).toBe("https://service.chime.aws.amazon.com/accounts/a1");
  });

  test("routes query, body and header arguments to the request", async () => {
    const { fetch, calls } = mockFetch([{ status: 200, body: '{"ChannelMessage":{"MessageId":"m1"}}' }]);
    const tools = createMcpTools(new ChimeClient({ baseUrl: DEFAULT_CHIME_BASE_URL, fetch }));
    const send = tools.find((tool) => tool.operationId === "SendChannelMessage");
    expect(send).toBeDefined();
    const parsed = send!.inputSchema.parse({
      channelArn: "arn:aws:chime:us-east-1:1:channel/c1",
      headers: { "x-amz-chime-bearer": "arn:aws:chime:us-east-1:1:app-instance-user/u1" },
      body: { Content: "hello" },
    });
    const options = toCallOptions(send!, parsed);
    expect(options.headers?.["x-amz-chime-bearer"]).toBe("arn:aws:chime:us-east-1:1:app-instance-user/u1");
    expect(options.body).toEqual({ Content: "hello" });
    await send!.handler({
      channelArn: "c1",
      headers: { "x-amz-chime-bearer": "bearer" },
      body: { Content: "hello" },
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://service.chime.aws.amazon.com/channels/c1/messages");
    expect(calls[0]?.headers.get("x-amz-chime-bearer")).toBe("bearer");
    expect(calls[0]?.body).toBe('{"Content":"hello"}');
  });

  test("covers every endpoint exactly once with unique tool names", () => {
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(MCP_TOOLS.length);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
  });
});
