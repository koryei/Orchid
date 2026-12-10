import { describe, expect, test } from "bun:test";
import { ApiError, DriveClient, createClient, type FetchLike } from "../src/client";
import {
  MAX_JSON_DEPTH,
  MAX_VALUE_LENGTH,
  assertSafeJson,
  assertSameOrigin,
  encodePathParam,
  redactSecrets,
} from "../src/harden";
import { createMcpServer, createMcpTools } from "../src/mcp";

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

interface Call {
  url: URL;
  method: string;
  headers: Headers;
}

function recordingFetch(
  handler?: (url: URL, init: RequestInit | undefined) => Response
): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    if (handler) {
      return handler(url, init);
    }
    return json({ ok: true });
  };
  return { fetch: fetchImpl, calls };
}

function pollutedObject(): Record<string, unknown> {
  return JSON.parse('{"__proto__":{"polluted":true},"safe":1}') as Record<string, unknown>;
}

function nested(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < depth; i += 1) {
    node = { child: node };
  }
  return node;
}

describe("red-team: SSRF and origin override", () => {
  test("rejects absolute, protocol-relative and userinfo path parameters", async () => {
    const client = createClient({ fetch: recordingFetch().fetch });
    const hostile = [
      "https://evil.test/steal",
      "//evil.test/steal",
      "http://169.254.169.254/latest/meta-data",
      "user@evil.test",
      "\\\\evil.test\\share",
    ];
    for (const value of hostile) {
      await expect(client.filesGet({ fileId: value })).rejects.toThrow(
        /not allowed|Userinfo|Absolute URL/
      );
    }
  });

  test("rejects base URLs carrying credentials or unsupported protocols", () => {
    expect(() => new DriveClient({ baseUrl: "https://user:pass@evil.test/drive/v3" })).toThrow(
      "userinfo is not allowed"
    );
    expect(() => new DriveClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new DriveClient({ baseUrl: "gopher://evil.test" })).toThrow("Unsupported protocol");
  });

  test("assertSameOrigin blocks cross-origin and userinfo URLs", () => {
    const expected = "https://www.googleapis.com";
    expect(
      assertSameOrigin(new URL("https://www.googleapis.com/drive/v3/about"), expected).origin
    ).toBe(expected);
    expect(() => assertSameOrigin(new URL("https://evil.test/drive/v3/about"), expected)).toThrow(
      "SSRF blocked"
    );
    expect(() =>
      assertSameOrigin(new URL("https://user:pass@www.googleapis.com/drive/v3/about"), expected)
    ).toThrow("userinfo is not allowed");
    expect(() =>
      assertSameOrigin(new URL("ftp://www.googleapis.com/drive/v3/about"), expected)
    ).toThrow("Unsupported protocol");
  });
});

describe("red-team: path traversal", () => {
  test("blocks raw, encoded and double-encoded traversal segments", () => {
    const hostile = [
      "../admin",
      "../../etc/passwd",
      "%2e%2e/admin",
      "%2E%2E%2Fadmin",
      "..%2f..%2fadmin",
      "%252e%252e%252fadmin",
      "%2e%2e%5cwindows",
      "%00admin",
      "a/../../b",
    ];
    for (const value of hostile) {
      expect(() => encodePathParam("fileId", value)).toThrow("Path traversal blocked");
    }
  });

  test("encodes innocuous values instead of dropping them", async () => {
    expect(encodePathParam("fileId", "app 1/x")).toBe("app%201%2Fx");
    const { fetch, calls } = recordingFetch();
    const client = createClient({ fetch });
    await client.filesGet({ fileId: "1AbC-_.~" });
    expect(calls[0]?.url.pathname).toBe("/drive/v3/files/1AbC-_.~");
    await expect(client.filesGet({ fileId: "" })).rejects.toThrow("Missing required path parameter");
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__/constructor keys in query parameters and bodies", async () => {
    const { fetch, calls } = recordingFetch();
    const client = createClient({ fetch });
    const pollutedQuery = JSON.parse('{"__proto__":"x"}') as object;
    await expect(client.request("GET", "/files", { query: pollutedQuery })).rejects.toThrow(
      "Prototype pollution attempt"
    );
    await expect(client.request("POST", "/files", { body: pollutedObject() })).rejects.toThrow(
      "Prototype pollution key rejected"
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("assertSafeJson rejects pollution keys and excessive depth", () => {
    expect(() => assertSafeJson(pollutedObject())).toThrow("Prototype pollution key rejected");
    expect(() => assertSafeJson({ constructor: { prototype: { x: 1 } } })).toThrow(
      "Prototype pollution key rejected"
    );
    expect(() => assertSafeJson(nested(MAX_JSON_DEPTH + 5))).toThrow("nested too deeply");
    expect(() => assertSafeJson({ ok: [1, "two", { three: true }] })).not.toThrow();
  });

  test("MCP body schema rejects polluted and over-nested payloads", () => {
    const tools = createMcpTools(createClient({ fetch: recordingFetch().fetch }));
    const createTool = tools.find((tool) => tool.operationId === "drive.files.create");
    if (!createTool) {
      throw new Error("drive.files.create tool missing");
    }
    expect(createTool.inputSchema.safeParse({ body: pollutedObject() }).success).toBe(false);
    expect(createTool.inputSchema.safeParse({ body: nested(MAX_JSON_DEPTH + 5) }).success).toBe(false);
    expect(createTool.inputSchema.safeParse({ body: ["not", "an", "object"] }).success).toBe(false);
    expect(createTool.inputSchema.safeParse({ body: "raw-string" }).success).toBe(false);
    expect(
      createTool.inputSchema.safeParse({ body: { name: "clean", parents: ["p1"] } }).success
    ).toBe(true);
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF in custom headers, bearer tokens and query values", async () => {
    const { fetch, calls } = recordingFetch();
    const headerClient = new DriveClient({ fetch, headers: { "X-Evil": "a\r\nSet-Cookie: x=y" } });
    await expect(headerClient.aboutGet()).rejects.toThrow("Invalid CRLF sequence");

    const tokenClient = new DriveClient({ fetch, accessToken: "token\r\nX-Injected: 1" });
    await expect(tokenClient.aboutGet()).rejects.toThrow("Invalid CRLF sequence");

    const queryClient = createClient({ fetch });
    await expect(queryClient.filesList({ q: "a\nb" })).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas reject control characters in path and query parameters", () => {
    const tools = createMcpTools(createClient({ fetch: recordingFetch().fetch }));
    const getTool = tools.find((tool) => tool.operationId === "drive.files.get");
    if (!getTool) {
      throw new Error("drive.files.get tool missing");
    }
    expect(getTool.inputSchema.safeParse({ fileId: "f1\r\nX: y" }).success).toBe(false);
    expect(getTool.inputSchema.safeParse({ fileId: "f1\u0000" }).success).toBe(false);
    expect(getTool.inputSchema.safeParse({ fileId: "f1" }).success).toBe(true);
  });
});

describe("red-team: ReDoS and oversized payloads", () => {
  test("oversized strings are rejected in bounded time", () => {
    const started = Date.now();
    const tools = createMcpTools(createClient({ fetch: recordingFetch().fetch }));
    const getTool = tools.find((tool) => tool.operationId === "drive.files.get");
    if (!getTool) {
      throw new Error("drive.files.get tool missing");
    }
    const bomb = "a".repeat(200_000);
    expect(getTool.inputSchema.safeParse({ fileId: bomb }).success).toBe(false);
    expect(getTool.inputSchema.safeParse({ fileId: "a".repeat(MAX_VALUE_LENGTH + 1) }).success).toBe(
      false
    );
    expect(getTool.inputSchema.safeParse({ fileId: "a".repeat(MAX_VALUE_LENGTH) }).success).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("numeric bounds stop resource-exhaustion page sizes", () => {
    const tools = createMcpTools(createClient({ fetch: recordingFetch().fetch }));
    const listTool = tools.find((tool) => tool.operationId === "drive.files.list");
    if (!listTool) {
      throw new Error("drive.files.list tool missing");
    }
    expect(listTool.inputSchema.safeParse({ pageSize: 1_000_000_000 }).success).toBe(false);
    expect(listTool.inputSchema.safeParse({ pageSize: -1 }).success).toBe(false);
    expect(listTool.inputSchema.safeParse({ pageSize: 100 }).success).toBe(true);
  });
});

describe("red-team: auth token leakage and OAuth races", () => {
  test("redactSecrets strips bearer, oauth and api-key material", () => {
    const message =
      "Authorization: Bearer ya29.a0AfH6SMBsecret?access_token=1//0gSecretKey&key=AIzaSySecret";
    const redacted = redactSecrets(message);
    expect(redacted).not.toContain("ya29.a0AfH6SMBsecret");
    expect(redacted).not.toContain("1//0gSecretKey");
    expect(redacted).not.toContain("AIzaSySecret");
    expect(redacted).toContain("[redacted]");
  });

  test("MCP error results never echo credentials", async () => {
    const leakyFetch: FetchLike = async () => {
      throw new Error("token exchange failed for Bearer ya29.super-secret-token");
    };
    const server = createMcpServer(new DriveClient({ fetch: leakyFetch, maxRetries: 0 }));
    const result = await server.callTool("drive_files_get", { fileId: "f1" });
    const text = result.content[0]?.text ?? "";
    expect(result.isError).toBe(true);
    expect(text).not.toContain("ya29.super-secret-token");
    expect(text).toContain("[redacted]");
  });

  test("concurrent requests never cross-leak credentials or paths", async () => {
    const seen: { authorization: string | null; path: string }[] = [];
    const fetchImpl: FetchLike = async (input, init) => {
      await new Promise((resolve) => setTimeout(resolve, Math.random() * 5));
      const url = new URL(input instanceof Request ? input.url : String(input));
      seen.push({
        authorization: new Headers(init?.headers).get("Authorization"),
        path: url.pathname,
      });
      return json({ id: url.pathname });
    };
    const client = new DriveClient({ fetch: fetchImpl, accessToken: "shared-token" });
    const ids = Array.from({ length: 25 }, (_value, index) => `file-${index}`);
    const results = await Promise.all(ids.map((fileId) => client.filesGet({ fileId })));
    expect(seen).toHaveLength(ids.length);
    expect(seen.every((entry) => entry.authorization === "Bearer shared-token")).toBe(true);
    expect(new Set(seen.map((entry) => entry.path)).size).toBe(ids.length);
    expect(results).toHaveLength(ids.length);
  });

  test("aborted signals stop in-flight work without retrying", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async (_input, init) => {
      calls += 1;
      const signal = init?.signal;
      await new Promise((resolve, reject) => {
        const timer = setTimeout(resolve, 50);
        signal?.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new Error("aborted"));
        });
      });
      return json({ ok: true });
    };
    const client = new DriveClient({ fetch: fetchImpl, maxRetries: 3, baseDelayMs: 1 });
    const controller = new AbortController();
    const pending = client.aboutGet({}, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
    expect(calls).toBe(1);
  });

  test("ApiError keeps status and body without exposing the request token", async () => {
    const fetchImpl: FetchLike = async () => json({ error: "unauthorized" }, 401);
    const client = new DriveClient({ fetch: fetchImpl, accessToken: "secret-token", maxRetries: 0 });
    const error = await client.aboutGet().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.message).not.toContain("secret-token");
    }
  });
});
