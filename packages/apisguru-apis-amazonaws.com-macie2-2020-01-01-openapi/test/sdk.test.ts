import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MacieClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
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
      url,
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

const bucketArn = "arn:aws:s3:::example-bucket";

describe("SDK endpoint manifest", () => {
  test("covers all 79 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(79);
    expect(OPERATION_IDS).toHaveLength(79);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(79);
    expect(keys).toContain("POST /invitations/accept");
    expect(keys).toContain("GET /macie");
    expect(keys).toContain("DELETE /tags/{resourceArn}#tagKeys");
    expect(keys).toContain("PATCH /macie/members/{id}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("MacieClient", () => {
  test("getMacieSession issues a GET to /macie and parses JSON", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ status: "ENABLED", findingPublishingFrequency: "SIX_HOURS", serviceRole: "arn:role" })
    );
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.getMacieSession();
    expect(result.status).toBe("ENABLED");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.origin).toBe("https://macie2.eu-west-1.amazonaws.com");
    expect(calls[0]?.url.pathname).toBe("/macie");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAllowList resolves the {id} path template", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: "abc123", name: "my-list", status: { code: "OK" } })
    );
    const client = new MacieClient({ fetch });
    const result = await client.getAllowList({ id: "abc123" });
    expect(result.name).toBe("my-list");
    expect(calls[0]?.url.pathname).toBe("/allow-lists/abc123");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createClassificationJob posts the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ jobId: "job-1", jobArn: "arn:job-1" }));
    const client = new MacieClient({ fetch });
    const body = { clientToken: "t", jobType: "ONE_TIME", name: "job", s3JobDefinition: {} };
    const result = await client.createClassificationJob(body);
    expect(result.jobId).toBe("job-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe("/jobs");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("listMembers forwards pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ members: [{ accountId: "1" }], nextToken: "n" }));
    const client = new MacieClient({ fetch });
    const result = await client.listMembers({ maxResults: 5, nextToken: "cursor", onlyAssociated: true });
    expect(result.nextToken).toBe("n");
    const url = calls[0]?.url;
    expect(url?.pathname).toBe("/members");
    expect(url?.searchParams.get("maxResults")).toBe("5");
    expect(url?.searchParams.get("nextToken")).toBe("cursor");
    expect(url?.searchParams.get("onlyAssociated")).toBe("true");
  });

  test("fragment paths send marker values as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ artifacts: [{ arn: bucketArn }] }));
    const client = new MacieClient({ fetch });
    const result = await client.listResourceProfileArtifacts({ resourceArn: bucketArn, nextToken: "p2" });
    expect(result.artifacts).toEqual([{ arn: bucketArn }]);
    expect(calls[0]?.url.pathname).toBe("/resource-profiles/artifacts");
    expect(calls[0]?.url.searchParams.get("resourceArn")).toBe(bucketArn);
    expect(calls[0]?.url.searchParams.get("nextToken")).toBe("p2");
  });

  test("untagResource repeats array query values", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new MacieClient({ fetch });
    const result = await client.untagResource({ resourceArn: bucketArn }, { tagKeys: ["a", "b"] });
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.searchParams.getAll("tagKeys")).toEqual(["a", "b"]);
  });

  test("updateMemberSession sends PATCH with a body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new MacieClient({ fetch });
    await client.updateMemberSession({ id: "member-1" }, { status: "PAUSED" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.pathname).toBe("/macie/members/member-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ status: "PAUSED" });
  });

  test("rejects path traversal and missing path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new MacieClient({ fetch });
    await expect(client.getMember({ id: "../../admin" })).rejects.toThrow("Unsafe path parameter");
    await expect(client.getMember({ id: "a/b" })).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/members/{id}", {})).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection and non-http base URLs", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new MacieClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.getMacieSession()).rejects.toThrow("Invalid CRLF sequence");
    expect(() => new MacieClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/macie")).toThrow(
      "Unsupported protocol"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow" }, 429, { "Retry-After": "0" }) : json({ status: "ENABLED" })
    );
    const client = new MacieClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getMacieSession()).resolves.toEqual({ status: "ENABLED" });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for non-retryable 4xx without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new MacieClient({ fetch, maxRetries: 3 });
    const error = await client.getMacieSession().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.body).toEqual({ message: "denied" });
    }
    expect(calls).toHaveLength(1);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new MacieClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getUsageTotals().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new MacieClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMacieSession({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("request() dispatches by operationId and rejects unknown operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ invitationsCount: 3 }));
    const client = new MacieClient({ fetch });
    const result = await client.request("GetInvitationsCount");
    expect(result.invitationsCount).toBe(3);
    expect(calls[0]?.url.pathname).toBe("/invitations/count");
    await expect(client.request("NoSuchOperation" as never)).rejects.toThrow("Unknown operation");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(79);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedProperty: true }).success).toBe(false);
    }
  });

  test("handlers execute SDK calls with path and query parameters", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ id: "abc", name: "list" }) : json({ members: [{ accountId: "1" }] })
    );
    const tools = createMcpTools(new MacieClient({ fetch }));
    const getAllowList = tools.find((entry) => entry.name === "get_allow_list");
    const listMembers = tools.find((entry) => entry.name === "list_members");
    if (!getAllowList || !listMembers) {
      throw new Error("MCP tools missing");
    }
    const allowed = await getAllowList.handler({ id: "abc" });
    expect(allowed.isError).toBeUndefined();
    expect(JSON.parse(allowed.content[0]?.text ?? "{}")).toEqual({ id: "abc", name: "list" });
    const members = await listMembers.handler({ maxResults: 2 });
    expect(members.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe("/allow-lists/abc");
    expect(calls[1]?.url.searchParams.get("maxResults")).toBe("2");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new MacieClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_member", { id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_member", { id: "member-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("tag_resource tool posts the body to the resource ARN path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new MacieClient({ fetch }));
    const result = await server.callTool("tag_resource", {
      resourceArn: bucketArn,
      body: { tags: { team: "sec" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`/tags/${encodeURIComponent(bucketArn)}`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { team: "sec" } });
  });

  test("unknown tools return an error result and listTools covers everything", async () => {
    const server = createMcpServer(new MacieClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(79);
  });
});
