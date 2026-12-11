import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ENDPOINTS,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpTools,
  createSqsClient,
  findTool,
} from "../src/index.js";
import type { SdkClient } from "../src/index.js";

interface Recorded {
  method: string;
  pathname: string;
  search: string;
  body: string;
  headers: Record<string, string>;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
let flakyHits = 0;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = await request.text();
      recorded.push({
        method: request.method,
        pathname: url.pathname,
        search: url.search,
        body,
        headers: Object.fromEntries(request.headers.entries()),
      });

      if (url.pathname === "/flaky") {
        flakyHits += 1;
        if (flakyHits === 1) {
          return new Response("slow down", { status: 429, headers: { "retry-after": "0" } });
        }
        return new Response("recovered", { status: 200 });
      }
      if (url.pathname === "/boom") {
        return new Response("server error", { status: 503 });
      }
      if (url.pathname === "/json") {
        return Response.json({ QueueUrl: "https://sqs.us-east-1.amazonaws.com/123456789012/demo" });
      }
      return new Response("<QueueUrl>ok</QueueUrl>", {
        status: 200,
        headers: { "content-type": "text/xml" },
      });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

const makeClient = (): SdkClient => createSqsClient({ baseUrl, maxRetries: 2, retryDelayMs: 0 });

describe("SDK endpoints manifest", () => {
  test("covers every queue-scoped and root action with both verbs", () => {
    expect(SDK_ENDPOINTS.length).toBe(ENDPOINTS.length);
    expect(SDK_ENDPOINTS.length).toBe(48);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.has("GET /{AccountNumber}/{QueueName}/#Action=SendMessage")).toBe(true);
    expect(keys.has("POST /#Action=SendMessage")).toBe(true);
    expect(keys.has("GET /#Action=ListQueues")).toBe(true);
    expect(keys.has("POST /#Action=ListQueues")).toBe(true);
    expect(keys.has("POST /#Action=CancelMessageMoveTask")).toBe(true);
    expect(keys.has("GET /{AccountNumber}/{QueueName}/#Action=CreateQueue")).toBe(true);
    expect(keys.has("POST /{AccountNumber}/{QueueName}/#Action=CreateQueue")).toBe(true);
    expect(keys.has("GET /#Action=CreateQueue")).toBe(true);
    expect(keys.has("POST /#Action=CreateQueue")).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).size).toBe(48);
  });
});

describe("SDK client", () => {
  test("fills path params and query params and injects Action/Version", async () => {
    recorded.length = 0;
    const client = makeClient();
    const response = await client.call("GET_GetQueueAttributes", {
      pathParams: { AccountNumber: 123456789012, QueueName: "orders" },
      query: { AttributeNames: "All" },
    });
    expect(response.status).toBe(200);
    expect(response.ok).toBe(true);
    expect(response.text).toContain("QueueUrl");
    const hit = recorded[0];
    expect(hit?.method).toBe("GET");
    expect(hit?.pathname).toBe("/123456789012/orders/");
    expect(hit?.search).toContain("Action=GetQueueAttributes");
    expect(hit?.search).toContain("Version=2012-11-05");
    expect(hit?.search).toContain("AttributeNames=All");
  });

  test("POST sends a body with the form content type", async () => {
    recorded.length = 0;
    const client = makeClient();
    const response = await client.call("POST_ROOT_SendMessage", {
      body: "QueueUrl=https%3A%2F%2Fsqs.us-east-1.amazonaws.com&MessageBody=hello",
    });
    expect(response.status).toBe(200);
    const hit = recorded[0];
    expect(hit?.method).toBe("POST");
    expect(hit?.pathname).toBe("/");
    expect(hit?.body).toContain("MessageBody=hello");
    expect(hit?.headers["content-type"]).toContain("application/x-www-form-urlencoded");
  });

  test("retries a 429 honouring Retry-After and then succeeds", async () => {
    flakyHits = 0;
    const client = makeClient();
    const response = await client.request("GET", "/flaky");
    expect(response.status).toBe(200);
    expect(response.text).toBe("recovered");
    expect(flakyHits).toBe(2);
  });

  test("stops retrying after the configured budget and reports the failure", async () => {
    const client = createClient({ baseUrl, maxRetries: 1, retryDelayMs: 0 });
    const response = await client.request("GET", "/boom");
    expect(response.status).toBe(503);
    expect(response.ok).toBe(false);
  });

  test("parses JSON bodies and rejects unknown operations", async () => {
    const client = makeClient();
    const response = await client.request("GET", "/json");
    expect(response.json<{ QueueUrl: string }>().QueueUrl).toContain("demo");
    await expect(client.call("NOPE_Missing")).rejects.toThrow("unknown operation");
  });

  test("forwards custom headers and an abort signal", async () => {
    recorded.length = 0;
    const client = createClient({
      baseUrl,
      headers: { authorization: "AWS4-HMAC-SHA256 Credential=test" },
      maxRetries: 0,
    });
    const controller = new AbortController();
    await client.request("GET", "/#Action=ListQueues", {
      headers: { "x-amz-date": "20240101T000000Z" },
      signal: controller.signal,
    });
    const hit = recorded[0];
    expect(hit?.headers["authorization"]).toContain("AWS4-HMAC-SHA256");
    expect(hit?.headers["x-amz-date"]).toBe("20240101T000000Z");
    expect(hit?.search).toContain("Action=ListQueues");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.name.length).toBeGreaterThan(0);
    }
  });

  test("generates path-parameter schemas from the path template", () => {
    const tool = findTool("get_getqueueattributes");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({
      pathParams: { AccountNumber: "123456789012", QueueName: "orders" },
    });
    expect(parsed?.success).toBe(true);
    const missing = tool?.inputSchema.safeParse({ pathParams: {} });
    expect(missing?.success).toBe(false);
    const rootTool = findTool("get_root_listqueues");
    expect(rootTool?.inputSchema.safeParse({ query: { MaxResults: 10 } }).success).toBe(true);
  });

  test("handlers execute against the mock server and report errors", async () => {
    recorded.length = 0;
    const tools = createMcpTools(makeClient());
    const send = tools.find((tool) => tool.name === "get_sendmessage");
    expect(send).toBeDefined();
    const result = await send?.handler({
      pathParams: { AccountNumber: 123456789012, QueueName: "orders" },
      query: { MessageBody: "hi" },
    });
    expect(result?.isError).toBe(false);
    const payload = JSON.parse(result?.content[0]?.text ?? "{}") as { status: number };
    expect(payload.status).toBe(200);

    const invalid = await send?.handler({ pathParams: { QueueName: "orders" } });
    expect(invalid?.isError).toBe(true);

    const unknown = await callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
