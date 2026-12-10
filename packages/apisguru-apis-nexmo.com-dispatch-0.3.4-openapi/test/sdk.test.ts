import { describe, expect, test } from "bun:test";
import { ApiError, DispatchClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import type { CreateWorkflowRequest } from "../src/client.js";
import { CreateWorkflowInput, MCP_TOOLS, createWorkflowTool, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  authorization: string | null;
}

const WORKFLOW_BODY: CreateWorkflowRequest = {
  template: "failover",
  workflow: [
    {
      to: { type: "sms", number: "447700900001" },
      from: { type: "sms", number: "447700900000" },
      message: { content: { type: "text", text: "first attempt" } },
      failover: { condition_status: "delivered", expiry_time: 600 },
    },
    {
      to: { type: "whatsapp", number: "447700900002" },
      from: { type: "whatsapp", number: "447700900000" },
      message: { content: { type: "text", text: "second attempt" } },
    },
  ],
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
    });
    return queue.shift() ?? jsonResponse({ detail: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover POST /", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const endpoint = SDK_ENDPOINTS[0];
    expect(endpoint?.method).toBe("POST");
    expect(endpoint?.path).toBe("/");
    expect(endpoint?.operationId).toBe("createWorkflow");

    const tool = MCP_TOOLS.find((entry) => entry.method === "POST" && entry.path === "/");
    expect(tool).toBeDefined();
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect(findTool("create_workflow")?.operationId).toBe("createWorkflow");
  });
});

describe("DispatchClient", () => {
  test("posts the workflow body as JSON to the dispatch base path", async () => {
    const mock = makeFetch([jsonResponse({ dispatch_uuid: "aaaaaaaa-bbbb-cccc-dddd-0123456789ab" }, 202)]);
    const client = createClient({ fetch: mock.fetch, bearerToken: "jwt-token" });
    const result = await client.createWorkflow({ body: WORKFLOW_BODY });

    expect(result.dispatch_uuid).toBe("aaaaaaaa-bbbb-cccc-dddd-0123456789ab");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.nexmo.com");
    expect(url.pathname).toBe("/v0.1/dispatch/");
    expect(call?.authorization).toBe("Bearer jwt-token");
    expect(call?.body).toBe(JSON.stringify(WORKFLOW_BODY));
  });

  test("honours a custom base URL and basic auth credentials", async () => {
    const mock = makeFetch([jsonResponse({ dispatch_uuid: "uuid-1" }, 202)]);
    const client = new DispatchClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test/v0.1/dispatch",
      basicAuth: { username: "user", password: "pass" },
    });
    const result = await client.createWorkflow({ body: { template: "failover", workflow: [] } });

    expect(result.dispatch_uuid).toBe("uuid-1");
    expect(mock.calls[0]?.url).toBe("https://example.test/v0.1/dispatch/");
    expect(mock.calls[0]?.authorization).toBe(`Basic ${btoa("user:pass")}`);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ detail: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ dispatch_uuid: "uuid-2" }, 202),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.createWorkflow({ body: WORKFLOW_BODY });

    expect(result.dispatch_uuid).toBe("uuid-2");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ detail: "unavailable" }, 503),
      jsonResponse({ detail: "unavailable" }, 503),
      jsonResponse({ dispatch_uuid: "uuid-3" }, 202),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.createWorkflow({ body: WORKFLOW_BODY });

    expect(result.dispatch_uuid).toBe("uuid-3");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ type: "about:blank", detail: "Invalid params", instance: "/" }, 400),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.createWorkflow({ body: WORKFLOW_BODY })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 202 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json", 202)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.createWorkflow({ body: WORKFLOW_BODY })).rejects.toBeInstanceOf(ApiError);
  });
});

describe("MCP tool handlers", () => {
  test("create_workflow handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ dispatch_uuid: "uuid-4" }, 202)]);
    const tool = createWorkflowTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse(WORKFLOW_BODY);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.dispatch_uuid).toBe("uuid-4");
    expect(mock.calls.length).toBe(1);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual(WORKFLOW_BODY);
  });

  test("create_workflow schema rejects an unknown message content type", () => {
    const parsed = CreateWorkflowInput.safeParse({
      workflow: [
        {
          to: { type: "sms" },
          from: { type: "sms" },
          message: { content: { type: "carrier-pigeon" } },
        },
      ],
    });
    expect(parsed.success).toBe(false);
  });

  test("create_workflow schema rejects unknown properties", () => {
    const parsed = CreateWorkflowInput.safeParse({ unexpected: true });
    expect(parsed.success).toBe(false);
  });

  test("create_workflow schema rejects a failover expiry_time below the minimum", () => {
    const parsed = CreateWorkflowInput.safeParse({
      workflow: [
        {
          to: { type: "sms" },
          from: { type: "sms" },
          message: { content: { type: "text", text: "hi" } },
          failover: { expiry_time: 5 },
        },
      ],
    });
    expect(parsed.success).toBe(false);
  });
});
