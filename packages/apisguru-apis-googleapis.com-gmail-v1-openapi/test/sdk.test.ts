import { describe, expect, it } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  createMcpServer,
  createMcpTools,
  type FetchLike,
} from "../src/index";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function mockFetch(
  responder: (recorded: Recorded, attempt: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchFn: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input.toString() : String(input);
    const recorded: Recorded = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(recorded);
    return responder(recorded, calls.length - 1);
  };
  return { fetch: fetchFn, calls };
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("SDK endpoint manifest", () => {
  it("declares a unique (method, path) pair for every operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(70);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient transport", () => {
  it("sends a bearer token and returns the parsed JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ emailAddress: "me@example.com", messagesTotal: 7 }));
    const client = new OrchidClient({ accessToken: "token-123", fetch });
    const profile = await client.usersGetProfile("me");

    expect(profile.emailAddress).toBe("me@example.com");
    expect(profile.messagesTotal).toBe(7);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://gmail.googleapis.com/gmail/v1/users/me/profile");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  it("serializes array query parameters as repeated keys and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ messages: [] }));
    const client = new OrchidClient({ fetch });
    await client.messagesList("user+tag@example.com", { labelIds: ["INBOX", "UNREAD"], maxResults: 5, q: "is:unread" });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/gmail/v1/users/user%2Btag%40example.com/messages");
    expect(url.searchParams.getAll("labelIds")).toEqual(["INBOX", "UNREAD"]);
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("q")).toBe("is:unread");
  });

  it("sends a JSON body with the documented content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "draft-1" }));
    const client = new OrchidClient({ fetch });
    const draft = await client.draftsCreate("me", { message: { raw: "aGVsbG8=" } });

    expect(draft.id).toBe("draft-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ message: { raw: "aGVsbG8=" } });
  });

  it("retries 429 responses honoring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_recorded, attempt) =>
      attempt === 0
        ? new Response("rate limited", { status: 429, headers: { "Retry-After": "0" } })
        : json({ labels: [{ id: "INBOX" }] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1 });
    const labels = await client.labelsList("me");

    expect(calls).toHaveLength(2);
    expect(labels.labels?.[0]?.id).toBe("INBOX");
  });

  it("throws ApiError with the status and body on non-retryable failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 404, message: "Not Found" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 0 });

    await expect(client.messagesGet("me", "missing")).rejects.toBeInstanceOf(ApiError);
    try {
      await client.messagesGet("me", "missing");
    } catch (error) {
      expect(error instanceof ApiError).toBe(true);
      expect((error as ApiError).status).toBe(404);
    }
  });

  it("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "value\r\nInjected: 1" } });
    await expect(client.usersGetProfile("me")).rejects.toThrow(/CRLF/);
  });

  it("pins every request to the configured origin and validates the protocol", () => {
    const client = new OrchidClient({ baseUrl: "https://gmail.googleapis.com" });
    const hostile = client.buildUrl("https://evil.example.com/gmail/v1/users/me/profile");
    expect(hostile.origin).toBe("https://gmail.googleapis.com");
    expect(hostile.hostname).toBe("gmail.googleapis.com");

    const protocolRelative = client.buildUrl("//evil.example.com/steal");
    expect(protocolRelative.origin).toBe("https://gmail.googleapis.com");

    const insecure = new OrchidClient({ baseUrl: "ftp://gmail.googleapis.com" });
    expect(() => insecure.buildUrl("/gmail/v1/users/me/profile")).toThrow(/Unsupported protocol/);
  });
});

describe("MCP server", () => {
  it("exposes one tool per SDK endpoint with a strict Zod schema and handler", () => {
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  it("executes a tool handler against the SDK client", async () => {
    const { fetch, calls } = mockFetch(() => json({ threads: [{ id: "t1" }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("gmail_users_threads_list", { userId: "me", maxResults: 2 });

    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ threads: [{ id: "t1" }] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("maxResults")).toBe("2");
  });

  it("returns isError for invalid input and for unknown tools", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: async () => json({}) }));
    const threadsList = tools.find((tool) => tool.name === "gmail_users_threads_list");
    const invalid = await threadsList?.handler({});
    expect(invalid?.isError).toBe(true);

    const server = createMcpServer(new OrchidClient({ fetch: async () => json({}) }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  it("reports API failures as tool errors carrying the HTTP status", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => json({ error: "boom" }, 500), maxRetries: 0 }));
    const result = await server.callTool("gmail_users_getProfile", { userId: "me" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("500:")).toBe(true);
  });
});
