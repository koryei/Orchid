import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const ACTION_ID = "01ARZ3NDEKTSV4RRFFQ69G5FAV";
const LOG_ID = "01GTB1KMX72QTJEXXXXXXXXXXX";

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /api/v1/check/",
      "GET /api/v1/configuration-link/",
      "GET /api/v1/execution-log/{execution_log_id}/",
      "GET /api/v1/exposed/",
      "POST /api/v1/exposed/{exposed_app_action_id}/execute/",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("check hits /api/v1/check/ and sends the API key header", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.check();
    expect(result).toEqual({ ok: true });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://nla.zapier.com/api/v1/check/");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-API-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getConfigurationLink sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ configuration_link: "https://nla.zapier.com/x" }));
    const client = createClient({ fetch, bearerToken: "tok-123" });
    const result = await client.getConfigurationLink();
    expect(result).toEqual({ configuration_link: "https://nla.zapier.com/x" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/configuration-link/");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-123");
  });

  test("listExposedActions decodes the exposed action response", async () => {
    const payload = {
      results: [
        {
          id: ACTION_ID,
          operation_id: "exposed_01ARZ3NDEKTSV4RRFFQ69G5FAV_execute",
          description: "Slack: Send Channel Message",
          params: { instructions: "str", Channel: "str" },
        },
      ],
      configuration_link: "https://nla.zapier.com/demo/",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const exposed = await client.listExposedActions();
    expect(exposed.results[0]?.description).toBe("Slack: Send Channel Message");
    expect(exposed.configuration_link).toBe("https://nla.zapier.com/demo/");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/exposed/");
  });

  test("executeAppAction posts JSON to the templated execute path", async () => {
    const response = {
      id: LOG_ID,
      action_used: "Slack: Send Channel Message",
      input_params: { Channel: "fun-zapier" },
      review_url: "https://nla.zapier.com/execution/x/?needs_confirmation=true",
      additional_results: [],
      status: "preview",
    };
    const { fetch, calls } = mockFetch(() => json(response));
    const client = new OrchidClient({ fetch });
    const result = await client.executeAppAction(ACTION_ID, {
      instructions: "say Hello World to #fun-zapier",
      preview_only: true,
    });
    expect(result.status).toBe("preview");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/api/v1/exposed/${ACTION_ID}/execute/`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      instructions: "say Hello World to #fun-zapier",
      preview_only: true,
    });
  });

  test("getExecutionLog interpolates the id into the path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: LOG_ID, action_used: "Gmail: Find Email", input_params: {}, review_url: "", additional_results: [] })
    );
    const client = new OrchidClient({ fetch });
    await client.getExecutionLog(LOG_ID);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/api/v1/execution-log/${LOG_ID}/`);
  });

  test("rejects malformed path ids before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getExecutionLog("lower-case")).rejects.toThrow("Invalid execution_log_id");
    await expect(client.executeAppAction("../escape", { instructions: "x" })).rejects.toThrow(
      "Invalid exposed_app_action_id"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: "slow down" }, 429, { "Retry-After": "0" })
        : json({ results: [], configuration_link: "" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listExposedActions()).resolves.toEqual({ results: [], configuration_link: "" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.check().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors and keeps the error body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.executeAppAction(ACTION_ID, { instructions: "x" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toEqual({ error: "bad key" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response and on failures returns raw text", async () => {
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response("{not-json", { status: 200 }) : new Response("{not-json", { status: 400 })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.check()).rejects.toThrow("Malformed JSON response");
    const error = await client.check().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("{not-json");
    }
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.check({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and protocol-relative paths", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/api/v1/check/")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "https://nla.zapier.com" }).buildUrl("//evil.test/api/v1/check/")
    ).toThrow("Invalid endpoint path");
    expect(() =>
      new OrchidClient({ baseUrl: "https://nla.zapier.com" }).buildUrl("https://evil.test/steal")
    ).toThrow("Invalid endpoint path");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.check()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /api/v1/check/",
      "GET /api/v1/configuration-link/",
      "GET /api/v1/execution-log/{execution_log_id}/",
      "GET /api/v1/exposed/",
      "POST /api/v1/exposed/{exposed_app_action_id}/execute/",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_exposed_actions handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ results: [], configuration_link: "https://nla.zapier.com/cfg" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_exposed_actions");
    if (!tool) {
      throw new Error("list_exposed_actions tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      results: [],
      configuration_link: "https://nla.zapier.com/cfg",
    });
  });

  test("execute_app_action_endpoint validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("execute_app_action_endpoint", {
      exposed_app_action_id: "nope",
      instructions: "x",
    });
    expect(invalid.isError).toBe(true);
    const missing = await server.callTool("execute_app_action_endpoint", { exposed_app_action_id: ACTION_ID });
    expect(missing.isError).toBe(true);
    const failure = await server.callTool("execute_app_action_endpoint", {
      exposed_app_action_id: ACTION_ID,
      instructions: "send a poem to slack",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("get_execution_log_endpoint forwards the id and returns the log", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: LOG_ID, action_used: "Gmail: Find Email", input_params: {}, review_url: "", additional_results: [] })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_execution_log_endpoint", { execution_log_id: LOG_ID });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/api/v1/execution-log/${LOG_ID}/`);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
