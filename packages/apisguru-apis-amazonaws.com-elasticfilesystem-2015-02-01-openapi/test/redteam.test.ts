import { describe, expect, test } from "bun:test";
import { maskToken } from "../src/auth";
import { EfsApiError, EfsClient, createClient, type CreateFileSystemRequest } from "../src/client";
import {
  MAX_PAYLOAD_DEPTH,
  MAX_PAYLOAD_STRING,
  assertSafeHeader,
  fillPath,
  redactSecrets,
  type QueryParams,
} from "../src/http";
import { callTool, findTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function captureFetch(
  responder: (call: RecordedCall) => Response | Promise<Response>
): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("redteam: SSRF and origin override", () => {
  test("refuses protocol-relative and absolute foreign origins", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("https://evil.example.com/steal")).toThrow(/foreign origin/);
    expect(client.buildUrl("/2015-02-01/file-systems")).toStartWith(
      "https://elasticfilesystem.us-east-1.amazonaws.com/"
    );
  });

  test("region overrides cannot inject host or path segments", () => {
    expect(() => new EfsClient({ region: "us-east-1.evil.com/" })).toThrow(/Invalid AWS region/);
    expect(() => new EfsClient({ region: "us-east-1@evil.com" })).toThrow(/Invalid AWS region/);
    expect(() => new EfsClient({ region: "../metadata" })).toThrow(/Invalid AWS region/);
    const client = new EfsClient({ region: "us-west-2" });
    expect(new URL(client.buildUrl("/2015-02-01/file-systems")).host).toBe(
      "elasticfilesystem.us-west-2.amazonaws.com"
    );
  });

  test("refuses base URLs with embedded credentials or non-HTTP schemes", () => {
    expect(() => new EfsClient({ baseUrl: "https://user:pass@evil.example.com" })).toThrow(
      /credentials/
    );
    expect(() => new EfsClient({ baseUrl: "file:///etc/passwd" })).toThrow(/protocol/);
  });

  test("keeps the request on the configured origin for every path", () => {
    const client = createClient();
    for (const path of [
      "/2015-02-01/file-systems",
      "/2015-02-01/resource-tags/fs-01234567",
      "/2015-02-01/tags/fs-01234567/",
    ]) {
      expect(new URL(client.buildUrl(path)).origin).toBe(
        "https://elasticfilesystem.us-east-1.amazonaws.com"
      );
    }
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments, encoded separators and control characters", () => {
    const template = "/2015-02-01/file-systems/{FileSystemId}";
    const hostile = ["../admin", "..%2fadmin", "%2e%2e/secret", "fs-1\\..\\x", "fs-1\r\nHost: evil"];
    for (const value of hostile) {
      expect(() => fillPath(template, { FileSystemId: value })).toThrow(/Unsafe path parameter/);
    }
  });

  test("never issues a request for a traversing path parameter", async () => {
    const { fetch, calls } = captureFetch(() => json({}));
    const client = new EfsClient({ fetch });
    await expect(client.deleteFileSystem("../../iam")).rejects.toThrow(/Unsafe path parameter/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("drops prototype keys from query parameters", () => {
    const query = JSON.parse('{"__proto__":{"polluted":true},"MaxItems":5}') as QueryParams;
    const url = createClient().buildUrl("/2015-02-01/file-systems", query);
    expect(url).toContain("MaxItems=5");
    expect(url).not.toContain("polluted");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("refuses prototype keys in request bodies before any network call", async () => {
    const { fetch, calls } = captureFetch(() => json({}));
    const client = new EfsClient({ fetch });
    const body = JSON.parse(
      '{"CreationToken":"tok","__proto__":{"polluted":true}}'
    ) as CreateFileSystemRequest;
    await expect(client.createFileSystem(body)).rejects.toThrow(/Unsafe object key/);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP tool handlers refuse prototype-polluting input", async () => {
    const { fetch, calls } = captureFetch(() => json({}));
    const client = new EfsClient({ fetch });
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"FileSystemId":"fs-01234567"}');
    await expect(callTool("DeleteFileSystem", hostile, client)).rejects.toThrow(/Unsafe object key/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: header injection", () => {
  test("rejects CRLF in header names and values", async () => {
    expect(() => assertSafeHeader("X-Evil\r\nInjected", "v")).toThrow(/Invalid header name/);
    expect(() => assertSafeHeader("X-Evil", "a\r\nInjected: 1")).toThrow(/CRLF/);
    expect(() => new EfsClient({ headers: { "X-Bad": "a\r\nb" } })).toThrow(/CRLF/);

    const { fetch, calls } = captureFetch(() => json({}));
    const client = new EfsClient({ fetch });
    await expect(client.describeFileSystems({}, { headers: { "X-Evil": "a\nb" } })).rejects.toThrow(
      /CRLF/
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects credentials containing control characters", async () => {
    const { fetch } = captureFetch(() => json({}));
    const client = new EfsClient({ fetch, token: () => "abc\r\ndef" });
    await expect(client.describeFileSystems()).rejects.toThrow(/control characters/);
  });
});

describe("redteam: denial of service", () => {
  test("rejects deeply nested request bodies", async () => {
    const { fetch, calls } = captureFetch(() => json({}));
    const client = new EfsClient({ fetch });
    let nested: unknown = "leaf";
    for (let i = 0; i < MAX_PAYLOAD_DEPTH + 5; i += 1) {
      nested = { child: nested };
    }
    await expect(
      client.createFileSystem(nested as unknown as CreateFileSystemRequest)
    ).rejects.toThrow(/depth/);
    expect(calls).toHaveLength(0);
  });

  test("rejects oversized strings and node floods", async () => {
    const { fetch, calls } = captureFetch(() => json({}));
    const client = new EfsClient({ fetch });
    const huge = { CreationToken: "x".repeat(MAX_PAYLOAD_STRING + 1) };
    await expect(client.createFileSystem(huge as CreateFileSystemRequest)).rejects.toThrow(/length/);

    const wide = { CreationToken: "tok", Tags: new Array<unknown>(5000).fill("t") };
    await expect(
      client.createFileSystem(wide as unknown as CreateFileSystemRequest)
    ).rejects.toThrow(/node count/);
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas bound hostile values without touching the network", async () => {
    const tool = findTool("CreateFileSystem");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ CreationToken: "tok" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ CreationToken: "x".repeat(500) }).success).toBe(false);

    const { fetch, calls } = captureFetch(() => json({}));
    const client = new EfsClient({ fetch });
    let deep: unknown = "leaf";
    for (let i = 0; i < MAX_PAYLOAD_DEPTH + 5; i += 1) {
      deep = [deep];
    }
    await expect(callTool("CreateFileSystem", deep, client)).rejects.toThrow(/depth/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: credential handling", () => {
  test("coalesces concurrent token refreshes into one provider call", async () => {
    const secret = "s3cr3t-token-value";
    let refreshes = 0;
    const { fetch, calls } = captureFetch(() => json({}));
    const client = new EfsClient({
      fetch,
      token: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return secret;
      },
    });

    await Promise.all([
      client.describeFileSystems(),
      client.describeFileSystems(),
      client.describeFileSystems(),
    ]);

    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe(`Bearer ${secret}`);
    }
  });

  test("never leaks the token in error messages", async () => {
    const secret = "s3cr3t-token-value";
    const { fetch } = captureFetch(() => json({ message: `bad token ${secret}` }, 403));
    const client = new EfsClient({ fetch, maxRetries: 0, token: () => secret });

    let message = "";
    try {
      await client.describeFileSystems();
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toContain("403");
    expect(message).not.toContain(secret);
  });

  test("a 401 response invalidates the cached credential", async () => {
    const secret = "s3cr3t-token-value";
    let refreshes = 0;
    const { fetch } = captureFetch(() => new Response("denied", { status: 401 }));
    const client = new EfsClient({
      fetch,
      maxRetries: 0,
      token: async () => {
        refreshes += 1;
        return secret;
      },
    });

    await expect(client.describeFileSystems()).rejects.toBeInstanceOf(EfsApiError);
    await expect(client.describeFileSystems()).rejects.toBeInstanceOf(EfsApiError);
    expect(refreshes).toBe(2);
  });

  test("redacts bearer tokens and masks short credentials", () => {
    expect(redactSecrets("Authorization: Bearer abc.def")).toBe("Authorization: Bearer [REDACTED]");
    expect(redactSecrets("https://svc/?token=abc123&y=1")).not.toContain("abc123");
    expect(maskToken("short")).toBe("[REDACTED]");
    expect(maskToken("abcdefghijklmnop")).toBe("[REDACTED:mnop]");
  });
});
