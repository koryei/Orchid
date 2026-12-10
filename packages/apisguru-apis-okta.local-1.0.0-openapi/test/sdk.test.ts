import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("GET /api/v1/users");
    expect(keys).toContain("POST /api/v1/users");
    expect(keys).toContain("GET /api/v1/users/me");
    expect(keys).toContain("PUT /api/v1/users/{userId}");
    expect(keys).toContain("DELETE /api/v1/users/{userId}/sessions");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getCurrentUser hits /api/v1/users/me with the SSWS auth header", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "me", status: "ACTIVE" }));
    const client = new OrchidClient({ fetch, apiToken: "secret-token" });
    const me = await client.getCurrentUser();
    expect(me.id).toBe("me");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("http://okta.local/api/v1/users/me");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("SSWS secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("findUser forwards the q query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "u1" }]));
    const client = createClient({ fetch });
    const users = await client.findUser({ q: 'profile.login eq "a@b.c"' });
    expect(users).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/users");
    expect(url.searchParams.get("q")).toBe('profile.login eq "a@b.c"');
  });

  test("createUserInGroup sends the JSON body and activate flag", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "new-user" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test" });
    const created = await client.createUserInGroup(
      {
        groupIds: ["g1"],
        profile: {
          email: "isaac@example.test",
          firstName: "Isaac",
          lastName: "Brock",
          login: "isaac@example.test",
        },
      },
      { activate: false }
    );
    expect(created.id).toBe("new-user");
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").searchParams.get("activate")).toBe("false");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      groupIds: ["g1"],
      profile: {
        email: "isaac@example.test",
        firstName: "Isaac",
        lastName: "Brock",
        login: "isaac@example.test",
      },
    });
  });

  test("path parameters are encoded and traversal attempts rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "u" }));
    const client = new OrchidClient({ fetch });
    await client.getUser("00u1abcd EFGH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/users/00u1abcd%20EFGH");
    expect(() => client.getUser("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => client.getUser("a/b")).toThrow("Unsafe path parameter");
    expect(() => client.getUser("")).toThrow("Missing path parameter");
  });

  test("credential helpers use the documented methods and bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.changePassword("u1", {
      oldPassword: { value: "old" },
      newPassword: { value: "new" },
    });
    await client.changeRecoveryQuestion("u1", {
      password: { value: "pw" },
      recovery_question: { question: "q", answer: "a" },
    });
    await client.setRecoveryCredential("u1", {
      credentials: { recovery_question: { question: "q", answer: "a" } },
    });
    await client.forgotPasswordOneTimeCode("u1", { sendEmail: false });

    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /api/v1/users/u1/credentials/change_password",
      "POST /api/v1/users/u1/credentials/change_recovery_question",
      "PUT /api/v1/users/u1",
      "POST /api/v1/users/u1/credentials/forgot_password",
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      oldPassword: { value: "old" },
      newPassword: { value: "new" },
    });
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({
      credentials: { recovery_question: { question: "q", answer: "a" } },
    });
    expect(new URL(calls[3]?.url ?? "").searchParams.get("sendEmail")).toBe("false");
  });

  test("lifecycle helpers use the documented methods and query flags", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.activateUser("u1", { sendEmail: true });
    await client.deactivateUser("u1");
    await client.setTempPassword("u1", { tempPassword: true });
    await client.resetFactors("u1");
    await client.resetPassword("u1", { sendEmail: false });
    await client.suspendUser("u1");
    await client.unlockUser("u1");
    await client.unsuspendUser("u1");
    await client.clearUserSessions("u1");
    await client.getAssignedAppLinks("u1");
    await client.getGroupsForUser("u1");

    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /api/v1/users/u1/lifecycle/activate",
      "POST /api/v1/users/u1/lifecycle/deactivate",
      "POST /api/v1/users/u1/lifecycle/expire_password",
      "POST /api/v1/users/u1/lifecycle/reset_factors",
      "POST /api/v1/users/u1/lifecycle/reset_password",
      "POST /api/v1/users/u1/lifecycle/suspend",
      "POST /api/v1/users/u1/lifecycle/unlock",
      "POST /api/v1/users/u1/lifecycle/unsuspend",
      "DELETE /api/v1/users/u1/sessions",
      "GET /api/v1/users/u1/appLinks",
      "GET /api/v1/users/u1/groups",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("sendEmail")).toBe("true");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("tempPassword")).toBe("true");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: "u1" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.findUser()).resolves.toEqual([{ id: "u1" }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCurrentUser().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getUser("u1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getCurrentUser()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection and unsafe protocols", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nInjected: 1" } });
    await expect(client.getCurrentUser()).rejects.toThrow("Invalid CRLF sequence");
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/api/v1/users")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCurrentUser({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_user handler executes the SDK call for a valid input", async () => {
    const { fetch } = mockFetch(() => json({ id: "u1", status: "ACTIVE" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_user");
    if (!tool) {
      throw new Error("get_user tool missing");
    }
    const result = await tool.handler({ userId: "u1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: "u1", status: "ACTIVE" }));
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_user", { userId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_user", { userId: "u1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
    expect(server.name).toBe("apisguru-apis-okta.local-1.0.0-openapi");
  });
});
