import { describe, expect, test } from "bun:test";
import {
  ApiError,
  KendraClient,
  type FetchLike,
  type JsonObject,
} from "../src/client";
import {
  MAX_BODY_DEPTH,
  MAX_BODY_NODES,
  redactSecrets,
  sanitizeJson,
} from "../src/guard";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)).toString(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response("{}", {
      status: 200,
      headers: { "Content-Type": "application/x-amz-json-1.1" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const TOKEN = "AQoDYXdzEIBk-fake-session-token";

function tool(name: string, fetch: FetchLike) {
  const found = createMcpTools(new KendraClient({ fetch })).find((entry) => entry.name === name);
  if (!found) {
    throw new Error(`missing tool: ${name}`);
  }
  return found;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses a base URL that carries credentials or a foreign scheme", () => {
    const withCredentials = new KendraClient({ baseUrl: "https://user:pass@evil.test" });
    expect(() => withCredentials.buildUrl("/")).toThrow("credentials");
    const fileUrl = new KendraClient({ baseUrl: "file:///etc/passwd" });
    expect(() => fileUrl.buildUrl("/")).toThrow("Unsupported protocol");
    const garbage = new KendraClient({ baseUrl: "not a url" });
    expect(() => garbage.buildUrl("/")).toThrow("Invalid base URL");
  });

  test("keeps the pinned origin when a path or query tries to override the host", async () => {
    const client = new KendraClient({ baseUrl: "https://kendra.us-east-1.amazonaws.com" });
    const viaPath = client.buildUrl("//evil.test/steal");
    expect(viaPath.origin).toBe("https://kendra.us-east-1.amazonaws.com");
    const viaQuery = client.buildUrl("/", {}, { NextToken: "//evil.test/steal" });
    expect(viaQuery.origin).toBe("https://kendra.us-east-1.amazonaws.com");
    expect(viaQuery.searchParams.get("NextToken")).toBe("//evil.test/steal");
    const { fetch, calls } = mockFetch();
    await new KendraClient({ fetch }).listIndices({ NextToken: "http://169.254.169.254/latest" });
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://kendra.us-east-1.amazonaws.com");
  });

  test("refuses a path parameter that embeds a full URL or a scheme separator", () => {
    const client = new KendraClient({ baseUrl: "https://kendra.us-east-1.amazonaws.com" });
    expect(() => client.buildUrl("/indexes/{id}", { id: "https://evil.test/x" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/indexes/{id}", { id: "host:8080//evil.test" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/indexes/{id}", { id: "evil.test@trusted.test%00" })).toThrow(
      "Unsafe path parameter"
    );
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot segments, encoded slashes and encoded dots", () => {
    const client = new KendraClient({ baseUrl: "https://kendra.us-east-1.amazonaws.com" });
    const attacks = [
      "../../etc/passwd",
      "..%2f..%2fetc",
      "%2e%2e%2fsecret",
      "a/b",
      "a%2Fb",
      "a%5Cb",
      "..\\windows",
      "null%00byte",
    ];
    for (const attack of attacks) {
      expect(() => client.buildUrl("/indexes/{id}", { id: attack })).toThrow(
        "Unsafe path parameter"
      );
    }
    expect(() => client.buildUrl("/indexes/{id}", { id: "" })).toThrow(
      "Path parameter must not be empty"
    );
    expect(() => client.buildUrl("/indexes/{id}", { id: "line\r\nbreak" })).toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("a benign identifier is still encoded and resolved", () => {
    const client = new KendraClient({ baseUrl: "https://kendra.us-east-1.amazonaws.com" });
    const url = client.buildUrl("/indexes/{id}", { id: "abc 123" });
    expect(url.origin).toBe("https://kendra.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/indexes/abc%20123");
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype in the request body", async () => {
    const { fetch, calls } = mockFetch();
    const client = new KendraClient({ fetch });
    const proto = JSON.parse('{"__proto__":{"polluted":true}}') as JsonObject;
    await expect(client.invoke("Query", proto)).rejects.toThrow(
      "Prototype pollution attempt blocked"
    );
    const ctor = JSON.parse(
      '{"AttributeFilter":{"constructor":{"prototype":{"polluted":true}}}}'
    ) as JsonObject;
    await expect(client.invoke("Query", ctor)).rejects.toThrow(
      "Prototype pollution attempt blocked"
    );
    const nested = JSON.parse('{"Tags":[{"prototype":{"polluted":true}}]}') as JsonObject;
    await expect(client.invoke("TagResource", nested)).rejects.toThrow(
      "Prototype pollution attempt blocked"
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("keeps a malicious body from mutating Object.prototype", () => {
    const payload = JSON.parse('{"__proto__":{"polluted":"yes"}}') as unknown;
    expect(() => sanitizeJson(payload)).toThrow("Prototype pollution attempt blocked");
    expect(Object.getOwnPropertyDescriptor(Object.prototype, "polluted")).toBeUndefined();
    const safe = sanitizeJson(JSON.parse('{"Name":"docs"}')) as Record<string, unknown>;
    expect(Object.getPrototypeOf(safe)).toBe(Object.prototype);
    expect(safe["Name"]).toBe("docs");
  });

  test("MCP strict schemas refuse the pollution keys at the top level", () => {
    const mcpTool = MCP_TOOLS.find((entry) => entry.operationId === "DescribeIndex");
    if (!mcpTool) {
      throw new Error("DescribeIndex tool missing");
    }
    const polluted = JSON.parse('{"Id":"idx","__proto__":{"x":1}}') as unknown;
    expect(mcpTool.inputSchema.safeParse(polluted).success).toBe(false);
    const ctor = JSON.parse('{"Id":"idx","constructor":{"prototype":{"x":1}}}') as unknown;
    expect(mcpTool.inputSchema.safeParse(ctor).success).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in constructor, per-call and auth headers", async () => {
    const { fetch, calls } = mockFetch();
    const viaConstructor = new KendraClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Test": "a\r\nHost: evil.test" },
    });
    await expect(viaConstructor.listIndices()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    const viaCall = new KendraClient({ fetch, maxRetries: 0 });
    await expect(
      viaCall.listIndices({}, { headers: { "X-Amz-Security-Token": `${TOKEN}\r\nX-Injected: 1` } })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    const viaAuth = new KendraClient({
      fetch,
      maxRetries: 0,
      getAuthHeader: () => `AWS4-HMAC-SHA256 Credential=${TOKEN}\nX-Injected: 1`,
    });
    await expect(viaAuth.listIndices()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("refuses an invalid header name and a NUL byte in a value", async () => {
    const { fetch } = mockFetch();
    const badName = new KendraClient({ fetch, maxRetries: 0, headers: { "X Bad\r\nName": "v" } });
    await expect(badName.listIndices()).rejects.toThrow("Invalid header name");
    const nulByte = new KendraClient({ fetch, maxRetries: 0, headers: { "X-Test": "a\u0000b" } });
    await expect(nulByte.listIndices()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("redteam: ReDoS, oversized and deep payloads", () => {
  test("refuses an oversized body and a deeply nested body", async () => {
    const { fetch, calls } = mockFetch();
    const client = new KendraClient({ fetch });
    const huge = {
      Tags: Array.from({ length: MAX_BODY_NODES + 10 }, (_value, index) => ({
        Key: `k${index}`,
        Value: "v",
      })),
    };
    await expect(client.invoke("TagResource", huge)).rejects.toThrow("Request body is too large");
    let deep: Record<string, unknown> = { Value: "bottom" };
    for (let level = 0; level < MAX_BODY_DEPTH + 5; level += 1) {
      deep = { Nested: deep };
    }
    await expect(client.invoke("Query", deep)).rejects.toThrow(
      "Request body is nested too deeply"
    );
    expect(calls).toHaveLength(0);
  });

  test("refuses a cyclic body instead of looping forever", async () => {
    const { fetch } = mockFetch();
    const cyclic: Record<string, unknown> = { Name: "loop" };
    cyclic["Self"] = cyclic;
    await expect(new KendraClient({ fetch }).invoke("Query", cyclic)).rejects.toThrow("cycles");
  });

  test("MCP schemas reject an oversized field quickly", () => {
    const mcpTool = tool("describe_index", mockFetch().fetch);
    const started = Date.now();
    const result = mcpTool.inputSchema.safeParse({ Id: "a".repeat(200_000) });
    const elapsed = Date.now() - started;
    expect(result.success).toBe(false);
    expect(elapsed).toBeLessThan(1_000);
  });

  test("MCP handlers neutralise a deeply nested payload without crashing", async () => {
    const { fetch, calls } = mockFetch();
    const mcpTool = tool("query", fetch);
    let deep: Record<string, unknown> = { Text: "x" };
    for (let level = 0; level < MAX_BODY_DEPTH * 4; level += 1) {
      deep = { AttributeFilter: deep };
    }
    const result = await mcpTool.handler({ IndexId: "idx", AttributeFilter: deep });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("a network error carrying a token is redacted", async () => {
    const failing: FetchLike = () => {
      throw new Error(`connect failed for Authorization: Bearer ${TOKEN} and AKIAIOSFODNN7EXAMPLE`);
    };
    const client = new KendraClient({ fetch: failing, maxRetries: 0 });
    const error = await client.listIndices().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(TOKEN);
    expect(message).not.toContain("AKIAIOSFODNN7EXAMPLE");
    expect(message).toContain("[REDACTED]");
  });

  test("a failing auth hook does not leak its token through the rejection", async () => {
    const { fetch } = mockFetch();
    const client = new KendraClient({
      fetch,
      maxRetries: 0,
      getAuthHeader: () => {
        throw new Error(`refresh failed: session_token=${TOKEN}`);
      },
    });
    const error = await client.listIndices().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(TOKEN);
  });

  test("ApiError messages and redactSecrets never echo a credential", () => {
    const error = new ApiError(
      "Query failed Credential=AKIAIOSFODNN7EXAMPLE/20240101 SignedHeaders=host;x-amz-date Signature=deadbeef",
      403,
      {}
    );
    expect(error.message).not.toContain("AKIAIOSFODNN7EXAMPLE");
    expect(error.message).not.toContain("deadbeef");
    expect(redactSecrets(`Bearer ${TOKEN}`)).toBe("[REDACTED]");
  });

  test("MCP tool errors do not echo the auth token", async () => {
    const failing: FetchLike = () => {
      throw new Error(`upstream refused token ${TOKEN}`);
    };
    const mcpTool = tool("list_indices", failing);
    const result = await mcpTool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(TOKEN);
  });

  test("concurrent calls share one OAuth refresh instead of racing", async () => {
    const { fetch, calls } = mockFetch();
    let refreshes = 0;
    const client = new KendraClient({
      fetch,
      getAuthHeader: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `AWS4-HMAC-SHA256 Credential=shared-${refreshes}`;
      },
    });
    await Promise.all([client.listIndices(), client.listIndices(), client.listIndices()]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    expect(
      calls.every(
        (call) => call.headers.get("Authorization") === "AWS4-HMAC-SHA256 Credential=shared-1"
      )
    ).toBe(true);
    await client.listIndices();
    expect(refreshes).toBe(2);
  });
});

describe("redteam: response and query injection", () => {
  test("an upstream error code carrying CRLF is dropped from the ApiError", async () => {
    const poisoned = new Response(
      JSON.stringify({ __type: "AccessDeniedException\r\nX-Injected: 1", message: "denied" }),
      { status: 403, headers: { "Content-Type": "application/x-amz-json-1.1" } }
    );
    const client = new KendraClient({ fetch: async () => poisoned, maxRetries: 0 });
    const error = await client.listIndices().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.code).toBe("");
      expect(error.message).not.toContain("X-Injected");
    }
  });

  test("a query value with CRLF stays percent-encoded inside the query string", () => {
    const client = new KendraClient({ baseUrl: "https://kendra.us-east-1.amazonaws.com" });
    const url = client.buildUrl("/", {}, { NextToken: "a\r\nSet-Cookie: evil=1" });
    expect(url.origin).toBe("https://kendra.us-east-1.amazonaws.com");
    expect(url.search).not.toContain("\r");
    expect(url.searchParams.get("NextToken")).toBe("a\r\nSet-Cookie: evil=1");
  });

  test("an inherited __proto__ member is not copied into the outgoing body", async () => {
    const { fetch, calls } = mockFetch();
    const client = new KendraClient({ fetch });
    await client.invoke("Query", { IndexId: "idx", QueryText: "hello" });
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.keys(sent).sort()).toEqual(["IndexId", "QueryText"]);
    expect(Object.getPrototypeOf(sent)).toBe(Object.prototype);
  });
});
