import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkSecurityClient,
  redactSecrets,
  type AuthProvider,
  type FetchLike,
  type SetIamPolicyRequest,
  type TestIamPermissionsRequest,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (call: Recorded, index: number) => Response | Promise<Response>): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const recorded: Recorded = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(recorded);
    return handler(recorded, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const GOOD_NAME = "projects/p/locations/global/urlLists/a";

describe("redteam: SSRF and origin override", () => {
  test("rejects absolute URLs and protocol-relative hosts smuggled through path parameters", () => {
    const client = new NetworkSecurityClient({ fetch: mockFetch(() => json({})).fetch });
    const payloads = [
      "https://evil.test/steal",
      "//evil.test/steal",
      "/\\evil.test/steal",
      "projects/p?next=https://evil.test",
      "projects/p#@evil.test",
      "projects/p\r\nHost: evil.test",
    ];
    for (const payload of payloads) {
      expect(() => client.buildUrl("/v1beta1/{name}", { name: payload })).toThrow();
    }
  });

  test("keeps every request pinned to the configured origin and rejects credentialed base URLs", () => {
    const client = new NetworkSecurityClient({ fetch: mockFetch(() => json({})).fetch });
    const url = client.buildUrl("/v1beta1/{name}", { name: "projects/p@evil.test/locations" });
    expect(url.origin).toBe("https://networksecurity.googleapis.com");
    expect(url.host).toBe("networksecurity.googleapis.com");

    const credentialed = new NetworkSecurityClient({ baseUrl: "https://user:pass@evil.test" });
    expect(() => credentialed.buildUrl("/v1beta1/{name}", { name: GOOD_NAME })).toThrow(
      "Credentials in URLs are not allowed"
    );

    const downgraded = new NetworkSecurityClient({ baseUrl: "ftp://evil.test" });
    expect(() => downgraded.buildUrl("/v1beta1/{name}", { name: GOOD_NAME })).toThrow("Unsupported protocol");
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments, double decoding, encoded slashes and backslashes", () => {
    const client = new NetworkSecurityClient({ fetch: mockFetch(() => json({})).fetch });
    const payloads = [
      "projects/../secret",
      "projects/..",
      "projects/%2e%2e/secret",
      "projects/%2e%2e%2fsecret",
      "projects/%252e%252e%252fsecret",
      "projects/p%2f..%2fsecret",
      "projects\\..\\secret",
      "projects/%2e/locations",
      "projects/p%00/locations",
    ];
    for (const payload of payloads) {
      expect(() => client.buildUrl("/v1beta1/{name}", { name: payload })).toThrow("Unsafe path parameter");
    }
    expect(client.buildUrl("/v1beta1/{name}", { name: GOOD_NAME }).pathname).toBe(`/v1beta1/${GOOD_NAME}`);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype in JSON bodies without polluting Object.prototype", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 1 }));
    const client = new NetworkSecurityClient({ fetch, maxRetries: 0 });
    const protoPayload = JSON.parse('{"policy":{"__proto__":{"polluted":true}}}') as SetIamPolicyRequest;
    await expect(client.setIamPolicy("projects/p", protoPayload)).rejects.toThrow("Unsafe object key rejected");

    const constructorPayload = JSON.parse(
      '{"policy":{"constructor":{"prototype":{"polluted":true}}}}'
    ) as SetIamPolicyRequest;
    await expect(client.setIamPolicy("projects/p", constructorPayload)).rejects.toThrow(
      "Unsafe object key rejected"
    );

    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  test("rejects prototype keys in query parameters and copies accepted bodies into null-prototype objects", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 1 }));
    const client = new NetworkSecurityClient({ fetch, maxRetries: 0 });
    expect(() =>
      client.buildUrl("/v1beta1/{name}", { name: GOOD_NAME }, { ["__proto__"]: "polluted" })
    ).toThrow("Unsafe query parameter name");
    expect(() => client.buildUrl("/v1beta1/{name}", { name: GOOD_NAME }, { ["constructor"]: "x" })).toThrow(
      "Unsafe query parameter name"
    );

    await client.setIamPolicy("projects/p", { policy: { version: 1 } });
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.keys(sent)).toEqual(["policy"]);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF and NUL in custom header values and malformed header names", async () => {
    const { fetch } = mockFetch(() => json({}));
    for (const value of ["a\r\nX-Injected: 1", "a\nX-Injected: 1", "a\0b"]) {
      const client = new NetworkSecurityClient({ fetch, headers: { "X-Test": value }, maxRetries: 0 });
      await expect(client.listUrlLists("projects/p")).rejects.toThrow("Invalid CRLF sequence");
    }
    const badName = new NetworkSecurityClient({ fetch, headers: { "X Test: 1": "v" }, maxRetries: 0 });
    await expect(badName.listUrlLists("projects/p")).rejects.toThrow("Invalid header name");
  });

  test("rejects CRLF in bearer credentials and in query values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const auth: AuthProvider = { getToken: async () => "token\r\nX-Injected: 1" };
    const client = new NetworkSecurityClient({ fetch, auth, maxRetries: 0 });
    await expect(client.listUrlLists("projects/p")).rejects.toThrow("Invalid CRLF sequence");

    const plain = new NetworkSecurityClient({ fetch, maxRetries: 0 });
    expect(() => plain.buildUrl("/v1beta1/{name}", { name: GOOD_NAME }, { filter: "a\r\nb" })).toThrow(
      "Invalid CRLF sequence in query value"
    );
  });
});

describe("redteam: ReDoS and payload amplification", () => {
  test("rejects oversized strings, deep nesting and node-count bombs in outgoing payloads", async () => {
    const { fetch } = mockFetch(() => json({ permissions: [] }));
    const client = new NetworkSecurityClient({ fetch, maxRetries: 0 });

    await expect(client.setIamPolicy("projects/p", { updateMask: "x".repeat(9_000) })).rejects.toThrow(
      "Payload string exceeds the maximum accepted length"
    );

    let deep: Record<string, unknown> = { leaf: true };
    for (let level = 0; level < 40; level += 1) {
      deep = { nested: deep };
    }
    await expect(
      client.setIamPolicy("projects/p", deep as unknown as SetIamPolicyRequest)
    ).rejects.toThrow("Payload nesting exceeds the maximum accepted depth");

    const bomb = { permissions: Array.from({ length: 6_000 }, (_entry, index) => `p${index}`) };
    await expect(client.testIamPermissions("projects/p", bomb as TestIamPermissionsRequest)).rejects.toThrow(
      "Payload exceeds the maximum accepted size"
    );
  });

  test("bounds every MCP schema against oversized arrays, long names and traversal in names", () => {
    const tools = createMcpTools(new NetworkSecurityClient({}));
    const testPermissions = tools.find((tool) => tool.name === "test_iam_permissions");
    const getUrlList = tools.find((tool) => tool.name === "get_url_list");
    const createUrlList = tools.find((tool) => tool.name === "create_url_list");
    if (!testPermissions || !getUrlList || !createUrlList) {
      throw new Error("expected MCP tools are missing");
    }
    expect(testPermissions.inputSchema.safeParse({ resource: GOOD_NAME, body: { permissions: [] } }).success).toBe(
      true
    );
    expect(
      testPermissions.inputSchema.safeParse({
        resource: GOOD_NAME,
        body: { permissions: Array.from({ length: 200 }, (_entry, index) => `p${index}`) },
      }).success
    ).toBe(false);
    expect(getUrlList.inputSchema.safeParse({ name: "x".repeat(5_000) }).success).toBe(false);
    expect(getUrlList.inputSchema.safeParse({ name: "projects/../../etc/passwd" }).success).toBe(false);
    expect(getUrlList.inputSchema.safeParse({ name: "projects/%2e%2e/secret" }).success).toBe(false);
    expect(
      createUrlList.inputSchema.safeParse({
        parent: "projects/p",
        body: { values: Array.from({ length: 300 }, (_entry, index) => `v${index}.test`) },
      }).success
    ).toBe(false);
    expect(
      createUrlList.inputSchema.safeParse({ parent: "projects/p", body: { labels: { ["__proto__"]: "x" } } }).success
    ).toBe(false);
  });

  test("validates adversarial input in linear time", () => {
    const tool = createMcpTools(new NetworkSecurityClient({})).find((entry) => entry.name === "get_url_list");
    if (!tool) {
      throw new Error("get_url_list tool missing");
    }
    const hostile = `${"%2e".repeat(30_000)}${"a".repeat(30_000)}`;
    const started = Date.now();
    const result = tool.inputSchema.safeParse({ name: hostile });
    const elapsed = Date.now() - started;
    expect(result.success).toBe(false);
    expect(elapsed).toBeLessThan(1_000);
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("never echoes bearer tokens in error messages or redacted text", async () => {
    const secret = "ya29.super-secret-token";
    const failing: FetchLike = async () => {
      throw new Error(`network failure while sending Bearer ${secret}`);
    };
    const auth: AuthProvider = { getToken: async () => secret };
    const client = new NetworkSecurityClient({ fetch: failing, auth, maxRetries: 0 });
    const error = await client.listUrlLists("projects/p").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toContain("[REDACTED]");
    }

    const httpClient = new NetworkSecurityClient({
      fetch: mockFetch(() => json({ error: "denied" }, 403)).fetch,
      auth,
      maxRetries: 0,
    });
    const httpError = await httpClient
      .getUrlList(GOOD_NAME, { query: { key: secret } })
      .catch((err: unknown) => err);
    expect(httpError instanceof ApiError).toBe(true);
    if (httpError instanceof ApiError) {
      expect(httpError.message).not.toContain(secret);
    }
    expect(redactSecrets(`?key=${secret}`)).toBe("?key=[REDACTED]");
  });

  test("collapses concurrent refreshes into a single token request", async () => {
    let requested = 0;
    const auth: AuthProvider = {
      getToken: async () => {
        requested += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${requested}`;
      },
    };
    const { fetch } = mockFetch(() => json({ urlLists: [] }));
    const client = new NetworkSecurityClient({ fetch, auth });
    await Promise.all([
      client.listUrlLists("projects/p"),
      client.listUrlLists("projects/p"),
      client.listUrlLists("projects/p"),
      client.listUrlLists("projects/p"),
      client.listUrlLists("projects/p"),
    ]);
    expect(requested).toBe(1);
  });

  test("refreshes exactly once after a 401 and invalidates the rejected token", async () => {
    const issued = ["token-1", "token-2"];
    const invalidated: string[] = [];
    let index = 0;
    const auth: AuthProvider = {
      getToken: async () => issued[Math.min(index, issued.length - 1)] ?? "token-1",
      invalidate: (token: string) => {
        invalidated.push(token);
        index += 1;
      },
    };
    const { fetch, calls } = mockFetch((_call, callIndex) =>
      callIndex === 1 ? json({ error: "expired" }, 401) : json({ urlLists: [] })
    );
    const client = new NetworkSecurityClient({ fetch, auth, maxRetries: 0 });
    await expect(client.listUrlLists("projects/p")).resolves.toEqual({ urlLists: [] });
    expect(invalidated).toEqual(["token-1"]);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("MCP error results redact credentials and hide hostile input values", async () => {
    const secret = "ya29.mcp-secret";
    const failing: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${secret}`);
    };
    const server = createMcpServer(new NetworkSecurityClient({ fetch: failing, maxRetries: 0 }));
    const failure = await server.callTool("get_url_list", { name: GOOD_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text).not.toContain(secret);

    const invalid = await server.callTool("get_url_list", { name: "x".repeat(5_000) });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toBe("Invalid input for: name");
  });
});
