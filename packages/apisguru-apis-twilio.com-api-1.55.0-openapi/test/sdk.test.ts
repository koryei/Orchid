import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const ACCOUNT_SID = "AC" + "a".repeat(32);
const CALL_SID = "CA" + "b".repeat(32);

describe("SDK endpoint manifest", () => {
  test("lists every operation exactly once with a non-empty operationId", () => {
    expect(SDK_ENDPOINTS.length).toBe(195);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(keys.length);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.method).toMatch(/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/);
      expect(entry.path.startsWith("/")).toBe(true);
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("OrchidClient", () => {
  test("call() dispatches a GET list operation to the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ accounts: [], page: 0 }));
    const client = new OrchidClient({ fetch, username: ACCOUNT_SID, password: "secret" });
    const result = await client.call<{ page: number }>("ListAccount");
    expect(result.page).toBe(0);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe(new URL(DEFAULT_BASE_URL).origin);
    expect(calls[0]?.url.pathname).toBe("/2010-04-01/Accounts.json");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa(`${ACCOUNT_SID}:secret`)}`);
  });

  test("path params are substituted and query params encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: CALL_SID }));
    const client = createClient({ fetch });
    await client.call("FetchCall", {
      pathParams: { AccountSid: ACCOUNT_SID, Sid: CALL_SID },
      query: { PageSize: 50, Page: 2 },
    });
    const url = calls[0]?.url;
    expect(url?.pathname).toBe(`/2010-04-01/Accounts/${ACCOUNT_SID}/Calls/${CALL_SID}.json`);
    expect(url?.searchParams.get("PageSize")).toBe("50");
    expect(url?.searchParams.get("Page")).toBe("2");
  });

  test("POST operations send a form-encoded body", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: ACCOUNT_SID }, 201));
    const client = new OrchidClient({ fetch });
    await client.call("CreateAccount", { body: { FriendlyName: "Sub account" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.body).toBe("FriendlyName=Sub+account");
  });

  test("array body values are repeated as multiple form fields", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 201));
    const client = new OrchidClient({ fetch });
    await client.call("CreateMessage", {
      pathParams: { AccountSid: ACCOUNT_SID },
      body: { To: "+15551234", MediaUrl: ["https://a.test/1.png", "https://a.test/2.png"] },
    });
    const params = new URLSearchParams(calls[0]?.body ?? "");
    expect(params.getAll("MediaUrl")).toEqual(["https://a.test/1.png", "https://a.test/2.png"]);
    expect(params.get("To")).toBe("+15551234");
  });

  test("missing path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("FetchCall", { pathParams: { AccountSid: ACCOUNT_SID } })).rejects.toThrow(
      "Missing path parameter: Sid"
    );
    expect(calls).toHaveLength(0);
  });

  test("unknown operationIds are rejected", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("DoesNotExist")).rejects.toThrow("Unknown operation: DoesNotExist");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("ListAccount")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("ListAccount").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.call("ListAccount")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("ListAccount")).rejects.toThrow("Malformed JSON response");
  });

  test("empty 204 responses resolve to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.call("DeleteCall", { pathParams: { AccountSid: ACCOUNT_SID, Sid: CALL_SID } })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("ListAccount", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http protocols and keeps every URL on the API origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/healthcheck")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://api.twilio.com" });
    const url = client.buildUrl("//evil.test/steal");
    expect(url.origin).toBe("https://api.twilio.com");
    expect(url.pathname).toBe("//evil.test/steal");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.call("ListAccount", { headers: { "X-Test": "a\r\nX-Injected: 1" } })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("endpointsRequiring narrows by path placeholder names", () => {
    const client = new OrchidClient();
    const single = client.endpointsRequiring(["AccountSid", "Sid"]);
    expect(single.length).toBeGreaterThan(0);
    expect(single.length).toBeLessThan(SDK_ENDPOINTS.length);
    for (const endpoint of single) {
      for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
        expect(["AccountSid", "Sid"]).toContain(match[1] ?? "");
      }
    }
    const root = client.endpointsRequiring([]);
    expect(root.map((entry) => entry.path)).toContain("/healthcheck");
  });
});

describe("MCP server", () => {
  test("exposes exactly one tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("every tool has a strict Zod schema and an executable handler", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description).toContain(tool.operationId);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path-parameterised tools reject input missing the path params", () => {
    const tool = MCP_TOOLS.find(
      (entry) => entry.operationId === "FetchCall" && entry.path.includes("{AccountSid}")
    );
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ pathParams: { AccountSid: ACCOUNT_SID, Sid: CALL_SID } })
        .success
    ).toBe(true);
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ sid: ACCOUNT_SID, friendly_name: "Main" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "FetchAccount");
    if (!tool) {
      throw new Error("FetchAccount tool missing");
    }
    const result = await tool.handler({ pathParams: { Sid: ACCOUNT_SID } });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      sid: ACCOUNT_SID,
      friendly_name: "Main",
    });
    expect(calls[0]?.url.pathname).toBe(`/2010-04-01/Accounts/${ACCOUNT_SID}.json`);
  });

  test("callTool surfaces validation and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const listAccounts = "list_account__get__2010_04_01_Accounts_json";
    const invalid = await server.callTool(listAccounts, {
      pathParams: { Unexpected: 1 },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool(listAccounts, {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
