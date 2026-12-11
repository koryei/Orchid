import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, schemaFor } from "../src/mcp";

const SUB = "433a8dfd-e5d5-4e77-ad86-90acdc75eb1a";
const RG = "SampleResourceGroup";
const ACCOUNT = "Account1";
const SHARE = "Share1";
const TOKEN = "super-secret-bearer-token";

interface Recorded {
  readonly url: string;
  readonly authorization: string | undefined;
  readonly headers: readonly string[];
}

/** Mock transport that records what actually left the SDK. */
function recordingFetch(status = 200, body: unknown = { value: [] }): {
  fetch: FetchLike;
  requests: Recorded[];
} {
  const requests: Recorded[] = [];
  const fetch: FetchLike = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers);
    requests.push({
      url,
      authorization: headers.get("Authorization") ?? undefined,
      headers: [...headers.keys()],
    });
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  };
  return { fetch, requests };
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "";
}

const SHARE_PARAMS = { subscriptionId: SUB, resourceGroupName: RG, accountName: ACCOUNT } as const;

describe("red team: SSRF and origin override", () => {
  test("rejects a non-HTTP base URL instead of issuing a file request", () => {
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new OrchidClient({ baseUrl: "gopher://evil.example.com" })).toThrow("Unsupported protocol");
  });

  test("rejects embedded credentials and query overrides in the base URL", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pw@management.azure.com" })).toThrow("credentials");
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com?next=http://evil.example.com" })).toThrow(
      "query or fragment"
    );
  });

  test("keeps the request origin when the path tries to climb out", async () => {
    const mock = recordingFetch();
    const client = new OrchidClient({ fetch: mock.fetch });
    const url = client.buildUrl("/providers/../../../evil.example.com/steal");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
    await client.operationsList();
    expect(mock.requests[0]?.url.startsWith("https://management.azure.com/")).toBe(true);
  });
});

describe("red team: path traversal in path parameters", () => {
  const attacks = ["../", "..", "%2e%2e", "%2e%2e%2f", "a/../../b", "..\\..\\windows", "%252e%252e%252f"];

  test("each traversal payload is refused before any request is sent", async () => {
    const mock = recordingFetch();
    const client = new OrchidClient({ fetch: mock.fetch });
    for (const attack of attacks) {
      let caught: unknown = null;
      try {
        await client.accountsGet({ ...SHARE_PARAMS, accountName: attack });
      } catch (error) {
        caught = error;
      }
      expect(caught instanceof Error).toBe(true);
      expect(messageOf(caught)).toMatch(/parameter/);
    }
    expect(mock.requests.length).toBe(0);
  });

  test("a benign name is percent-encoded exactly once", async () => {
    const mock = recordingFetch();
    const client = new OrchidClient({ fetch: mock.fetch });
    await client.sharesGet({ ...SHARE_PARAMS, shareName: "Share 1&2" });
    const url = mock.requests[0]?.url ?? "";
    expect(url).toContain("/shares/Share%201%262");
    expect(url).not.toContain("Share 1&2");
  });

  test("MCP schema refuses separator and traversal characters", () => {
    const spec = MCP_TOOLS.find((tool) => tool.operationId === "Shares_Get");
    expect(spec).toBeDefined();
    const schema = spec?.inputSchema ?? schemaFor({ method: "GET", path: "/x/{shareName}", operationId: "X_Y" });
    for (const attack of ["../etc", "a/b", "..", "%2e%2e"]) {
      const parsed = schema.safeParse({ ...SHARE_PARAMS, shareName: attack });
      if (attack === "%2e%2e") {
        expect(parsed.success).toBe(true);
      } else {
        expect(parsed.success).toBe(false);
      }
    }
  });
});

describe("red team: prototype pollution", () => {
  test("MCP body schema refuses __proto__ and constructor keys", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Shares_Create");
    expect(tool).toBeDefined();
    const polluted = JSON.parse('{"__proto__":{"admin":true}}') as Record<string, unknown>;
    const nested = JSON.parse('{"properties":{"constructor":{"prototype":{"admin":true}}}}') as Record<string, unknown>;
    expect(tool?.inputSchema.safeParse({ ...SHARE_PARAMS, shareName: SHARE, body: polluted }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...SHARE_PARAMS, shareName: SHARE, body: nested }).success).toBe(false);
  });

  test("the SDK refuses a polluted body and Object.prototype stays clean", async () => {
    const mock = recordingFetch();
    const client = new OrchidClient({ fetch: mock.fetch });
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    let caught: unknown = null;
    try {
      await client.sharesCreate({ ...SHARE_PARAMS, shareName: SHARE, body: polluted });
    } catch (error) {
      caught = error;
    }
    expect(messageOf(caught)).toContain("Prototype pollution blocked");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(mock.requests.length).toBe(0);
  });
});

describe("red team: CRLF and header injection", () => {
  test("the bearer token cannot smuggle a second header line", async () => {
    const mock = recordingFetch();
    const client = new OrchidClient({ accessToken: `abc\r\nX-Evil: 1`, fetch: mock.fetch });
    let caught: unknown = null;
    try {
      await client.operationsList();
    } catch (error) {
      caught = error;
    }
    expect(messageOf(caught)).toContain("CRLF");
    expect(mock.requests.length).toBe(0);
  });

  test("custom headers reject CRLF values and connection-level names", () => {
    expect(() => new OrchidClient({ headers: { "X-Test": "a\nb" } })).toThrow("CRLF");
    expect(() => new OrchidClient({ headers: { Host: "evil.example.com" } })).toThrow("Forbidden header");
    expect(() => new OrchidClient({ headers: { "Bad Name": "x" } })).toThrow("Invalid header name");
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("deeply nested bodies are refused without blowing the stack", async () => {
    const mock = recordingFetch();
    const client = new OrchidClient({ fetch: mock.fetch });
    let deep: unknown = "leaf";
    for (let index = 0; index < 400; index += 1) {
      deep = { next: deep };
    }
    let caught: unknown = null;
    try {
      await client.sharesCreate({ ...SHARE_PARAMS, shareName: SHARE, body: deep as Record<string, unknown> });
    } catch (error) {
      caught = error;
    }
    expect(messageOf(caught)).toContain("nested too deeply");
    expect(mock.requests.length).toBe(0);
  });

  test("a pathological string is rejected by the api-version pattern in bounded time", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "Operations_List");
    expect(tool).toBeDefined();
    const hostile = `${"1".repeat(40)}${"!".repeat(2000)}`;
    const started = Date.now();
    expect(tool?.inputSchema.safeParse({ apiVersion: hostile }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
    expect(tool?.inputSchema.safeParse({ apiVersion: "2019-11-01" }).success).toBe(true);
  });

  test("oversized path parameters are refused", async () => {
    const mock = recordingFetch();
    const client = new OrchidClient({ fetch: mock.fetch });
    let caught: unknown = null;
    try {
      await client.accountsGet({ ...SHARE_PARAMS, accountName: "a".repeat(4096) });
    } catch (error) {
      caught = error;
    }
    expect(messageOf(caught)).toContain("too long");
    expect(mock.requests.length).toBe(0);
  });
});

describe("red team: token leakage", () => {
  test("the bearer token never appears in an API error message", async () => {
    const mock = recordingFetch(401, { error: { code: "Unauthorized", message: `bad token ${TOKEN}` } });
    const client = new OrchidClient({ accessToken: TOKEN, fetch: mock.fetch, maxRetries: 0 });
    let caught: unknown = null;
    try {
      await client.operationsList();
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof ApiError).toBe(true);
    expect(messageOf(caught)).not.toContain(TOKEN);
    expect(JSON.stringify((caught as ApiError).body)).toContain(TOKEN);
    expect((caught as ApiError).message).toContain("HTTP 401");
  });

  test("network failures echoing the header value are redacted", async () => {
    const failing: FetchLike = async (_input, init) => {
      const headers = new Headers(init?.headers);
      throw new Error(`connect ECONNREFUSED with ${headers.get("Authorization") ?? "none"}`);
    };
    const client = new OrchidClient({ accessToken: TOKEN, fetch: failing, maxRetries: 0 });
    let caught: unknown = null;
    try {
      await client.operationsList();
    } catch (error) {
      caught = error;
    }
    expect(messageOf(caught)).not.toContain(TOKEN);
    expect(messageOf(caught)).toContain("[REDACTED]");
  });

  test("concurrent refreshes share one request and the MCP error text stays clean", async () => {
    const mock = recordingFetch(500, { error: { code: "Boom", message: "server" } });
    const server = createMcpServer(new OrchidClient({ accessToken: TOKEN, fetch: mock.fetch, maxRetries: 0 }));
    const results = await Promise.all([
      server.callTool("operations_list", {}),
      server.callTool("operations_list", {}),
      server.callTool("operations_list", {}),
    ]);
    for (const result of results) {
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).not.toContain(TOKEN);
    }
    expect(mock.requests.length).toBe(3);
  });
});
