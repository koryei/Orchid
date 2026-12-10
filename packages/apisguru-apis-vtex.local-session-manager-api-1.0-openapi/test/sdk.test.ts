import { describe, expect, test } from "bun:test";

import {
  DEFAULT_BASE_URL,
  OrchidApiError,
  SDK_ENDPOINTS,
  SessionManagerClient,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp.js";

interface RecordedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type SessionDocument = { public: Record<string, { value: string }> };

/**
 * Stateful mock HTTP transport: keeps session documents in memory, honours the
 * vtex_session cookie (with a jar that mimics a browser), and can be scripted
 * with failure responses.
 */
function createMockServer() {
  const requests: RecordedRequest[] = [];
  const sessions: Record<string, SessionDocument> = {};
  const failures: Array<{ status: number; retryAfter?: string }> = [];
  const jar: { sessionId: string } = { sessionId: "" };
  let cookieCounter = 0;

  const fetchImpl = async (input: string, init?: RequestInit): Promise<Response> => {
    const url = new URL(input);
    const headers = new Headers(init?.headers);
    requests.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });

    const failure = failures.shift();
    if (failure) {
      const responseHeaders = new Headers();
      if (failure.retryAfter) responseHeaders.set("retry-after", failure.retryAfter);
      return new Response(JSON.stringify({ message: "scripted failure" }), {
        status: failure.status,
        headers: responseHeaders,
      });
    }

    const cookie = headers.get("cookie") ?? "";
    const match = /vtex_session=([^;]+)/.exec(cookie);
    const sessionId = match?.[1] ?? jar.sessionId;

    const json = (payload: unknown, extraHeaders: Record<string, string> = {}): Response =>
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "content-type": "application/json", ...extraHeaders },
      });

    if (url.pathname === "/segments") {
      return json({ cultureInfo: "pt-BR", channel: "1" });
    }

    if (url.pathname === "/sessions") {
      if (init?.method === "GET") {
        const items = url.searchParams.get("items") ?? "";
        const stored = sessions[sessionId]?.public ?? {};
        const keys = items === "*" ? Object.keys(stored) : items.split(",");
        const out: Record<string, { value: string }> = {};
        for (const key of keys) {
          const [namespace, field] = key.split(".");
          if (namespace === "public" && field && stored[field]) out[key] = stored[field];
        }
        return json(out);
      }

      const parsed = JSON.parse(String(init?.body ?? "{}")) as {
        public?: Record<string, { value: string }>;
      };
      const publicValues = parsed.public ?? {};
      if (init?.method === "POST") {
        cookieCounter += 1;
        const newId = `session-${cookieCounter}`;
        sessions[newId] = { public: { ...publicValues } };
        jar.sessionId = newId;
        return json(sessions[newId], { "set-cookie": `vtex_session=${newId}; Path=/` });
      }
      if (init?.method === "PATCH") {
        const existing = sessions[sessionId] ?? { public: {} };
        existing.public = { ...existing.public, ...publicValues };
        sessions[sessionId] = existing;
        return json(existing);
      }
    }

    return new Response("unmatched route", { status: 404 });
  };

  return {
    fetchImpl,
    requests,
    sessions,
    jar,
    failWith: (status: number, retryAfter?: string) => {
      failures.push({ status, retryAfter });
    },
  };
}

function makeClient(
  mock: ReturnType<typeof createMockServer>,
  headers: Record<string, string> = {},
): SessionManagerClient {
  return createClient({
    baseUrl: "https://vtex.local",
    headers,
    fetch: mock.fetchImpl,
    maxRetries: 2,
    baseDelayMs: 1,
    maxDelayMs: 4,
  });
}

describe("Session Manager SDK", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(keys).toEqual(["GET /segments", "GET /sessions", "PATCH /sessions", "POST /sessions"]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId).sort()).toEqual([
      "Createnewsession",
      "Editsession",
      "GetSegment",
      "GetSession",
    ]);
  });

  test("getSegment issues GET /segments and parses JSON", async () => {
    const mock = createMockServer();
    const client = makeClient(mock);
    const segment = await client.getSegment();

    expect(segment).toEqual({ cultureInfo: "pt-BR", channel: "1" });
    expect(mock.requests).toHaveLength(1);
    expect(mock.requests[0]?.method).toBe("GET");
    expect(mock.requests[0]?.url).toBe("https://vtex.local/segments");
  });

  test("getSession forwards the required items query parameter", async () => {
    const mock = createMockServer();
    mock.sessions["session-1"] = { public: { country: { value: "BR" } } };
    const client = makeClient(mock, { cookie: "vtex_session=session-1" });
    const session = await client.getSession("public.country,public.postalCode");

    expect(session).toEqual({ "public.country": { value: "BR" } });
    const request = mock.requests[0];
    expect(request?.method).toBe("GET");
    const url = new URL(String(request?.url));
    expect(url.searchParams.get("items")).toBe("public.country,public.postalCode");
  });

  test("createNewSession posts a JSON body and returns the created session", async () => {
    const mock = createMockServer();
    const client = makeClient(mock);
    const created = await client.createNewSession({
      public: { country: { value: "BR" }, postalCode: { value: "12345" } },
    });

    expect(created).toEqual({
      public: { country: { value: "BR" }, postalCode: { value: "12345" } },
    });
    const request = mock.requests[0];
    expect(request?.method).toBe("POST");
    expect(request?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(String(request?.body))).toEqual({
      public: { country: { value: "BR" }, postalCode: { value: "12345" } },
    });
  });

  test("editSession patches an existing session identified by cookie", async () => {
    const mock = createMockServer();
    mock.sessions["session-9"] = { public: { country: { value: "BR" } } };
    const client = makeClient(mock, { cookie: "vtex_session=session-9" });
    const edited = await client.editSession({ public: { newValue: { value: "patched" } } });

    expect(edited).toEqual({
      public: { country: { value: "BR" }, newValue: { value: "patched" } },
    });
    expect(mock.requests[0]?.method).toBe("PATCH");
  });

  test("retries 429 using the Retry-After header then succeeds", async () => {
    const mock = createMockServer();
    mock.failWith(429, "0");
    const client = makeClient(mock);
    const segment = await client.getSegment();

    expect(segment).toEqual({ cultureInfo: "pt-BR", channel: "1" });
    expect(mock.requests).toHaveLength(2);
  });

  test("throws OrchidApiError after exhausting retries on 5xx", async () => {
    const mock = createMockServer();
    mock.failWith(503);
    mock.failWith(503);
    mock.failWith(503);
    const client = makeClient(mock);

    const failure = client.getSegment();
    await expect(failure).rejects.toBeInstanceOf(OrchidApiError);
    await expect(failure).rejects.toMatchObject({ status: 503 });
    expect(mock.requests).toHaveLength(3);
  });

  test("buildUrl joins the base URL and encodes query values", () => {
    const mock = createMockServer();
    const client = makeClient(mock);
    const url = client.buildUrl("/sessions", { items: "public.country,public.postalCode" });
    expect(url).toBe("https://vtex.local/sessions?items=public.country%2Cpublic.postalCode");
    expect(DEFAULT_BASE_URL).toBe("https://vtex.local");
  });
});

describe("Session Manager MCP server", () => {
  test("MCP_TOOLS exposes all four operations with Zod schemas and handlers", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual(["GET /segments", "GET /sessions", "PATCH /sessions", "POST /sessions"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
  });

  test("get_session tool rejects a missing items argument", async () => {
    const mock = createMockServer();
    const tools = createMcpTools({ client: makeClient(mock) });
    const tool = tools.find((candidate) => candidate.name === "get_session");
    if (!tool) throw new Error("get_session tool missing");
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    await expect(tool.handler({})).rejects.toBeDefined();
    expect(mock.requests).toHaveLength(0);
  });

  test("create and edit session tool handlers round-trip through the SDK", async () => {
    const mock = createMockServer();
    const server = createMcpServer({ client: makeClient(mock) });

    const created = await server.callTool("create_new_session", {
      public: { country: { value: "BR" } },
    });
    expect(created).toEqual({ public: { country: { value: "BR" } } });
    expect(mock.jar.sessionId).toBe("session-1");

    const edited = await server.callTool("edit_session", {
      public: { newValue: { value: "patched" } },
    });
    expect(edited).toEqual({
      public: { country: { value: "BR" }, newValue: { value: "patched" } },
    });

    const listed = server.listTools();
    expect(listed).toHaveLength(4);
    expect(listed.map((tool) => tool.name)).toContain("get_segment");
  });

  test("callTool rejects unknown tool names", async () => {
    const mock = createMockServer();
    const server = createMcpServer({ client: makeClient(mock) });
    await expect(server.callTool("nope", {})).rejects.toThrow("Unknown MCP tool: nope");
  });
});
