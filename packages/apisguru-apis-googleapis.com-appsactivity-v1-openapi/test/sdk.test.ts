import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AppsActivityClient,
  SDK_ENDPOINTS,
  createClient,
  type ListActivitiesResponse,
} from "../src/client.js";
import {
  MCP_TOOLS,
  createMcpServer,
  createTools,
  findTool,
  listActivitiesInput,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  authorization: string | null;
  accept: string | null;
}

const RESULTS: ListActivitiesResponse = {
  activities: [
    {
      combinedEvent: {
        eventTimeMillis: "1459539558000",
        primaryEventType: "edit",
        target: { id: "file-1", mimeType: "application/vnd.google-apps.document", name: "Notes" },
        user: { isMe: true, name: "Ada Lovelace", permissionId: "perm-1", photo: { url: "https://x.test/p.png" } },
      },
      singleEvents: [
        {
          additionalEventTypes: ["rename", "upload"],
          eventTimeMillis: "1459539558000",
          move: { addedParents: [{ id: "p-1", isRoot: false, title: "Docs" }], removedParents: [] },
          permissionChanges: [
            {
              addedPermissions: [
                { name: "Grace", permissionId: "perm-2", role: "writer", type: "user", withLink: false },
              ],
              removedPermissions: [],
            },
          ],
          rename: { newTitle: "Notes", oldTitle: "Untitled" },
        },
      ],
    },
  ],
  nextPageToken: "next-token",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      authorization: headers.get("Authorization"),
      accept: headers.get("Accept"),
    });
    return queue.shift() ?? jsonResponse({ error: { code: 500, message: "unexpected call" } }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the single OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: "/activities",
      operationId: "appsactivity.activities.list",
    });
  });

  test("MCP_TOOLS covers the same operation with strict schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("appsactivity_activities_list")?.path).toBe("/activities");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("AppsActivityClient", () => {
  test("listActivities sends every query parameter under its OpenAPI name", async () => {
    const mock = makeFetch([jsonResponse(RESULTS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/appsactivity/v1" });
    const result = await client.listActivities({
      ancestorId: "folder-1",
      fileId: "file-1",
      groupingStrategy: "driveUi",
      pageSize: 25,
      pageToken: "token-1",
      source: "drive.google.com",
      userId: "me",
      alt: "json",
      fields: "activities",
      key: "api-key",
      oauthToken: "oauth-token",
      prettyPrint: true,
      quotaUser: "quota-user",
      userIp: "127.0.0.1",
    });

    expect(result.activities?.length).toBe(1);
    expect(result.nextPageToken).toBe("next-token");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.accept).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/appsactivity/v1/activities");
    expect(url.searchParams.get("drive.ancestorId")).toBe("folder-1");
    expect(url.searchParams.get("drive.fileId")).toBe("file-1");
    expect(url.searchParams.get("groupingStrategy")).toBe("driveUi");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("token-1");
    expect(url.searchParams.get("source")).toBe("drive.google.com");
    expect(url.searchParams.get("userId")).toBe("me");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("fields")).toBe("activities");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("oauth_token")).toBe("oauth-token");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota-user");
    expect(url.searchParams.get("userIp")).toBe("127.0.0.1");
  });

  test("listActivities omits undefined parameters and defaults to the documented base URL", async () => {
    const mock = makeFetch([jsonResponse(RESULTS)]);
    const client = new AppsActivityClient({ fetch: mock.fetch });
    await client.listActivities({ pageSize: 5 });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.googleapis.com");
    expect(url.pathname).toBe("/appsactivity/v1/activities");
    expect([...url.searchParams.keys()]).toEqual(["pageSize"]);
  });

  test("sends a Bearer token and the configured API key", async () => {
    const mock = makeFetch([jsonResponse(RESULTS)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "secret-token", apiKey: "key-1" });
    await client.listActivities();

    expect(mock.calls[0]?.authorization).toBe("Bearer secret-token");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("key-1");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: { code: 429, message: "rate limited" } }, 429, { "Retry-After": "0" }),
      jsonResponse(RESULTS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listActivities({ fileId: "file-1" });

    expect(result.activities?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 then 502 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: { code: 503 } }, 503),
      jsonResponse({ error: { code: 502 } }, 502),
      jsonResponse(RESULTS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listActivities();

    expect(result.nextPageToken).toBe("next-token");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: 401, message: "unauthorized" } }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listActivities()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([new Response("{not json", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listActivities()).rejects.toBeInstanceOf(ApiError);
  });

  test("returns an empty body as undefined", async () => {
    const mock = makeFetch([new Response("", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listActivities();
    expect(result).toBeUndefined();
  });

  test("rejects a non-http base URL before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(RESULTS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "ftp://example.test" });

    await expect(client.listActivities()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([jsonResponse(RESULTS)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.listActivities()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("every tool handler validates input and calls the matching SDK method", async () => {
    const mock = makeFetch([jsonResponse(RESULTS)]);
    const server = createMcpServer({ fetch: mock.fetch });
    const argsByTool: Record<string, unknown> = {
      appsactivity_activities_list: { userId: "me", pageSize: 10 },
    };

    for (const tool of MCP_TOOLS) {
      const result = await server.callTool(tool.name, argsByTool[tool.name]);
      expect(result).toBeDefined();
    }
    expect(mock.calls.length).toBe(MCP_TOOLS.length);
    const calledKeys = mock.calls.map(
      (call) => `${call.method} ${new URL(call.url).pathname.replace(/^\/appsactivity\/v1/, "")}`
    );
    expect(calledKeys).toEqual(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("userId")).toBe("me");
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("tool handlers reject invalid input before any HTTP call", async () => {
    const mock = makeFetch([jsonResponse(RESULTS)]);
    const tools = createTools(new AppsActivityClient({ fetch: mock.fetch }));
    const list = tools.find((tool) => tool.name === "appsactivity_activities_list");
    expect(list).toBeDefined();

    await expect(list?.handler({ pageSize: -1 })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("unknown tool names are rejected", async () => {
    const mock = makeFetch([jsonResponse(RESULTS)]);
    const server = createMcpServer({ fetch: mock.fetch });
    await expect(server.callTool("nope", {})).rejects.toThrow("Unknown MCP tool: nope");
    expect(mock.calls.length).toBe(0);
  });

  test("input schema is strict, typed and bounded", () => {
    expect(listActivitiesInput.safeParse({}).success).toBe(true);
    expect(listActivitiesInput.safeParse({ extra: 1 }).success).toBe(false);
    expect(listActivitiesInput.safeParse({ groupingStrategy: "sideways" }).success).toBe(false);
    expect(listActivitiesInput.safeParse({ groupingStrategy: "none" }).success).toBe(true);
    expect(listActivitiesInput.safeParse({ pageSize: 0 }).success).toBe(false);
    expect(listActivitiesInput.safeParse({ pageSize: 2.5 }).success).toBe(false);
    expect(listActivitiesInput.safeParse({ quotaUser: "x".repeat(41) }).success).toBe(false);
    expect(listActivitiesInput.safeParse({ alt: "xml" }).success).toBe(false);
    expect(listActivitiesInput.safeParse({ prettyPrint: true, alt: "json" }).success).toBe(true);
  });
});
