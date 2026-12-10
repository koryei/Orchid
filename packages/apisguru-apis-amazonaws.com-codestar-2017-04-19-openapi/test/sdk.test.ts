import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TARGET_PREFIX,
  CodeStarClient,
  createClient,
  type FetchLike,
  type ListProjectsResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

const projectId = "my-project";
const userArn = "arn:aws:iam::123456789012:user/Alice";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(18);
    expect(SDK_ENDPOINTS.every((e) => e.method === "POST")).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain(`POST /#X-Amz-Target=${TARGET_PREFIX}.ListProjects`);
    expect(keys).toContain(`POST /#X-Amz-Target=${TARGET_PREFIX}.UpdateUserProfile`);
  });
});

describe("CodeStarClient", () => {
  test("listProjects posts to the regional endpoint with the X-Amz-Target header", async () => {
    const payload: ListProjectsResult = {
      projects: [{ projectId, projectArn: "arn:aws:codestar:us-east-1:123456789012:project/my-project" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new CodeStarClient({ fetch });
    const result = await client.listProjects({ maxResults: 10, nextToken: "tok-1" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://codestar.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("CodeStar_20170419.ListProjects");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ maxResults: 10, nextToken: "tok-1" });
  });

  test("createProject sends the required fields and honours the region", async () => {
    const payload = { id: projectId, arn: "arn:aws:codestar:eu-west-1:123456789012:project/my-project" };
    const { fetch, calls } = mockFetch(() => json(payload, 201));
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.createProject({ name: "My Project", id: projectId, tags: { team: "core" } });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://codestar.eu-west-1.amazonaws.com");
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("CodeStar_20170419.CreateProject");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "My Project",
      id: projectId,
      tags: { team: "core" },
    });
  });

  test("associateTeamMember validates the project id, ARN and role before sending", async () => {
    const { fetch, calls } = mockFetch(() => json({ clientRequestToken: "tok" }));
    const client = new CodeStarClient({ fetch });
    const result = await client.associateTeamMember({
      projectId,
      userArn,
      projectRole: "Contributor",
      remoteAccessAllowed: true,
    });
    expect(result).toEqual({ clientRequestToken: "tok" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("CodeStar_20170419.AssociateTeamMember");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      projectId,
      userArn,
      projectRole: "Contributor",
      remoteAccessAllowed: true,
    });

    await expect(
      client.associateTeamMember({ projectId: "Bad ID", userArn, projectRole: "Owner" })
    ).rejects.toThrow("projectId");
    await expect(
      client.associateTeamMember({ projectId, userArn: "short", projectRole: "Owner" })
    ).rejects.toThrow("userArn");
    await expect(
      client.associateTeamMember({ projectId, userArn, projectRole: "Admin" as "Owner" })
    ).rejects.toThrow("projectRole");
    expect(calls).toHaveLength(1);
  });

  test("tagProject and untagProject send the tag payloads", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ tags: { env: "prod" } }) : json({})
    );
    const client = new CodeStarClient({ fetch });
    const tagged = await client.tagProject({ id: projectId, tags: { env: "prod" } });
    expect(tagged).toEqual({ tags: { env: "prod" } });
    const untagged = await client.untagProject({ id: projectId, tags: ["env"] });
    expect(untagged).toEqual({});
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ id: projectId, tags: { env: "prod" } });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ id: projectId, tags: ["env"] });
    expect(calls[1]?.headers.get("X-Amz-Target")).toBe("CodeStar_20170419.UntagProject");
    await expect(client.tagProject({ id: projectId, tags: {} })).rejects.toThrow("tags");
  });

  test("merges constructor and per-call SigV4 headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ userArn }));
    const client = new CodeStarClient({
      fetch,
      headers: { "X-Amz-Date": "20240101T000000Z" },
    });
    await client.deleteUserProfile(
      { userArn },
      { headers: { "X-Amz-Security-Token": "session-token" } }
    );
    expect(calls[0]?.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    expect(calls[0]?.headers.get("X-Amz-Security-Token")).toBe("session-token");
  });

  test("buildUrl keeps requests same-origin and rejects unsafe input", () => {
    const client = new CodeStarClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/#X-Amz-Target=CodeStar_20170419.ListProjects");
    expect(url.origin).toBe("https://example.test");
    expect(url.href).toBe("https://example.test/api/#X-Amz-Target=CodeStar_20170419.ListProjects");
    const withPath = client.buildUrl("/projects/{id}", { id: projectId }, { status: "ACTIVE" });
    expect(withPath.pathname).toBe("/api/projects/my-project");
    expect(withPath.searchParams.get("status")).toBe("ACTIVE");

    const ftpClient = new CodeStarClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/")).toThrow("Unsupported protocol");
    const httpsClient = new CodeStarClient({ baseUrl: "https://example.test" });
    expect(() => httpsClient.buildUrl("/projects/{id}", { id: "../../etc/passwd" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => httpsClient.buildUrl("/projects/{id}", {})).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new CodeStarClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listProjects()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ projects: [] })
    );
    const client = new CodeStarClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listProjects()).resolves.toEqual({ projects: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new CodeStarClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listUserProfiles().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("maps documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 481));
    const client = new CodeStarClient({ fetch, maxRetries: 3 });
    const error = await client.describeProject({ id: projectId }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(481);
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new CodeStarClient({ fetch, maxRetries: 0 });
    await expect(client.listProjects()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new CodeStarClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listProjects({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(18);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("create_project handler executes the SDK call", async () => {
    const payload = { id: projectId, arn: "arn:aws:codestar:us-east-1:123456789012:project/my-project" };
    const { fetch, calls } = mockFetch(() => json(payload, 201));
    const tools = createMcpTools(new CodeStarClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_project");
    if (!tool) {
      throw new Error("create_project tool missing");
    }
    const result = await tool.handler({ name: "My Project", id: projectId });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("CodeStar_20170419.CreateProject");
  });

  test("list_team_members handler forwards pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ teamMembers: [] }));
    const tools = createMcpTools(new CodeStarClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_team_members");
    if (!tool) {
      throw new Error("list_team_members tool missing");
    }
    const result = await tool.handler({ projectId, maxResults: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ projectId, maxResults: 5 });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 485));
    const server = createMcpServer(new CodeStarClient({ fetch }));
    const invalid = await server.callTool("describe_project", { id: "A" });
    expect(invalid.isError).toBe(true);
    const unknownField = await server.callTool("describe_user_profile", { userArn, extra: true });
    expect(unknownField.isError).toBe(true);
    const failure = await server.callTool("describe_user_profile", { userArn });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("485:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new CodeStarClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
    expect(server.name).toBe("apisguru-apis-amazonaws.com-codestar-2017-04-19-openapi");
    expect(server.version).toBe("2017-04-19");
  });
});
