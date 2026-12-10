import { describe, expect, test } from "bun:test";
import {
  ACTIONS,
  API_VERSION,
  ApiError,
  SDK_ENDPOINTS,
  actionPath,
  createClient,
  serializeParams,
  type ActionParams,
  type FetchLike,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function xml(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/xml", ...headers } });
}

const stacksXml =
  "<DescribeStacksResponse><DescribeStacksResult><Stacks><member>" +
  "<StackName>demo</StackName><StackStatus>CREATE_COMPLETE</StackStatus>" +
  "</member></Stacks></DescribeStacksResult></DescribeStacksResponse>";

describe("SDK endpoint manifest", () => {
  test("exposes both HTTP verbs for every OpenAPI action", () => {
    expect(SDK_ENDPOINTS).toHaveLength(ACTIONS.length * 2);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const action of ACTIONS) {
      expect(keys.has(`GET ${actionPath(action.name)}`)).toBe(true);
      expect(keys.has(`POST ${actionPath(action.name)}`)).toBe(true);
    }
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(ACTIONS.map((a) => a.name)).size).toBe(ACTIONS.length);
  });

  test("serializeParams repeats array keys and drops empty values", () => {
    const params: ActionParams = {
      StackName: "demo",
      Capabilities: ["CAPABILITY_IAM", "CAPABILITY_AUTO_EXPAND"],
      TimeoutInMinutes: 30,
      EnableTerminationProtection: false,
      Tags: [{ Key: "env", Value: "test" }, { Key: "team", Value: "platform" }],
      TemplateBody: undefined,
    };
    const search = new URLSearchParams(serializeParams(params));
    expect(search.get("StackName")).toBe("demo");
    expect(search.getAll("Capabilities")).toEqual(["CAPABILITY_IAM", "CAPABILITY_AUTO_EXPAND"]);
    expect(search.get("TimeoutInMinutes")).toBe("30");
    expect(search.get("EnableTerminationProtection")).toBe("false");
    expect(search.getAll("Tags")).toEqual([
      '{"Key":"env","Value":"test"}',
      '{"Key":"team","Value":"platform"}',
    ]);
    expect(search.has("TemplateBody")).toBe(false);
  });
});

describe("CfnClient", () => {
  test("describeStacks sends a signed GET with Action and Version", async () => {
    const { fetch, calls } = mockFetch(() => xml(stacksXml));
    const client = createClient({ fetch });
    const response = await client.describeStacks({ StackName: "demo" });
    expect(response.status).toBe(200);
    expect(response.text).toContain("CREATE_COMPLETE");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://cloudformation.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/");
    expect(url.searchParams.get("Action")).toBe("DescribeStacks");
    expect(url.searchParams.get("Version")).toBe(API_VERSION);
    expect(url.searchParams.get("StackName")).toBe("demo");
    expect(calls[0]?.method).toBe("GET");
  });

  test("call('POST') form-encodes parameters into the body", async () => {
    const { fetch, calls } = mockFetch(() => xml("<CreateStackResponse/>"));
    const client = createClient({ fetch, region: "eu-west-1" });
    await client.call("POST", "CreateStack", { StackName: "demo", Capabilities: ["CAPABILITY_IAM"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://cloudformation.eu-west-1.amazonaws.com");
    expect(url.searchParams.get("Action")).toBe("CreateStack");
    expect(url.searchParams.has("StackName")).toBe(false);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("StackName")).toBe("demo");
    expect(body.getAll("Capabilities")).toEqual(["CAPABILITY_IAM"]);
    expect(body.get("Version")).toBe(API_VERSION);
  });

  test("sends a raw XML body when one is provided", async () => {
    const { fetch, calls } = mockFetch(() => xml("<UpdateStackResponse/>"));
    const client = createClient({ fetch });
    await client.updateStack(
      { StackName: "demo" },
      { body: "<UpdateStackInput><StackName>demo</StackName></UpdateStackInput>" }
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Content-Type")).toBe("text/xml");
    expect(calls[0]?.body).toContain("<UpdateStackInput>");
  });

  test("merges default and per-call headers", async () => {
    const { fetch, calls } = mockFetch(() => xml(stacksXml));
    const client = createClient({
      fetch,
      headers: { "X-Amz-Date": "20240101T000000Z" },
    });
    await client.describeStacks(undefined, { headers: { "X-Amz-Security-Token": "session-token" } });
    expect(calls[0]?.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    expect(calls[0]?.headers.get("X-Amz-Security-Token")).toBe("session-token");
  });

  test("buildUrl stays same-origin and rejects unsupported protocols", () => {
    const client = createClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("DescribeStacks", { StackName: "demo" });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/");
    expect(url.searchParams.get("StackName")).toBe("demo");
    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("DescribeStacks")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => xml(stacksXml));
    const client = createClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.describeStacks()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? xml("<Error>slow down</Error>", 429, { "Retry-After": "0" }) : xml(stacksXml)
    );
    const client = createClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const response = await client.describeStacks();
    expect(response.status).toBe(200);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => xml("<Error>down</Error>", 503));
    const client = createClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.describeStacks().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("<Error>down</Error>");
    }
    expect(calls).toHaveLength(2);
  });

  test("maps documented 4xx error responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => xml("<Error>invalid stack</Error>", 480));
    const client = createClient({ fetch, maxRetries: 3 });
    const error = await client.describeStacks().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(480);
    }
    expect(calls).toHaveLength(1);
  });

  test("parses JSON responses when the payload is JSON", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response(JSON.stringify({ Stacks: [{ StackName: "demo" }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
    );
    const client = createClient({ fetch });
    const response = await client.listStacks();
    expect(response.data).toEqual({ Stacks: [{ StackName: "demo" }] });
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = createClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.describeStacks(undefined, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("describe_stacks handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => xml(stacksXml));
    const tools = createMcpTools(createClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "describe_stacks");
    if (!tool) {
      throw new Error("describe_stacks tool missing");
    }
    const result = await tool.handler({ params: { StackName: "demo" } });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}") as { status: number; data: string };
    expect(payload.status).toBe(200);
    expect(payload.data).toContain("CREATE_COMPLETE");
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("Action")).toBe("DescribeStacks");
  });

  test("post tool uses the POST verb and validates input", async () => {
    const { fetch, calls } = mockFetch(() => xml("<CreateStackResponse/>"));
    const tools = createMcpTools(createClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_stack_post");
    if (!tool) {
      throw new Error("create_stack_post tool missing");
    }
    expect(tool.method).toBe("POST");
    const invalid = await tool.handler({ params: { StackName: 10 }, body: "" });
    expect(invalid.isError).toBe(true);
    const wrongMethod = await tool.handler({ method: "GET" });
    expect(wrongMethod.isError).toBe(true);
    const ok = await tool.handler({ params: { StackName: "demo" } });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
  });

  test("HTTP failures surface as tool errors", async () => {
    const { fetch } = mockFetch(() => xml("<Error>denied</Error>", 480));
    const server = createMcpServer(createClient({ fetch }));
    const failure = await server.callTool("describe_stacks", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("480:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = MCP_SERVER;
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
