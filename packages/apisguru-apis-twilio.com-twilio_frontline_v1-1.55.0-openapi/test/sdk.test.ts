import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FrontlineClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  FetchUserInput,
  MCP_TOOLS,
  UpdateUserInput,
  createFetchUserTool,
  createUpdateUserTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  authorization: string | null;
  contentType: string | null;
}

const SAMPLE_USER = {
  sid: "USaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  identity: "agent_007",
  friendly_name: "Agent Seven",
  avatar: "https://example.test/avatar.png",
  is_available: true,
  state: "active",
  url: "https://frontline-api.twilio.com/v1/Users/USaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      authorization: headers.get("Authorization"),
      contentType: headers.get("Content-Type"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(["GET /v1/Users/{Sid}", "POST /v1/Users/{Sid}"]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("MCP_TOOLS covers every OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(2);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(["GET /v1/Users/{Sid}", "POST /v1/Users/{Sid}"]);
    expect(findTool("fetch_user")?.path).toBe("/v1/Users/{Sid}");
    expect(findTool("update_user")?.method).toBe("POST");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("FrontlineClient", () => {
  test("fetchUser issues GET with the Sid encoded in the path", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_USER)]);
    const client = createClient({ fetch: mock.fetch });
    const user = await client.fetchUser({ sid: "USaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" });

    expect(user.identity).toBe("agent_007");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://frontline-api.twilio.com");
    expect(url.pathname).toBe("/v1/Users/USaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa");
  });

  test("fetchUser encodes hostile path characters instead of traversing", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_USER)]);
    const client = createClient({ fetch: mock.fetch });
    await client.fetchUser({ sid: "../admin?x=1" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://frontline-api.twilio.com");
    expect(url.pathname).toBe("/v1/Users/..%2Fadmin%3Fx%3D1");
    expect(url.search).toBe("");
  });

  test("updateUser posts form-encoded fields", async () => {
    const mock = makeFetch([jsonResponse({ ...SAMPLE_USER, is_available: false, state: "deactivated" })]);
    const client = createClient({ fetch: mock.fetch });
    const user = await client.updateUser({
      sid: "agent_007",
      avatar: "https://example.test/a.png",
      friendlyName: "Agent Seven",
      isAvailable: false,
      state: "deactivated",
    });

    expect(user.state).toBe("deactivated");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(call?.body ?? "");
    expect(body.get("Avatar")).toBe("https://example.test/a.png");
    expect(body.get("FriendlyName")).toBe("Agent Seven");
    expect(body.get("IsAvailable")).toBe("false");
    expect(body.get("State")).toBe("deactivated");
    expect(new URL(call?.url ?? "").pathname).toBe("/v1/Users/agent_007");
  });

  test("updateUser omits undefined optional fields from the body", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_USER)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateUser({ sid: "agent_007" });

    const body = new URLSearchParams(mock.calls[0]?.body ?? "");
    expect(body.has("Avatar")).toBe(false);
    expect(body.has("IsAvailable")).toBe(false);
    expect(body.toString()).toBe("");
  });

  test("sends Basic authorization when account credentials are provided", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_USER)]);
    const client = new FrontlineClient({
      fetch: mock.fetch,
      accountSid: "AC123",
      authToken: "secret",
    });
    await client.fetchUser({ sid: "agent_007" });

    expect(mock.calls[0]?.authorization).toBe(`Basic ${btoa("AC123:secret")}`);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_USER),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const user = await client.fetchUser({ sid: "agent_007" });

    expect(user.friendly_name).toBe("Agent Seven");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE_USER),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const user = await client.fetchUser({ sid: "agent_007" });

    expect(user.sid).toBe(SAMPLE_USER.sid);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.fetchUser({ sid: "agent_007" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.fetchUser({ sid: "agent_007" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a CRLF header injection attempt", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_USER)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.fetchUser({ sid: "agent_007" })).rejects.toThrow("Invalid CRLF");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("fetch_user handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_USER)]);
    const tool = createFetchUserTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ sid: "agent_007" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const user = await tool.handler(parsed.data);
    expect(user.identity).toBe("agent_007");
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1/Users/agent_007");
  });

  test("update_user handler posts the validated form body", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_USER)]);
    const tool = createUpdateUserTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ sid: "agent_007", isAvailable: true, state: "active" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    const body = new URLSearchParams(mock.calls[0]?.body ?? "");
    expect(body.get("IsAvailable")).toBe("true");
    expect(body.get("State")).toBe("active");
  });

  test("schemas reject empty sids, unknown properties and invalid state", () => {
    expect(FetchUserInput.safeParse({ sid: "" }).success).toBe(false);
    expect(FetchUserInput.safeParse({ sid: "x", extra: 1 }).success).toBe(false);
    expect(UpdateUserInput.safeParse({ sid: "x", state: "paused" }).success).toBe(false);
    expect(UpdateUserInput.safeParse({ sid: "x", isAvailable: "yes" }).success).toBe(false);
    expect(UpdateUserInput.safeParse({ sid: "x", state: "deactivated" }).success).toBe(true);
  });
});
