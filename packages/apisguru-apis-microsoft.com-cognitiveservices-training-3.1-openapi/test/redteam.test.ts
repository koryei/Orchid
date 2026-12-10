import { describe, expect, test } from "bun:test";
import {
  ApiError,
  TrainingClient,
  redactSecrets,
  type FetchLike,
  type QueryBag,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const projectId = "bc3f7dad-5544-468c-8573-3ef04d55463e";
const iterationId = "e31a14ab-5d78-4f7b-a267-3a1e4fd8a758";
const tagId = "9e27bc1b-7ae7-4e3b-a4e5-36153479dc01";
const secret = "train-key-abcdef123456";

interface Recorded {
  url: string;
  headers: Headers;
}

function recordingFetch(
  handler: (call: number) => Response = () => new Response("[]", { status: 200 })
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)).toString(),
      headers: new Headers(init?.headers),
    });
    return handler(calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("redteam: SSRF and origin override", () => {
  test("absolute path parameters cannot retarget the request origin", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new TrainingClient({ fetch });
    for (const payload of [
      "https://attacker.test/steal",
      "//attacker.test/steal",
      "http:/attacker.test",
    ]) {
      await expect(client.getProject(payload)).rejects.toThrow();
    }
    expect(calls).toHaveLength(0);
  });

  test("base url must be http(s) and the built url keeps the configured origin", () => {
    expect(() => new TrainingClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new TrainingClient({ baseUrl: "gopher://evil.test" })).toThrow("Unsupported protocol");
    const client = new TrainingClient({ baseUrl: "https://example.test/api" });
    for (const payload of ["https://attacker.test", "//attacker.test", "..%2f..%2fadmin"]) {
      expect(() => client.buildUrl("/projects/{projectId}", { projectId: payload })).toThrow();
    }
    expect(client.buildUrl("/domains").origin).toBe("https://example.test");
  });

  test("host-injection in the base url cannot smuggle a second host through the path", () => {
    const client = new TrainingClient({ baseUrl: "https://api.test/base" });
    const url = client.buildUrl("/projects", {}, { name: "x" });
    expect(url.host).toBe("api.test");
    expect(url.pathname).toBe("/base/projects");
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments, encoded dots and encoded separators", () => {
    const client = new TrainingClient({ fetch: recordingFetch().fetch });
    const payloads = [
      "../secret",
      "..",
      "%2e%2e%2fsecret",
      "%2E%2E/secret",
      "..%5c..%5cwindows",
      "a/b",
      "a%2fb",
      "a%252fb",
      "a\\b",
      "..%252f..%252f",
      "%2e%2e",
    ];
    for (const payload of payloads) {
      expect(() => client.buildUrl("/projects/{projectId}", { projectId: payload })).toThrow();
    }
  });

  test("rejects control characters, malformed encodings and oversized parameters", () => {
    const client = new TrainingClient({ fetch: recordingFetch().fetch });
    expect(() => client.buildUrl("/projects/{projectId}", { projectId: "a%zz" })).toThrow(
      "Malformed path parameter encoding"
    );
    expect(() => client.buildUrl("/projects/{projectId}", { projectId: "a\u0000b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/projects/{projectId}", { projectId: "x".repeat(600) })).toThrow(
      "Path parameter too long"
    );
    expect(() => client.buildUrl("/projects/{projectId}", { projectId: "" })).toThrow("Empty path parameter");
  });

  test("benign identifiers are still encoded and reach the endpoint", async () => {
    const { fetch, calls } = recordingFetch(() => json({ id: projectId }));
    const client = new TrainingClient({ fetch });
    await client.getProject("project:1.2");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/projects/project%3A1.2")).toBe(true);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and prototype keys in JSON bodies", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = new TrainingClient({ fetch });
    const polluted = JSON.parse('{"name":"x","__proto__":{"isAdmin":true}}') as Record<string, unknown>;
    await expect(
      client.updateProject(projectId, polluted as unknown as Parameters<TrainingClient["updateProject"]>[1])
    ).rejects.toThrow("Unsafe object key in request body");
    const nested = JSON.parse('{"settings":{"prototype":{"polluted":true}}}') as Record<string, unknown>;
    await expect(
      client.updateProject(projectId, nested as unknown as Parameters<TrainingClient["updateProject"]>[1])
    ).rejects.toThrow("Unsafe object key in request body");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("rejects __proto__/constructor query keys", () => {
    const client = new TrainingClient({ fetch: recordingFetch().fetch });
    const protoQuery = JSON.parse('{"__proto__":"x"}') as QueryBag;
    expect(() => client.buildUrl("/projects", {}, protoQuery)).toThrow("Unsafe query parameter name");
    expect(() => client.buildUrl("/projects", {}, { constructor: "x" })).toThrow(
      "Unsafe query parameter name"
    );
    expect(() => client.buildUrl("/projects", {}, { "a&b=c": "x" })).toThrow("Unsafe query parameter name");
  });

  test("strips polluting keys from JSON responses", async () => {
    const { fetch } = recordingFetch(
      () => new Response('{"id":"p1","__proto__":{"polluted":true}}', { status: 200 })
    );
    const client = new TrainingClient({ fetch });
    const project = await client.getProject(projectId);
    expect(Object.prototype.hasOwnProperty.call(project, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects query values carrying control characters", () => {
    const client = new TrainingClient({ fetch: recordingFetch().fetch });
    expect(() => client.buildUrl("/projects", {}, { name: "a\r\nb" })).toThrow(
      "Unsafe query parameter value"
    );
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF and NUL header values before they reach the network", async () => {
    const { fetch, calls } = recordingFetch();
    for (const value of ["ok\r\nSet-Cookie: pwned=1", "ok\u0000"]) {
      const client = new TrainingClient({ fetch, headers: { "X-Test": value } });
      await expect(client.getProjects()).rejects.toThrow("Invalid CRLF sequence in header value");
    }
    const injectedKey = new TrainingClient({ fetch, apiKey: "key\r\nX-Injected: 1" });
    await expect(injectedKey.getProjects()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("rejects invalid and prototype-polluting header names at construction", () => {
    expect(() => new TrainingClient({ headers: { "Bad Header": "v" } })).toThrow("Invalid header name");
    const protoHeader = JSON.parse('{"__proto__":"v"}') as Record<string, string>;
    expect(() => new TrainingClient({ headers: protoHeader })).toThrow("Unsafe header name");
  });

  test("no injected header reaches the request", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new TrainingClient({ fetch, headers: { "X-Trace": "safe" } });
    await client.getProjects();
    expect(calls[0]?.headers.get("X-Trace")).toBe("safe");
    expect(calls[0]?.headers.get("X-Injected")).toBeNull();
    expect(calls[0]?.headers.get("Set-Cookie")).toBeNull();
  });
});

describe("redteam: ReDoS and denial of service", () => {
  const getProjectTool = MCP_TOOLS.find((tool) => tool.name === "get_project");

  test("deeply nested tool input is rejected before schema validation", async () => {
    const server = createMcpServer(new TrainingClient({ fetch: recordingFetch().fetch }));
    let deep: unknown = "leaf";
    for (let i = 0; i < 64; i += 1) {
      deep = { projectId: deep };
    }
    const result = await server.callTool("get_project", deep);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Tool input nesting too deep");
  });

  test("oversized strings and arrays are rejected in bounded time", async () => {
    if (!getProjectTool) {
      throw new Error("get_project tool missing");
    }
    const big = await getProjectTool.handler({ projectId: "a".repeat(5000) });
    expect(big.isError).toBe(true);
    const many = await getProjectTool.handler({ projectId, tags: new Array(1000).fill(tagId) });
    expect(many.isError).toBe(true);
  });

  test("adversarial identifier payloads are rejected quickly enough to defeat ReDoS", () => {
    if (!getProjectTool) {
      throw new Error("get_project tool missing");
    }
    const payloads = [
      `${"a".repeat(60)}!`,
      `${"a-".repeat(30)}/`,
      `${"a".repeat(64)}\n`,
      `-${"a".repeat(63)}`,
    ];
    const started = Date.now();
    for (const payload of payloads) {
      const parsed = getProjectTool.inputSchema.safeParse({ projectId: payload });
      expect(parsed.success).toBe(false);
    }
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("quick_test_image_url rejects non-http schemes without running a backtracking url regex", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "quick_test_image_url");
    if (!tool) {
      throw new Error("quick_test_image_url tool missing");
    }
    const started = Date.now();
    for (const url of ["javascript:alert(1)", "file:///etc/passwd", "ftp://x.test", "a".repeat(4000)]) {
      const result = await tool.handler({ projectId, url });
      expect(result.isError).toBe(true);
    }
    expect(Date.now() - started).toBeLessThan(500);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redactSecrets removes training keys, bearer tokens and api keys", () => {
    const message = `Training-Key: ${secret} failed; Authorization: Bearer abc.def.ghi; api_key=${secret}`;
    const redacted = redactSecrets(message);
    expect(redacted).not.toContain(secret);
    expect(redacted).not.toContain("abc.def.ghi");
    expect(redacted).toContain("[redacted]");
    expect(redactSecrets(`leak ${secret} here`, secret)).toBe("leak [redacted] here");
  });

  test("ApiError never carries the credential", async () => {
    const { fetch } = recordingFetch(() => json({ code: "Unauthorized", echo: `Training-Key: ${secret}` }, 401));
    const client = new TrainingClient({ fetch, apiKey: secret, maxRetries: 0 });
    const error = await client.getProjects().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(secret);
      expect(JSON.stringify(error.body)).not.toContain(secret);
    }
  });

  test("concurrent 401s trigger exactly one token refresh", async () => {
    const fresh = "token-1-fresh";
    let refreshes = 0;
    const { fetch, calls } = recordingFetch((call) => {
      const used = calls[call - 1]?.headers.get("Training-Key") ?? "";
      return used === fresh ? json({ ok: true }) : json({ code: "Unauthorized" }, 401);
    });
    const client = new TrainingClient({
      fetch,
      apiKey: "token-0-expired",
      baseDelayMs: 1,
      maxRetries: 3,
      tokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return fresh;
      },
    });
    const results = await Promise.all([
      client.getProjects(),
      client.getProjects(),
      client.getProjects(),
      client.getProjects(),
    ]);
    expect(results).toHaveLength(4);
    expect(refreshes).toBe(1);
  });

  test("a failing token provider rejects instead of leaking the stale key", async () => {
    const { fetch } = recordingFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new TrainingClient({
      fetch,
      apiKey: secret,
      baseDelayMs: 1,
      maxRetries: 1,
      tokenProvider: async () => {
        throw new Error("refresh failed");
      },
    });
    const error = await client.getProjects().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).not.toContain(secret);
  });

  test("MCP tool errors redact the credential echoed by the service", async () => {
    const { fetch } = recordingFetch(() =>
      json({ code: "Unauthorized", message: `bad Training-Key: ${secret}` }, 401)
    );
    const server = createMcpServer(new TrainingClient({ fetch, apiKey: secret, maxRetries: 0 }));
    const result = await server.callTool("get_project", { projectId });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(secret);
    expect(result.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("MCP tool errors redact credentials for iteration lookups too", async () => {
    const { fetch } = recordingFetch(() => json({ detail: `Bearer ${secret} rejected` }, 401));
    const server = createMcpServer(new TrainingClient({ fetch, apiKey: secret, maxRetries: 0 }));
    const result = await server.callTool("get_iteration", { projectId, iterationId });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(secret);
  });
});
