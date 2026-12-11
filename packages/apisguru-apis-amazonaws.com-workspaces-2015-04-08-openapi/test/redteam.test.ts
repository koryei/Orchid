import { describe, expect, test } from "bun:test";
import {
  WorkspacesClient,
  createClient,
  type CreateTagsRequest,
  type JsonObject,
  type ModifyWorkspacePropertiesRequest,
} from "../src/client";
import { callTool, findTool } from "../src/mcp";
import { SingleFlightCredentials, createAuthorizedFetch, type Credentials } from "../src/auth";
import { REDACTED, sanitizeText } from "../src/sanitize";

const BASE = "https://workspaces.us-east-1.amazonaws.com";
const TOKEN = "AKIAIOSFODNN7EXAMPLE";

interface Recorded {
  url: string;
  target: string | null;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  responder: (call: Recorded) => Response = () => new Response("{}", { status: 200 })
): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: Recorded = {
      url,
      target: new Headers(init?.headers).get("X-Amz-Target"),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function hostile(payload: string): JsonObject {
  return JSON.parse(payload) as JsonObject;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses protocol-relative, backslash and credential-bearing base URLs", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/%5cevil.example.com/x")).toThrow(/foreign origin/);
    expect(() => createClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/")).toThrow(/foreign origin/);
    expect(() =>
      createClient({ baseUrl: `https://user:${TOKEN}@workspaces.us-east-1.amazonaws.com` }).buildUrl("/")
    ).toThrow(/credentials in base URL/);
  });

  test("refuses operation ids that traverse out of the service namespace", async () => {
    const { fetch, calls } = mockFetch();
    const client = new WorkspacesClient({ fetch });
    await expect(client.invoke("../../evil")).rejects.toThrow(/path traversal/);
    await expect(client.invoke("%2e%2e%2fDescribeAccount")).rejects.toThrow(/path traversal/);
    await expect(client.invoke("DescribeAccount")).resolves.toEqual({});
    expect(calls).toHaveLength(1);
  });

  test("refuses unknown operations instead of dispatching an arbitrary target", async () => {
    const { fetch, calls } = mockFetch();
    const client = new WorkspacesClient({ fetch });
    await expect(client.invoke("DeleteEverything")).rejects.toThrow(/Unknown operation/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: header and query injection", () => {
  test("refuses CRLF in caller headers", async () => {
    const { fetch, calls } = mockFetch();
    const client = new WorkspacesClient({ fetch });
    await expect(
      client.describeAccount({}, { headers: { "X-Test": "a\r\nX-Amz-Target: WorkspacesService.DeleteTags" } })
    ).rejects.toThrow(/control characters/);
    await expect(client.describeAccount({}, { headers: { "X-Test\n": "a" } })).rejects.toThrow(/header name/);
    expect(calls).toHaveLength(0);
  });

  test("drops reserved headers so a caller cannot retarget an operation", async () => {
    const { fetch, calls } = mockFetch();
    const client = new WorkspacesClient({ fetch });
    await client.describeAccount({}, { headers: { "X-Amz-Target": "WorkspacesService.DeleteTags", "X-Custom": "ok" } });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.target).toBe("WorkspacesService.DescribeAccount");
    expect(calls[0]?.headers.get("X-Custom")).toBe("ok");
    expect(calls[0]?.url.startsWith(BASE)).toBe(true);
  });

  test("refuses CRLF and oversized values in query parameters", async () => {
    const { fetch, calls } = mockFetch();
    const client = new WorkspacesClient({ fetch });
    await expect(client.describeWorkspaces({ NextToken: "t1\r\nX-Evil: 1" })).rejects.toThrow(/control characters/);
    await expect(client.describeWorkspaces({ NextToken: "t".repeat(3000) })).rejects.toThrow(/longer than/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution and payload DoS", () => {
  test("refuses __proto__ payloads and leaves the prototype clean", async () => {
    const { fetch, calls } = mockFetch();
    const client = new WorkspacesClient({ fetch });
    const payload = hostile('{"ResourceId":"ws-1","__proto__":{"polluted":true}}') as unknown as CreateTagsRequest;
    await expect(client.createTags(payload)).rejects.toThrow(/prototype-polluting/);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  test("refuses constructor.prototype keys nested inside arrays", async () => {
    const { fetch, calls } = mockFetch();
    const client = new WorkspacesClient({ fetch });
    const payload = hostile(
      '{"ResourceId":"ws-1","Tags":[{"Key":"a","constructor":{"prototype":{"polluted":true}}}]}'
    ) as unknown as CreateTagsRequest;
    await expect(client.createTags(payload)).rejects.toThrow(/prototype-polluting/);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  test("refuses bodies nested deeper than the limit", async () => {
    const { fetch, calls } = mockFetch();
    const client = new WorkspacesClient({ fetch });
    let deep: unknown = { leaf: true };
    for (let i = 0; i < 80; i += 1) {
      deep = { nested: deep };
    }
    const payload = { WorkspaceId: "ws-1", WorkspaceProperties: deep } as unknown as ModifyWorkspacePropertiesRequest;
    await expect(client.modifyWorkspaceProperties(payload)).rejects.toThrow(/nested deeper/);
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas reject oversized strings and polluting payloads without blowing up", async () => {
    const tool = findTool("DescribeWorkspaces");
    expect(tool).toBeDefined();
    const started = performance.now();
    expect(tool?.inputSchema.safeParse({ NextToken: "t".repeat(200_000) }).success).toBe(false);
    expect(performance.now() - started).toBeLessThan(500);
    await expect(
      callTool(
        "ModifyWorkspaceProperties",
        hostile('{"WorkspaceId":"ws-1","WorkspaceProperties":{"__proto__":{"polluted":true}}}')
      )
    ).rejects.toThrow(/prototype-polluting/);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("refuses credentials carrying CRLF and never echoes the token", async () => {
    const provider = new SingleFlightCredentials(async () => ({
      accessKeyId: TOKEN,
      secretAccessKey: "secret",
      sessionToken: "tok\r\nX-Evil: 1",
    }));
    let caught: unknown;
    try {
      await provider.resolve();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    const message = (caught as Error).message;
    expect(message).toMatch(/control characters/);
    expect(message).not.toContain(TOKEN);
    expect(message).not.toContain("X-Evil");
  });

  test("redacts tokens from refresh failures and from error text", async () => {
    const provider = new SingleFlightCredentials(async () => {
      throw new Error(`refresh failed for ${TOKEN} with sessionToken=${TOKEN}`);
    });
    let caught: unknown;
    try {
      await provider.resolve();
    } catch (error) {
      caught = error;
    }
    const message = (caught as Error).message;
    expect(message).not.toContain(TOKEN);
    expect(message).toContain(REDACTED);
    expect(sanitizeText(`Authorization: Bearer ${TOKEN}`)).not.toContain(TOKEN);
  });

  test("concurrent 401s refresh exactly once and never replay a stale token", async () => {
    let refreshes = 0;
    let accepted = "tok-0";
    const provider = new SingleFlightCredentials(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      accepted = `tok-${refreshes}`;
      return { accessKeyId: "AKIA", secretAccessKey: "secret", sessionToken: accepted } as Credentials;
    });
    await provider.resolve();
    accepted = "tok-2";
    const before = refreshes;
    const seen: string[] = [];
    const baseFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const token = new Headers(init?.headers).get("X-Amz-Security-Token") ?? "";
      seen.push(token);
      return token === accepted ? new Response("{}", { status: 200 }) : new Response("{}", { status: 401 });
    }) as unknown as typeof globalThis.fetch;
    const authorized = createAuthorizedFetch(baseFetch, provider);

    const responses = await Promise.all(
      Array.from({ length: 25 }, () => authorized("https://example.invalid/", { method: "POST" }))
    );

    expect(responses.every((r) => r.status === 200)).toBe(true);
    expect(refreshes).toBe(before + 1);
    expect(seen.filter((token) => token === accepted).length).toBeGreaterThanOrEqual(25);
  });

  test("a hostile credential header name is refused before any request", async () => {
    const provider = new SingleFlightCredentials(async () => ({
      accessKeyId: "AKIA",
      secretAccessKey: "secret",
      sessionToken: "tok",
    }));
    let served = 0;
    const baseFetch = (async (): Promise<Response> => {
      served += 1;
      return new Response("{}", { status: 200 });
    }) as unknown as typeof globalThis.fetch;
    expect(() =>
      createAuthorizedFetch(baseFetch, provider, { credentialHeader: "X-Bad\r\nX-Evil" })
    ).toThrow(/header name/);
    expect(served).toBe(0);
  });
});
