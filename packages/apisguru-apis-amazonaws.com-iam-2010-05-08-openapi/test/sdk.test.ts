/**
 * SDK and MCP server tests for the IAM package.
 *
 * Every test starts a local mock IAM endpoint with Bun.serve on port 0, so the
 * SDK talks real HTTP through fetch instead of a stubbed implementation.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { IamApiError, IamClient, SDK_ENDPOINTS, actionOf } from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface Received {
  method: string;
  action: string | null;
  version: string | null;
  params: URLSearchParams;
  body: string;
}

interface MockServer {
  baseUrl: string;
  received: Received[];
  stop: () => void;
}

const servers: MockServer[] = [];

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

/** Starts a mock IAM endpoint; the first reply is shaped by `options`. */
function startServer(options: { status?: number; retryAfter?: string; body?: string } = {}): MockServer {
  const received: Received[] = [];
  let calls = 0;
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "POST" ? await request.text() : "";
      received.push({
        method: request.method,
        action: url.searchParams.get("Action"),
        version: url.searchParams.get("Version"),
        params: url.searchParams,
        body,
      });
      calls += 1;
      const status = calls === 1 ? (options.status ?? 200) : 200;
      const headers: Record<string, string> = { "content-type": "text/xml" };
      if (calls === 1 && options.retryAfter !== undefined) {
        headers["retry-after"] = options.retryAfter;
      }
      return new Response(status === 200 ? (options.body ?? "<ListUsersResponse/>") : "<Error/>", {
        status,
        headers,
      });
    },
  });
  const mock: MockServer = {
    baseUrl: `http://127.0.0.1:${server.port}`,
    received,
    stop: () => {
      server.stop(true);
    },
  };
  servers.push(mock);
  return mock;
}

describe("IAM SDK", () => {
  test("get request carries Action, Version and parameters in the query", async () => {
    const mock = startServer();
    const client = new IamClient({ baseUrl: mock.baseUrl });
    const response = await client.request("GET", "/#Action=ListUsers", {
      query: { PathPrefix: "/staff/", MaxItems: 5 },
    });
    expect(response.ok).toBe(true);
    expect(response.status).toBe(200);
    expect(response.body).toContain("ListUsersResponse");
    const first = mock.received[0];
    expect(first?.method).toBe("GET");
    expect(first?.action).toBe("ListUsers");
    expect(first?.version).toBe("2010-05-08");
    expect(first?.params.get("PathPrefix")).toBe("/staff/");
    expect(first?.params.get("MaxItems")).toBe("5");
  });

  test("post request sends parameters as a form body", async () => {
    const mock = startServer();
    const client = new IamClient({ baseUrl: mock.baseUrl });
    await client.request("POST", "/#Action=CreateUser", {
      query: { UserName: "alice", Tags: ["a", "b"] },
    });
    const first = mock.received[0];
    expect(first?.method).toBe("POST");
    expect(first?.params.get("Action")).toBe("CreateUser");
    const body = new URLSearchParams(first?.body ?? "");
    expect(body.get("UserName")).toBe("alice");
    expect(body.get("Tags.member.1")).toBe("a");
    expect(body.get("Tags.member.2")).toBe("b");
  });

  test("throttled responses are retried after Retry-After", async () => {
    const mock = startServer({ status: 429, retryAfter: "0" });
    const client = new IamClient({ baseUrl: mock.baseUrl, maxRetries: 2 });
    const response = await client.action("GetUser", { query: { UserName: "bob" } });
    expect(response.ok).toBe(true);
    expect(mock.received.length).toBe(2);
    expect(mock.received[1]?.params.get("UserName")).toBe("bob");
  });

  test("non-retryable failures raise IamApiError with the upstream status", async () => {
    const mock = startServer({ status: 403 });
    const client = new IamClient({ baseUrl: mock.baseUrl, maxRetries: 0 });
    const error = await client.action("DeleteUser").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(IamApiError);
    expect((error as IamApiError).status).toBe(403);
    expect(mock.received.length).toBe(1);
  });

  test("abort signal cancels the call before any request is sent", async () => {
    const mock = startServer();
    const controller = new AbortController();
    controller.abort();
    const client = new IamClient({ baseUrl: mock.baseUrl });
    const error = await client
      .request("GET", "/#Action=ListRoles", { signal: controller.signal })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(Error);
    expect(mock.received.length).toBe(0);
  });

  test("endpoint manifest covers every action with GET and POST", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(0);
    expect(SDK_ENDPOINTS.length % 2).toBe(0);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/#Action=")).toBe(true);
      expect(actionOf(endpoint.path).length).toBeGreaterThan(0);
      expect(endpoint.operationId).toBe(`${endpoint.method}_${actionOf(endpoint.path)}`);
    }
  });
});

describe("IAM MCP server", () => {
  test("one tool per endpoint with a Zod schema and a handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ params: { UserName: "alice" } }).success).toBe(true);
    }
    expect(listTools().length).toBe(MCP_TOOLS.length);
    expect(findTool("GET_ListUsers")?.method).toBe("GET");
  });

  test("tool handler performs the request with validated parameters", async () => {
    const mock = startServer();
    const client = new IamClient({ baseUrl: mock.baseUrl });
    const response = await callTool("POST_CreateRole", { params: { RoleName: "deploy" } }, client);
    expect(response.ok).toBe(true);
    const first = mock.received[0];
    expect(first?.method).toBe("POST");
    expect(first?.action).toBe("CreateRole");
    expect(new URLSearchParams(first?.body ?? "").get("RoleName")).toBe("deploy");
  });

  test("tool handler rejects invalid input without calling the server", async () => {
    const mock = startServer();
    const client = new IamClient({ baseUrl: mock.baseUrl });
    const tool = findTool("GET_ListUsers");
    const error = await tool
      ?.handler({ params: { UserName: { nested: true } } }, client)
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(Error);
    expect(mock.received.length).toBe(0);
  });
});
