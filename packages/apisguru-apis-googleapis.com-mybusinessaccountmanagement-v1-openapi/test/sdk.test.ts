import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodeResourceName,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

describe("SDK endpoint manifest", () => {
  test("covers all 11 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1/accounts",
      "POST /v1/accounts",
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "POST /v1/{name}:accept",
      "POST /v1/{name}:decline",
      "POST /v1/{name}:transfer",
      "GET /v1/{parent}/admins",
      "POST /v1/{parent}/admins",
      "GET /v1/{parent}/invitations",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAccounts forwards query parameters and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ accounts: [{ name: "accounts/1" }], nextPageToken: "t2" }));
    const client = new OrchidClient({ fetch, accessToken: "secret-token", apiKey: "api-key" });
    const result = await client.listAccounts({ filter: "type=USER_GROUP", pageSize: 5, pageToken: "t1" });
    expect(result.nextPageToken).toBe("t2");
    expect(result.accounts?.[0]?.name).toBe("accounts/1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://mybusinessaccountmanagement.googleapis.com");
    expect(url.pathname).toBe("/v1/accounts");
    expect(url.searchParams.get("filter")).toBe("type=USER_GROUP");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t1");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createAccount posts a JSON body to /v1/accounts", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "accounts/42", accountName: "Acme" }));
    const client = createClient({ fetch });
    const created = await client.createAccount({ accountName: "Acme", type: "USER_GROUP" });
    expect(created.name).toBe("accounts/42");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/accounts");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ accountName: "Acme", type: "USER_GROUP" });
  });

  test("getAccount encodes nested resource names into the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "accounts/7", accountName: "Mine" }));
    const client = new OrchidClient({ fetch });
    const account = await client.getAccount("accounts/7");
    expect(account.accountName).toBe("Mine");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/accounts/7");
  });

  test("deleteAdmin issues DELETE on the admin resource", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deleteAdmin("locations/9/admins/3");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/locations/9/admins/3");
  });

  test("patchAdmin sends updateMask and validateOnly query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "locations/9/admins/3", role: "OWNER" }));
    const client = new OrchidClient({ fetch });
    const updated = await client.patchAdmin(
      "locations/9/admins/3",
      { role: "OWNER" },
      { updateMask: "role", validateOnly: true }
    );
    expect(updated.role).toBe("OWNER");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("role");
    expect(url.searchParams.get("validateOnly")).toBe("true");
  });

  test("invitation accept, decline and transfer hit their custom verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.acceptInvitation("accounts/1/invitations/2");
    await client.declineInvitation("accounts/1/invitations/2");
    await client.transferLocation("locations/5", { destinationAccount: "accounts/8" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/accounts/1/invitations/2:accept",
      "/v1/accounts/1/invitations/2:decline",
      "/v1/locations/5:transfer",
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ destinationAccount: "accounts/8" });
  });

  test("location admins and invitations list endpoints are wired", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/admins") ? json({ admins: [{ role: "MANAGER" }] }) : json({ invitations: [] })
    );
    const client = new OrchidClient({ fetch });
    const admins = await client.listLocationAdmins("locations/3");
    const invitations = await client.listInvitations("accounts/1", { filter: "LOCATIONS_ONLY" });
    expect(admins.admins?.[0]?.role).toBe("MANAGER");
    expect(invitations.invitations).toEqual([]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/locations/3/admins");
    const secondUrl = new URL(calls[1]?.url ?? "");
    expect(secondUrl.pathname).toBe("/v1/accounts/1/invitations");
    expect(secondUrl.searchParams.get("filter")).toBe("LOCATIONS_ONLY");
  });

  test("createLocationAdmin posts the admin payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "locations/3/admins/1", pendingInvitation: true }));
    const client = new OrchidClient({ fetch });
    const admin = await client.createLocationAdmin("locations/3", { admin: "person@example.com" });
    expect(admin.pendingInvitation).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/locations/3/admins");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate limited" }, 429, { "Retry-After": "0" }) : json({ accounts: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAccounts()).resolves.toEqual({ accounts: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "backend down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getAccount("accounts/1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "backend down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAccounts()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAccounts()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts when the caller signal fires", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAccounts({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/accounts")).toThrow("Unsupported protocol");
    expect(() => encodeResourceName("accounts/../secrets")).toThrow("Path traversal");
    expect(() => encodeResourceName("")).toThrow("must not be empty");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nInjected: 1" } });
    await expect(client.listAccounts()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(11);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("accounts_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ accounts: [{ name: "accounts/1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "accounts_list");
    if (!tool) {
      throw new Error("accounts_list tool missing");
    }
    const result = await tool.handler({ pageSize: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"accounts":[{"name":"accounts/1"}]}');
  });

  test("accounts_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("accounts_get", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("accounts_get", { name: "accounts/1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

    test("locations_transfer and patch handlers reach the API", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const transfer = await server.callTool("locations_transfer", {
      name: "locations/5",
      body: { destinationAccount: "accounts/8" },
    });
    const patch = await server.callTool("locations_admins_patch", {
      name: "locations/5/admins/2",
      body: { role: "OWNER" },
      updateMask: "role",
    });
    expect(transfer.isError).toBeUndefined();
    expect(patch.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "PATCH"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/locations/5:transfer");
  });

  test("path traversal input is rejected by the tool schema", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("accounts_get", { name: "accounts/../../admin" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
