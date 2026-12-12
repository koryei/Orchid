import { describe, expect, test } from "bun:test";
import { TokenRefresher, withAuth } from "../src/auth";
import { ChimeIdentityClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const arn = "arn:aws:chime:us-east-1:123456789012:app-instance/abc";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function recordingFetch(): { fetch: FetchLike; urls: URL[] } {
  const urls: URL[] = [];
  const fetchImpl: FetchLike = async (input) => {
    urls.push(new URL(input instanceof Request ? input.url : String(input)));
    return json({});
  };
  return { fetch: fetchImpl, urls };
}

function tool(name: string) {
  const found = MCP_TOOLS.find((entry) => entry.name === name);
  if (!found) {
    throw new Error(`missing tool ${name}`);
  }
  return found;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe("redteam: SSRF and origin override", () => {
  test("a protocol-relative path cannot move the request to another host", () => {
    const client = new ChimeIdentityClient({});
    const url = client.buildUrl("//evil.example/steal");
    expect(url.origin).toBe("https://identity-chime.us-east-1.amazonaws.com");
    expect(url.host).toBe("identity-chime.us-east-1.amazonaws.com");
  });

  test("dot segments in a path keep the configured origin", () => {
    const client = new ChimeIdentityClient({ baseUrl: "https://example.test/api" });
    const url = client.buildUrl("/x/../../etc/passwd");
    expect(url.origin).toBe("https://example.test");
  });

  test("non-http base URLs and control characters are refused", () => {
    expect(() => new ChimeIdentityClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new ChimeIdentityClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/x")
    ).toThrow("Unsupported protocol");
    expect(() => new ChimeIdentityClient({}).buildUrl("/x\u0000y")).toThrow("Invalid path");
    expect(() => new ChimeIdentityClient({}).buildUrl("/x\\y")).toThrow("Invalid path");
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("encoded traversal sequences are rejected before a request is made", async () => {
    const client = new ChimeIdentityClient({ fetch: recordingFetch().fetch });
    for (const attack of ["%2e%2e%2fadmin", "..%2F..%2Fadmin", "..\\..\\admin", "a%00b", "?"]) {
      await expect(client.describeAppInstance({ appInstanceArn: attack })).rejects.toThrow(
        "Invalid path parameter"
      );
    }
  });

  test("a bare dot segment is rejected", async () => {
    const client = new ChimeIdentityClient({ fetch: recordingFetch().fetch });
    await expect(client.describeAppInstance({ appInstanceArn: ".." })).rejects.toThrow(
      "Invalid path parameter"
    );
    expect(() => ChimeIdentityClient.buildPath("/app-instances/{appInstanceArn}", { appInstanceArn: "%2e%2e" })).toThrow(
      "Invalid path parameter"
    );
  });

  test("plain traversal text stays inside one encoded segment", async () => {
    const mock = recordingFetch();
    const client = new ChimeIdentityClient({ fetch: mock.fetch });
    await client.describeAppInstance({ appInstanceArn: "../../admin" });
    const pathname = mock.urls[0]?.pathname ?? "";
    expect(pathname.startsWith("/app-instances/")).toBe(true);
    expect(pathname.split("/")).not.toContain("admin");
    expect((pathname.match(/%2F/g) ?? []).length).toBe(2);
  });
});

describe("redteam: prototype pollution", () => {
  test("polluted query keys are refused and Object.prototype stays clean", () => {
    const client = new ChimeIdentityClient({});
    const protoQuery: Record<string, string> = JSON.parse('{"__proto__":{"polluted":"yes"}}');
    expect(() => client.buildUrl("/tags", protoQuery)).toThrow("Blocked unsafe parameter name");
    const ctorQuery: Record<string, string> = JSON.parse('{"constructor":{"prototype":{"polluted":"yes"}}}');
    expect(() => client.buildUrl("/tags", ctorQuery)).toThrow("Blocked unsafe parameter name");
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });

  test("polluted header maps are refused", async () => {
    const polluted: Record<string, string> = JSON.parse('{"__proto__":{"X-Evil":"1"}}');
    const client = new ChimeIdentityClient({ fetch: recordingFetch().fetch, headers: polluted });
    await expect(client.listAppInstances()).rejects.toThrow("Blocked unsafe header name");
  });

  test("MCP schemas reject prototype keys", () => {
    const input: unknown = JSON.parse('{"appInstanceArn":"arn:aws:chime:us-east-1:1:app-instance/a","__proto__":{"x":1}}');
    expect(tool("describe_app_instance").inputSchema.safeParse(input).success).toBe(false);
    const nested: unknown = JSON.parse('{"ResourceARN":"arn:aws:chime:us-east-1:1:app-instance/a","Tags":[{"Key":"k","Value":"v","constructor":{"prototype":{}}}]}');
    expect(tool("tag_resource").inputSchema.safeParse(nested).success).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("constructor headers with CRLF are refused", async () => {
    const client = new ChimeIdentityClient({
      fetch: recordingFetch().fetch,
      headers: { "X-Evil": "a\r\nX-Injected: 1" },
    });
    await expect(client.listAppInstances()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("per-call headers with CRLF or NUL are refused", async () => {
    const client = new ChimeIdentityClient({ fetch: recordingFetch().fetch });
    await expect(client.listAppInstances({}, { headers: { "X-Evil": "a\nb" } })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    await expect(client.listAppInstances({}, { headers: { "X-Evil": "a\u0000b" } })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    await expect(client.listAppInstances({}, { headers: { "X-Evil\nInjected": "1" } })).rejects.toThrow(
      "Invalid CRLF sequence in header name"
    );
  });
});

describe("redteam: ReDoS and oversized MCP payloads", () => {
  test("oversized strings are refused quickly", () => {
    const started = Date.now();
    const oversizedToken: unknown = {
      Name: "n",
      ClientRequestToken: "a".repeat(100_000),
    };
    expect(tool("create_app_instance").inputSchema.safeParse(oversizedToken).success).toBe(false);
    const oversizedArn: unknown = { arn: `arn:aws:chime:${"a".repeat(1_000_000)}` };
    expect(tool("list_tags_for_resource").inputSchema.safeParse(oversizedArn).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("deeply nested payloads are refused without exhausting the stack", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 5_000; i += 1) {
      deep = { nested: deep };
    }
    const started = Date.now();
    const result = tool("tag_resource").inputSchema.safeParse({ ResourceARN: arn, Tags: deep });
    expect(result.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("oversized collections are refused", () => {
    const tags: unknown = {
      ResourceARN: arn,
      Tags: Array.from({ length: 10_000 }, () => ({ Key: "k", Value: "v" })),
    };
    expect(tool("tag_resource").inputSchema.safeParse(tags).success).toBe(false);
  });

  test("a pathological token is handled by the linear regex only", () => {
    const started = Date.now();
    const token: unknown = { Name: "n", ClientRequestToken: `${"a-".repeat(31)}<` };
    expect(tool("create_app_instance").inputSchema.safeParse(token).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages and bodies never contain the bearer token", async () => {
    const token = "secret-bearer-token-value";
    const refresher = new TokenRefresher(async () => token);
    const failing: FetchLike = async () => json({ message: "server error", echo: "Authorization" }, 500);
    const client = new ChimeIdentityClient({
      fetch: withAuth(failing, refresher),
      maxRetries: 0,
    });
    const error = await client.listAppInstances().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(token)).toBe(false);
    }
    const body = error instanceof Error && "body" in error ? JSON.stringify(error.body) : "";
    expect(body.includes(token)).toBe(false);
  });

  test("a burst of 401 responses triggers exactly one refresh", async () => {
    let sourceCalls = 0;
    const seen: (string | null)[] = [];
    const base: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      seen.push(auth);
      if (auth !== "t2") {
        return json({ message: "expired" }, 401);
      }
      return json({ AppInstances: [] });
    };
    const refresher = new TokenRefresher(async () => {
      sourceCalls += 1;
      await delay(5);
      return sourceCalls === 1 ? "t1" : "t2";
    });
    const client = new ChimeIdentityClient({ fetch: withAuth(base, refresher), maxRetries: 0 });
    const results = await Promise.all(Array.from({ length: 16 }, () => client.listAppInstances()));
    expect(results).toHaveLength(16);
    expect(sourceCalls).toBe(2);
    expect(seen.filter((value) => value === "t2").length).toBe(16);
    expect(seen.includes("t1")).toBe(true);
  });

  test("server error text is not trusted to carry secrets into tool output", async () => {
    const token = "another-secret-token";
    const refresher = new TokenRefresher(async () => token);
    const failing: FetchLike = async () => json({ message: "boom" }, 480);
    const server = createMcpServer(createClient({ fetch: withAuth(failing, refresher), maxRetries: 0 }));
    const result = await server.callTool("describe_app_instance", { appInstanceArn: arn });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes(token)).toBe(false);
  });
});
