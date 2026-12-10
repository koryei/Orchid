import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OpsWorksClient,
  SDK_ENDPOINTS,
  createClient,
  endpointPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { MCP_SERVER } from "../src/index";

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

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const stackId = "7e0f1a2b-1111-2222-3333-444455556666";
const instanceId = "9a8b7c6d-aaaa-bbbb-cccc-ddddeeeeffff";

describe("SDK endpoint manifest", () => {
  test("lists every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(74);
    expect(keys).toContain("POST /#X-Amz-Target=OpsWorks_20130218.AssignInstance");
    expect(keys).toContain("POST /#X-Amz-Target=OpsWorks_20130218.DescribeStacks");
    expect(keys).toContain("POST /#X-Amz-Target=OpsWorks_20130218.UpdateVolume");
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "POST")).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OpsWorksClient", () => {
  test("posts the X-Amz-Target header and JSON body for DescribeStacks", async () => {
    const { fetch, calls } = mockFetch(() => json({ Stacks: [{ StackId: stackId }] }));
    const client = new OpsWorksClient({ fetch });
    const result = await client.invoke("DescribeStacks", { body: { StackIds: [stackId] } });
    expect(result).toEqual({ Stacks: [{ StackId: stackId }] });
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    const url = new URL(call.url);
    expect(url.origin).toBe("https://opsworks.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/");
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("OpsWorks_20130218.DescribeStacks");
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ StackIds: [stackId] });
  });

  test("honours region, custom headers and baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({
      fetch,
      region: "eu-west-1",
      headers: { Authorization: "AWS4-HMAC-SHA256 Credential=x" },
    });
    await client.invoke("DescribeMyUserProfile");
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(new URL(call.url).origin).toBe("https://opsworks.eu-west-1.amazonaws.com");
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 Credential=x");
    expect(call.body).toBeNull();

    const custom = new OpsWorksClient({ baseUrl: "https://example.test/api/" });
    expect(custom.buildUrl(endpointPath("StartStack")).toString()).toBe("https://example.test/api/");
  });

  test("keeps requests same-origin and rejects bad protocols or CRLF headers", async () => {
    expect(() => new OpsWorksClient({ baseUrl: "ftp://example.test" }).buildUrl("/")).toThrow(
      "Unsupported protocol"
    );
    const client = new OpsWorksClient({ baseUrl: "https://example.test" });
    expect(client.buildUrl("//evil.test/x").origin).toBe("https://example.test");
    expect(client.buildUrl("/\\evil.test/x").origin).toBe("https://example.test");
    const { fetch } = mockFetch(() => json({}));
    const crlf = new OpsWorksClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(crlf.invoke("DescribeMyUserProfile")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ __type: "ThrottlingException" }, 429, { "Retry-After": "0" })
        : json({ Stacks: [] })
    );
    const client = new OpsWorksClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.invoke("DescribeStacks")).resolves.toEqual({ Stacks: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ __type: "ResourceNotFoundException" }, 400));
    const client = new OpsWorksClient({ fetch, maxRetries: 3 });
    const error = await client.invoke("DescribeStacks").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toEqual({ __type: "ResourceNotFoundException" });
    }
    expect(calls).toHaveLength(1);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ __type: "ServiceUnavailable" }, 503));
    const client = new OpsWorksClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.invoke("DescribeStacks").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OpsWorksClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.invoke("DescribeStacks", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(keys)).toEqual(
      new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`))
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK calls with typed input", async () => {
    const { fetch, calls } = mockFetch(() => json({ StackId: stackId }));
    const tools = createMcpTools(new OpsWorksClient({ fetch }));
    const start = tools.find((entry) => entry.name === "start_stack");
    const reboot = tools.find((entry) => entry.name === "reboot_instance");
    if (!start || !reboot) throw new Error("MCP tools missing");
    const started = await start.handler({ StackId: stackId });
    expect(started.isError).toBeUndefined();
    expect(JSON.parse(started.content[0]?.text ?? "{}")).toEqual({ StackId: stackId });
    const rebooted = await reboot.handler({ InstanceId: instanceId });
    expect(rebooted.isError).toBeUndefined();
    const call = calls[1];
    if (!call) throw new Error("no call recorded");
    expect(call.headers.get("X-Amz-Target")).toBe("OpsWorks_20130218.RebootInstance");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ InstanceId: instanceId });
  });

  test("handlers forward query parameters for DescribeEcsClusters", async () => {
    const { fetch, calls } = mockFetch(() => json({ EcsClusters: [] }));
    const server = createMcpServer(new OpsWorksClient({ fetch }));
    const result = await server.callTool("describe_ecs_clusters", {
      StackId: stackId,
      MaxResults: 5,
      NextToken: "tok-1",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("tok-1");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ __type: "ValidationException" }, 400));
    const server = createMcpServer(new OpsWorksClient({ fetch }));
    const invalid = await server.callTool("delete_stack", { StackId: "" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input")).toBe(true);
    const wrongType = await server.callTool("grant_access", {
      InstanceId: instanceId,
      ValidForInMinutes: "soon",
    });
    expect(wrongType.isError).toBe(true);
    const failure = await server.callTool("delete_stack", { StackId: stackId });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("default server instance exposes the full catalogue and rejects unknown tools", async () => {
    expect(MCP_SERVER.listTools()).toHaveLength(MCP_TOOLS.length);
    const result = await MCP_SERVER.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
