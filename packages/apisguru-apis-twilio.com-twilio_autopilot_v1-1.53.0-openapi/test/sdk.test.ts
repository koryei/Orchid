import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AutopilotClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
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

const ASSISTANT_SID = "UA11111111111111111111111111111111";
const TASK_SID = "UD22222222222222222222222222222222";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(52);
    expect(new Set(keys).size).toBe(52);
    expect(keys).toContain("GET /v1/Assistants");
    expect(keys).toContain("POST /v1/Assistants/Restore");
    expect(keys).toContain("DELETE /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples/{Sid}");
    expect(keys).toContain("GET /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Statistics");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("AutopilotClient", () => {
  test("lists assistants with paging query parameters", async () => {
    const page = { assistants: [{ sid: ASSISTANT_SID }], meta: { page: 0, page_size: 20 } };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new AutopilotClient({ fetch });
    const result = await client.listAssistant({ PageSize: 20, Page: 0, PageToken: "tok" });
    expect(result).toEqual(page);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://autopilot.twilio.com/v1/Assistants?PageSize=20&Page=0&PageToken=tok"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("creates an assistant posting a form-encoded body", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: ASSISTANT_SID, friendly_name: "Bot" }, 201));
    const client = createClient({ fetch });
    const created = await client.createAssistant({ FriendlyName: "Bot", LogQueries: true });
    expect(created.sid).toBe(ASSISTANT_SID);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("FriendlyName")).toBe("Bot");
    expect(body.get("LogQueries")).toBe("true");
  });

  test("substitutes path parameters and encodes them", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: TASK_SID }));
    const client = new AutopilotClient({ fetch });
    await client.fetchTask(ASSISTANT_SID, "a b+c");
    expect(calls[0]?.url).toBe(
      `https://autopilot.twilio.com/v1/Assistants/${ASSISTANT_SID}/Tasks/a%20b%2Bc`
    );
  });

  test("fills every placeholder of a nested path", () => {
    expect(
      fillPath("/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields/{Sid}", {
        AssistantSid: "UA1",
        TaskSid: "UD2",
        Sid: "UE3",
      })
    ).toBe("/v1/Assistants/UA1/Tasks/UD2/Fields/UE3");
  });

  test("rejects missing and traversal path parameters", () => {
    expect(() => fillPath("/v1/Assistants/{Sid}", {})).toThrow("Missing path parameter");
    expect(() => fillPath("/v1/Assistants/{Sid}", { Sid: ".." })).toThrow("Unsafe path parameter");
    expect(() => fillPath("/v1/Assistants/{Sid}", { Sid: "a/../../b" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("delete resolves to undefined for a 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new AutopilotClient({ fetch });
    await expect(client.deleteWebhook(ASSISTANT_SID, "UM1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(
      `https://autopilot.twilio.com/v1/Assistants/${ASSISTANT_SID}/Webhooks/UM1`
    );
  });

  test("sends HTTP basic auth when credentials are supplied", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AutopilotClient({ fetch, accountSid: "AC123", authToken: "secret" });
    await client.fetchAssistant(ASSISTANT_SID);
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC123:secret")}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ sid: ASSISTANT_SID })
    );
    const client = new AutopilotClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.fetchAssistant(ASSISTANT_SID)).resolves.toEqual({ sid: ASSISTANT_SID });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new AutopilotClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listTask(ASSISTANT_SID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const client = new AutopilotClient({ fetch, maxRetries: 3 });
    await expect(client.fetchDefaults(ASSISTANT_SID)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AutopilotClient({ fetch, maxRetries: 0 });
    await expect(client.fetchStyleSheet(ASSISTANT_SID)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AutopilotClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.fetchAssistant(ASSISTANT_SID, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols for the base URL", () => {
    const client = new AutopilotClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/Assistants")).toThrow("Unsupported protocol");
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new AutopilotClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.listAssistant()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(52);
    expect(new Set(keys).size).toBe(52);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedProperty: true }).success).toBe(false);
    }
  });

  test("fetch_assistant handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: ASSISTANT_SID, friendly_name: "Bot" }));
    const tools = createMcpTools(new AutopilotClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "fetch_assistant");
    if (!tool) {
      throw new Error("fetch_assistant tool missing");
    }
    const result = await tool.handler({ Sid: ASSISTANT_SID });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      sid: ASSISTANT_SID,
      friendly_name: "Bot",
    });
    expect(calls).toHaveLength(1);
  });

  test("update_task_actions posts the actions form field", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { greet: true } }));
    const server = createMcpServer(new AutopilotClient({ fetch }));
    const result = await server.callTool("update_task_actions", {
      AssistantSid: ASSISTANT_SID,
      TaskSid: TASK_SID,
      Actions: { greet: true },
    });
    expect(result.isError).toBeUndefined();
    expect(new URLSearchParams(calls[0]?.body ?? "").get("Actions")).toBe('{"greet":true}');
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const server = createMcpServer(new AutopilotClient({ fetch }));
    const invalid = await server.callTool("create_query", { AssistantSid: ASSISTANT_SID });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Language");
    const failure = await server.callTool("create_query", {
      AssistantSid: ASSISTANT_SID,
      Language: "en-US",
      Query: "hello",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("successful deletes report a no-content result", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new AutopilotClient({ fetch }));
    const result = await server.callTool("delete_assistant", { Sid: ASSISTANT_SID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("204 No Content");
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new AutopilotClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(52);
  });
});
