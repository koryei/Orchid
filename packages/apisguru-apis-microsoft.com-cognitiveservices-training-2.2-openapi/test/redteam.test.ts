import { describe, expect, test } from "bun:test";
import { ApiError, TrainingClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import type { Project, QueryValue } from "../src/types";

/**
 * Hostile red-team regression suite.
 *
 * Every test injects a real exploit payload and asserts that it is refused or
 * neutralised: either an error is thrown (and no request is made) or the MCP
 * schema rejects it. No test relies on a live network.
 */

interface Call {
  readonly url: URL;
  readonly headers: Headers;
}

function recorder(make: () => Response): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, headers: new Headers(init?.headers) });
    return make();
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function caught(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error;
  }
}

const BASE = "https://api.test/customvision/v2.2/Training";

describe("redteam: SSRF and origin override", () => {
  test("absolute URLs and scheme-relative hosts smuggled through path parameters are refused", () => {
    const client = new TrainingClient({ baseUrl: BASE });
    const payloads = [
      "https://evil.test/steal",
      "//evil.test/steal",
      "http:%2f%2fevil.test",
      "..%2f..%2f..%2fmetadata",
      "\\evil.test",
      "p1?next=https://evil.test",
      "p1#fragment",
    ];
    for (const payload of payloads) {
      expect(() => client.buildUrl("/projects/{projectId}", { projectId: payload })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("a base URL carrying credentials or a redirect query is refused", () => {
    expect(() =>
      new TrainingClient({ baseUrl: "https://user:pass@api.test/x" }).buildUrl("/domains")
    ).toThrow("credentials");
    expect(() =>
      new TrainingClient({ baseUrl: "https://api.test/x?next=https://evil.test" }).buildUrl("/domains")
    ).toThrow("query or fragment");
    expect(() => new TrainingClient({ baseUrl: "ftp://api.test/x" }).buildUrl("/domains")).toThrow(
      "Unsupported protocol"
    );
  });

  test("resolved URLs never leave the configured origin", () => {
    const client = new TrainingClient({ baseUrl: BASE });
    const url = client.buildUrl("/projects/{projectId}", { projectId: "p1" }, { name: "a b" });
    expect(url.origin).toBe("https://api.test");
    expect(url.pathname).toBe("/customvision/v2.2/Training/projects/p1");
    expect(url.searchParams.get("name")).toBe("a b");
  });
});

describe("redteam: path traversal", () => {
  test("plain, percent-encoded and double-encoded traversal are all refused", () => {
    const client = new TrainingClient({ baseUrl: BASE });
    const payloads = [
      "../../etc/passwd",
      "..\\..\\windows\\system32",
      "a/b",
      "a%2Fb",
      "%2e%2e%2fsecret",
      "%2E%2E%5Csecret",
      "%252e%252e%252fsecret",
      "p1%00",
      "p1%0d%0aX-Evil:%201",
    ];
    for (const payload of payloads) {
      expect(() => client.buildUrl("/projects/{projectId}", { projectId: payload })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("traversal is refused before any request is issued", async () => {
    const { fetch, calls } = recorder(() => json({}));
    const client = new TrainingClient({ fetch, maxRetries: 0 });
    const error = await caught(client.getProject("../secret"));
    expect(String(error)).toContain("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys in JSON bodies are refused", async () => {
    const { fetch, calls } = recorder(() => json({}));
    const client = new TrainingClient({ fetch, maxRetries: 0 });
    const direct = JSON.parse('{"__proto__":{"polluted":true}}') as Project;
    expect(String(await caught(client.updateProject("p1", direct)))).toContain("Unsafe object key");
    const nested = JSON.parse(
      '{"name":"x","settings":{"constructor":{"prototype":{"polluted":true}}}}'
    ) as Project;
    expect(String(await caught(client.updateProject("p1", nested)))).toContain("Unsafe object key");
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  test("polluting keys in query objects are refused", () => {
    const client = new TrainingClient({ baseUrl: BASE });
    const polluted = JSON.parse('{"__proto__":"x"}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/projects", {}, polluted)).toThrow("Unsafe object key");
    const nested = JSON.parse('{"filter":{"constructor":"x"}}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/projects", {}, nested)).toThrow("Unsafe object key");
  });

  test("MCP schemas reject polluting keys without touching the network", async () => {
    const { fetch, calls } = recorder(() => json({}));
    const server = createMcpServer(new TrainingClient({ fetch }));
    const injected = JSON.parse('{"projectId":"p1","__proto__":{"polluted":true}}') as Record<
      string,
      unknown
    >;
    let refused = false;
    try {
      const result = await server.callTool("delete_project", injected);
      refused = result.isError === true;
    } catch {
      refused = true;
    }
    expect(refused).toBe(true);
    expect(calls).toHaveLength(0);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF and NUL bytes in headers or credentials are refused before the request", async () => {
    const { fetch, calls } = recorder(() => json([]));
    const headerClient = new TrainingClient({
      fetch,
      headers: { "X-Trace": "ok\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    expect(String(await caught(headerClient.getProjects()))).toContain("Invalid CRLF sequence");

    const keyClient = new TrainingClient({ fetch, apiKey: "key\r\nX-Evil: 1", maxRetries: 0 });
    expect(String(await caught(keyClient.getProjects()))).toContain("Invalid CRLF sequence");

    const nullClient = new TrainingClient({
      fetch,
      headers: { "X-Trace": "ok\u0000evil" },
      maxRetries: 0,
    });
    expect(String(await caught(nullClient.getProjects()))).toContain("Invalid control character");
    expect(calls).toHaveLength(0);
  });

  test("a token carrying a header injection is refused", async () => {
    const { fetch, calls } = recorder(() => json({}));
    const client = new TrainingClient({
      fetch,
      tokenProvider: async () => "token\r\nX-Evil: 1",
      maxRetries: 0,
    });
    expect(String(await caught(client.getProjects()))).toContain("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: schema denial of service", () => {
  test("oversized identifiers are rejected quickly by the MCP schema", async () => {
    const { fetch, calls } = recorder(() => json({}));
    const server = createMcpServer(new TrainingClient({ fetch }));
    const started = Date.now();
    const result = await server.callTool("delete_project", { projectId: "a".repeat(200_000) });
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("oversized tag arrays are rejected by the MCP schema", async () => {
    const { fetch, calls } = recorder(() => json([]));
    const server = createMcpServer(new TrainingClient({ fetch }));
    const tagIds = Array.from({ length: 1_000 }, (_value, index) => `t${index}`);
    const result = await server.callTool("get_tagged_images", { projectId: "p1", tagIds });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("deeply nested payloads are refused instead of exhausting the stack", async () => {
    const { fetch, calls } = recorder(() => json({}));
    const client = new TrainingClient({ fetch, maxRetries: 0 });
    let deep: Record<string, unknown> = { leaf: true };
    for (let index = 0; index < 500; index += 1) {
      deep = { child: deep };
    }
    expect(String(await caught(client.updateProject("p1", deep as unknown as Project)))).toContain(
      "nesting too deep"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("error messages never echo the credential", async () => {
    const secret = "super-secret-training-key";
    const { fetch } = recorder(() => json({ message: "denied" }, 401));
    const client = new TrainingClient({ fetch, apiKey: secret, maxRetries: 0 });
    const error = await caught(client.getProjects());
    expect(error instanceof ApiError).toBe(true);
    expect(String(error)).not.toContain(secret);
    if (error instanceof ApiError) {
      expect(JSON.stringify(error.body)).not.toContain(secret);
    }

    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const slow = new TrainingClient({ fetch: hanging, apiKey: secret, timeoutMs: 20, maxRetries: 0 });
    const timeoutError = await caught(slow.getProjects());
    expect(String(timeoutError)).toContain("timed out");
    expect(String(timeoutError)).not.toContain(secret);
  });

  test("a 401 storm does not cause a token refresh stampede or reuse the stale token", async () => {
    let issued = 0;
    const provider = async (): Promise<string> => {
      issued += 1;
      const value = `token-${issued}`;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return value;
    };
    const seen: string[] = [];
    let first = true;
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("Training-Key") ?? "");
      if (first) {
        first = false;
        return json({ code: "ExpiredToken" }, 401);
      }
      return json({ ok: true });
    };
    const client = new TrainingClient({ fetch: fetchImpl, tokenProvider: provider, maxRetries: 0 });
    await caught(client.getProjects());
    const results = await Promise.all([
      client.getProjects(),
      client.getProjects(),
      client.getProjects(),
      client.getProjects(),
    ]);
    expect(results).toHaveLength(4);
    expect(issued).toBe(2);
    expect(new Set(seen.slice(1))).toEqual(new Set(["token-2"]));
  });
});
