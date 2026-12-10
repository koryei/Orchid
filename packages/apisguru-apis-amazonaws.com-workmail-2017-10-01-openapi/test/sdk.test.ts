import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  ValidationError,
  WorkMailClient,
  targetHeader,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const OPERATION_COUNT = 80;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a POST target path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_COUNT);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "POST")).toBe(true);
    expect(SDK_ENDPOINTS.every((entry) => entry.path.startsWith("/#X-Amz-Target=WorkMailService."))).toBe(
      true
    );
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.path)).size).toBe(OPERATION_COUNT);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toContain("ListUsers");
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toContain("UpdateResource");
  });

  test("targetHeader splits the OpenAPI fragment into header entries", () => {
    expect(targetHeader("/#X-Amz-Target=WorkMailService.CreateUser")).toEqual({
      "X-Amz-Target": "WorkMailService.CreateUser",
    });
    expect(targetHeader("/plain")).toEqual({});
  });
});

describe("WorkMailClient", () => {
  test("listUsers posts the JSON body with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Users: [{ Id: "u-1", Name: "alice", State: "ENABLED" }] })
    );
    const client = new WorkMailClient({ fetch, region: "eu-west-1" });
    const result = await client.request<{ Users: unknown[] }>("ListUsers", {
      body: { OrganizationId: "m-123" },
    });
    expect(result.Users).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://workmail.eu-west-1.amazonaws.com/");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("WorkMailService.ListUsers");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ OrganizationId: "m-123" });
  });

  test("query parameters are forwarded for paginated operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ Groups: [], NextToken: "next" }));
    const client = new WorkMailClient({ fetch });
    const result = await client.request<{ NextToken: string }>("ListGroups", {
      body: { OrganizationId: "m-123" },
      query: { MaxResults: 25, NextToken: "abc" },
    });
    expect(result.NextToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("MaxResults")).toBe("25");
    expect(url.searchParams.get("NextToken")).toBe("abc");
  });

  test("rejects calls missing required OpenAPI properties", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WorkMailClient({ fetch });
    const error = await client.request("CreateUser", { body: { OrganizationId: "m-1" } }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ValidationError).toBe(true);
    if (error instanceof ValidationError) {
      expect(error.missing).toEqual(["Name", "DisplayName", "Password"]);
      expect(error.message).toContain("CreateUser requires");
    }
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ OrganizationId: "m-1" })
    );
    const client = new WorkMailClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.request("DescribeOrganization", {
      body: { OrganizationId: "m-123" },
    });
    expect(result).toEqual({ OrganizationId: "m-1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new WorkMailClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .request("ListOrganizations", { body: {} })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new WorkMailClient({ fetch, maxRetries: 3 });
    await expect(
      client.request("DeleteUser", { body: { OrganizationId: "m-1", UserId: "u-1" } })
    ).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new WorkMailClient({ fetch, maxRetries: 0, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.request("ListOrganizations", { body: {} })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects non-http base URLs", () => {
    const client = new WorkMailClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/")).toThrow("Unsupported protocol");
  });

  test("forwards the lazily provided authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new WorkMailClient({ fetch, getAuthHeader: () => "AWS4-HMAC-SHA256 Credential=x" });
    await client.request("ListOrganizations", { body: {} });
    expect(calls[0]?.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 Credential=x");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toBe("POST");
      expect(tool.path.startsWith("/#X-Amz-Target=WorkMailService.")).toBe(true);
      expect(tool.inputSchema.safeParse({ bogus: true }).success).toBe(false);
    }
    expect(MCP_TOOLS.map((tool) => tool.name)).toContain("create_user");
    expect(MCP_TOOLS.map((tool) => tool.name)).toContain("get_mailbox_details");
  });

  test("create_user handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ UserId: "u-1" }));
    const tools = createMcpTools(new WorkMailClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_user");
    if (!tool) {
      throw new Error("create_user tool missing");
    }
    const result = await tool.handler({
      OrganizationId: "m-123",
      Name: "alice",
      DisplayName: "Alice",
      Password: "correct-horse",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ UserId: "u-1" });
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("WorkMailService.CreateUser");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new WorkMailClient({ fetch }));

    const invalid = await server.callTool("get_mailbox_details", { OrganizationId: "m-123" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input:")).toBe(true);

    const failure = await server.callTool("get_mailbox_details", {
      OrganizationId: "m-123",
      UserId: "u-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new WorkMailClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
