import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LookoutVisionClient,
  redactSecrets,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { compactQuery } from "../src/query-value";
import { buildCall } from "../src/tool-call";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const projectRef = { projectName: "edge-project" };
const modelRef = { projectName: "edge-project", modelVersion: "1" };
const modelArn = "arn:aws:lookoutvision:us-east-1:123456789012:model/edge-project/1";

describe("red team: SSRF and origin override", () => {
  test("path parameters and query values cannot change the request origin", () => {
    const client = new LookoutVisionClient({ baseUrl: "https://api.example.test" });
    const url = client.buildUrl(
      "/2020-11-20/projects/{projectName}",
      { projectName: "https://evil.test/steal" },
      { nextToken: "//evil.test" }
    );
    expect(url.origin).toBe("https://api.example.test");
    expect(url.pathname).toBe("/2020-11-20/projects/https%3A%2F%2Fevil.test%2Fsteal");
    expect(url.pathname.includes("//")).toBe(false);
    expect(url.searchParams.get("nextToken")).toBe("//evil.test");
  });

  test("rejects embedded URL credentials and non-http base URLs", () => {
    expect(() =>
      new LookoutVisionClient({ baseUrl: "https://user:pass@api.example.test" }).buildUrl("/x")
    ).toThrow("URL credentials are not allowed");
    expect(() => new LookoutVisionClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new LookoutVisionClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("red team: path traversal", () => {
  test("rejects dot segments, encoded separators and control characters", () => {
    const client = new LookoutVisionClient({ fetch: mockFetch(() => json({})).fetch });
    const hostile = [
      "../../etc/passwd",
      "..%2fadmin",
      "%2e%2e/admin",
      "a%2Fb",
      "%252e%252e",
      "a\\b",
      "a\u0000b",
      "a\r\nb",
    ];
    for (const value of hostile) {
      expect(() => client.buildUrl("/2020-11-20/projects/{projectName}", { projectName: value })).toThrow(
        "Unsafe path parameter"
      );
    }
    const safe = client.buildUrl("/2020-11-20/projects/{projectName}", { projectName: "edge-project" });
    expect(safe.pathname).toBe("/2020-11-20/projects/edge-project");
  });

  test("traversal in an ARN path parameter is blocked before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new LookoutVisionClient({ fetch });
    await expect(
      client.listTagsForResource({ resourceArn: "arn:aws:lookoutvision:../../admin" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: prototype pollution", () => {
  test("query compaction and tool plans drop __proto__ and constructor keys", () => {
    const hostile = JSON.parse(
      '{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}},"tagKeys":["env"]}'
    ) as Record<string, unknown>;
    const query = compactQuery(hostile);
    expect(Object.keys(query)).toEqual(["tagKeys"]);
    const call = buildCall(hostile, {
      pathKeys: [],
      queryKeys: ["__proto__", "constructor", "tagKeys"],
    });
    expect(Object.keys(call.query)).toEqual(["tagKeys"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP tool input cannot pollute Object.prototype", async () => {
    const server = createMcpServer(
      new LookoutVisionClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const hostile = JSON.parse('{"resourceArn":"x","__proto__":{"polluted":"yes"}}') as Record<
      string,
      unknown
    >;
    const result = await server.callTool("list_tags_for_resource", hostile);
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(([] as unknown[]).length).toBe(0);
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF and control characters in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const injected = new LookoutVisionClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Test": "a\r\nX-Injected: 1" },
    });
    await expect(injected.listProjects()).rejects.toThrow("Invalid CRLF sequence in header value");

    const client = new LookoutVisionClient({ fetch, maxRetries: 0 });
    await expect(client.detectAnomalies(modelRef, "image/png\r\nX: y", { Body: "aGVsbG8=" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    await expect(
      client.createProject({ ProjectName: "edge-project" }, { clientToken: "token\r\nX: y" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    const nul = new LookoutVisionClient({ fetch, maxRetries: 0, headers: { "X-Test": "a\u0000b" } });
    await expect(nul.listProjects()).rejects.toThrow("Invalid control character in header value");
  });

  test("rejects malformed header names", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new LookoutVisionClient({ fetch, maxRetries: 0, headers: { "Bad Header": "v" } });
    await expect(client.listProjects()).rejects.toThrow("Invalid header name");
  });
});

describe("red team: ReDoS and resource exhaustion", () => {
  const describeProject = MCP_TOOLS.find((tool) => tool.name === "describe_project");
  const detectAnomalies = MCP_TOOLS.find((tool) => tool.name === "detect_anomalies");

  test("oversized string inputs are rejected in linear time", () => {
    if (!describeProject) {
      throw new Error("describe_project tool missing");
    }
    const hostile = `${"a-".repeat(500_000)}!`;
    const started = Date.now();
    const parsed = describeProject.inputSchema.safeParse({ projectName: hostile });
    const elapsed = Date.now() - started;
    expect(parsed.success).toBe(false);
    expect(elapsed).toBeLessThan(1000);
  });

  test("oversized payloads and deeply nested objects are rejected without throwing", () => {
    if (!detectAnomalies) {
      throw new Error("detect_anomalies tool missing");
    }
    const oversized = detectAnomalies.inputSchema.safeParse({
      projectName: "edge-project",
      modelVersion: "1",
      "Content-Type": "image/png",
      Body: "a".repeat(5_242_881),
    });
    expect(oversized.success).toBe(false);

    let deep: Record<string, unknown> = { leaf: true };
    for (let index = 0; index < 10_000; index += 1) {
      deep = { child: deep };
    }
    const nested = describeProject?.inputSchema.safeParse({ projectName: "p", nested: deep });
    expect(nested?.success).toBe(false);
    const arn = MCP_TOOLS.find((tool) => tool.name === "list_tags_for_resource");
    const longArn = arn?.inputSchema.safeParse({ resourceArn: `arn:aws:s3:::${"a".repeat(200_000)}` });
    expect(longArn?.success).toBe(false);
  });
});

describe("red team: credential leakage and token races", () => {
  test("redacts credentials from messages", () => {
    const redacted = redactSecrets("Authorization: Bearer tok-SECRET-123 failed");
    expect(redacted.includes("tok-SECRET-123")).toBe(false);
    expect(redacted.includes("[REDACTED]")).toBe(true);
  });

  test("error messages never contain the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "boom" }, 500));
    const client = new LookoutVisionClient({
      fetch,
      maxRetries: 0,
      tokenProvider: async () => "tok-SECRET-123",
    });
    const error = await client.listProjects().catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    expect(String((error as Error).message).includes("SECRET")).toBe(false);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-SECRET-123");
  });

  test("concurrent calls share a single token refresh", async () => {
    let providerCalls = 0;
    const client = new LookoutVisionClient({
      fetch: mockFetch(() => json({ Projects: [] })).fetch,
      tokenProvider: async () => {
        providerCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `tok-${providerCalls}`;
      },
    });
    await Promise.all([
      client.listProjects(),
      client.listProjects(),
      client.listProjects(),
      client.listProjects(),
    ]);
    expect(providerCalls).toBe(1);
  });

  test("a 401 invalidates the cached token and retries with a fresh one", async () => {
    const issued: string[] = [];
    const seen: (string | null)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization"));
      return seen.length === 1 ? json({ message: "expired" }, 401) : json({ Projects: [] });
    };
    const client = new LookoutVisionClient({
      fetch: fetchImpl,
      maxRetries: 2,
      baseDelayMs: 1,
      tokenProvider: async () => {
        issued.push(`tok-${issued.length + 1}`);
        return `tok-${issued.length}`;
      },
    });
    await expect(client.listProjects()).resolves.toEqual({ Projects: [] });
    expect(issued).toEqual(["tok-1", "tok-2"]);
    expect(seen).toEqual(["Bearer tok-1", "Bearer tok-2"]);
  });

  test("an untagged resource still resolves its path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: [{ Key: "env", Value: "prod" }] }));
    const client = new LookoutVisionClient({ fetch });
    const result = await client.listTagsForResource({ resourceArn: modelArn });
    expect(result.Tags?.[0]?.Key).toBe("env");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/2020-11-20/tags/${encodeURIComponent(modelArn)}`);
    expect(projectRef.projectName).toBe("edge-project");
  });
});
