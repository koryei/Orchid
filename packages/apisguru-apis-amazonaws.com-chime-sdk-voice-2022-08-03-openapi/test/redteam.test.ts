import { describe, expect, test } from "bun:test";
import { ApiError, ChimeVoiceClient, createClient, type FetchLike } from "../src/client";
import { createHardenedMcpServer } from "../src/mcp-guard";
import { MCP_TOOLS } from "../src/mcp";
import { SingleFlight, assertSafePayload, redactText, redactValue } from "../src/security";

const voiceConnectorId = "abcdef12-3456-7890-abcd-ef1234567890";

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined) => Response
): { fetch: FetchLike; urls: string[] } {
  const urls: string[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    urls.push(url.toString());
    return handler(url, init);
  };
  return { fetch: fetchImpl, urls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("SSRF and origin override", () => {
  test("dot segments cannot escape the configured base path", () => {
    const client = new ChimeVoiceClient({ baseUrl: "https://example.test/api/" });
    expect(() => client.buildUrl("/%2e%2e/admin")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("/../admin")).toThrow("Invalid request path");
    expect(client.buildUrl("/tags").pathname).toBe("/api/tags");
  });

  test("absolute and backslash targets are rejected before fetch", async () => {
    const { fetch, urls } = mockFetch(() => json({}));
    const client = new ChimeVoiceClient({ fetch, maxRetries: 0 });
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("Invalid request path");
    expect(() => client.buildUrl("/\\evil.example/steal")).toThrow("Invalid request path");
    await expect(client.getVoiceConnector({ voiceConnectorId: "..\\..\\etc" })).rejects.toThrow(
      "Invalid path parameter"
    );
    expect(urls).toHaveLength(0);
  });
});

describe("Path traversal in path parameters", () => {
  test("literal and encoded traversal sequences are refused", async () => {
    const { fetch, urls } = mockFetch(() => json({}));
    const client = new ChimeVoiceClient({ fetch, maxRetries: 0 });
    await expect(client.getVoiceConnector({ voiceConnectorId: "../../admin" })).rejects.toThrow(
      "Invalid path parameter"
    );
    await expect(client.getVoiceConnector({ voiceConnectorId: "..%2f..%2fadmin" })).rejects.toThrow(
      "Invalid path parameter"
    );
    await expect(client.getVoiceConnector({ voiceConnectorId: "%2e%2e/secret" })).rejects.toThrow(
      "Invalid path parameter"
    );
    expect(urls).toHaveLength(0);
  });

  test("ordinary values are still encoded as one segment", async () => {
    const { fetch, urls } = mockFetch(() => json({ VoiceConnector: { Name: "ok" } }));
    const client = new ChimeVoiceClient({ fetch });
    await client.getVoiceConnector({ voiceConnectorId: "a b/c" });
    expect(new URL(urls[0] ?? "").pathname).toBe("/voice-connectors/a%20b%2Fc");
  });
});

describe("Prototype pollution", () => {
  test("__proto__ and constructor keys are rejected in request bodies", async () => {
    const { fetch, urls } = mockFetch(() => json({}));
    const client = new ChimeVoiceClient({ fetch, maxRetries: 0 });
    const protoPayload = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expect(client.createVoiceConnector(protoPayload as never)).rejects.toThrow("Unsafe object key");
    const ctorPayload = JSON.parse('{"Name":"x","constructor":{"prototype":{"y":1}}}') as Record<string, unknown>;
    await expect(client.createVoiceConnector(ctorPayload as never)).rejects.toThrow("Unsafe object key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(urls).toHaveLength(0);
  });

  test("assertSafePayload rejects nested polluting keys", () => {
    const nested = JSON.parse('{"a":[{"prototype":{"x":1}}]}') as unknown;
    expect(() => assertSafePayload(nested)).toThrow("Unsafe object key");
    expect(() => assertSafePayload({ ok: "value" })).not.toThrow();
  });
});

describe("CRLF and header injection", () => {
  test("header values and names reject CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const injectedValue = new ChimeVoiceClient({ fetch, headers: { "X-Test": "a\r\nX-Evil: 1" } });
    await expect(injectedValue.listVoiceConnectors()).rejects.toThrow("Invalid CRLF sequence in header value");
    const injectedName = new ChimeVoiceClient({ fetch, headers: { "X-Test\r\nX-Evil": "1" } });
    await expect(injectedName.listVoiceConnectors()).rejects.toThrow("Invalid header name");
  });

  test("query values reject CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new ChimeVoiceClient({ fetch, maxRetries: 0 });
    await expect(client.listTagsForResource({ arn: "arn:aws:chime:x\r\nHost: evil" })).rejects.toThrow(
      "Invalid query parameter"
    );
  });
});

describe("Oversized and deeply nested input (ReDoS/DoS)", () => {
  test("deep nesting is refused by the MCP guard before Zod runs", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createHardenedMcpServer(new ChimeVoiceClient({ fetch }));
    let deep: Record<string, unknown> = { value: "leaf" };
    for (let i = 0; i < 40; i += 1) {
      deep = { child: deep };
    }
    const result = await server.callTool("get_voice_connector", deep);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Input exceeds maximum depth");
  });

  test("oversized payloads are refused on both the MCP and SDK paths", async () => {
    const { fetch, urls } = mockFetch(() => json({}));
    const server = createHardenedMcpServer(new ChimeVoiceClient({ fetch }));
    const huge = "a".repeat(300_000);
    const toolResult = await server.callTool("get_voice_connector", { voiceConnectorId: huge });
    expect(toolResult.isError).toBe(true);
    expect(toolResult.content[0]?.text).toBe("Input exceeds maximum size");
    const client = new ChimeVoiceClient({ fetch, maxRetries: 0 });
    await expect(client.createVoiceConnector({ Name: huge, RequireEncryption: false })).rejects.toThrow(
      "Input exceeds maximum size"
    );
    expect(urls).toHaveLength(0);
  });
});

describe("Token leakage and refresh races", () => {
  test("ApiError redacts bearer tokens from the message and the body", async () => {
    const { fetch } = mockFetch(() =>
      json({ message: "denied for Bearer sk-live-abc123", token: "sk-live-abc123" }, 403)
    );
    const client = new ChimeVoiceClient({ fetch, maxRetries: 0 });
    const error = await client.getVoiceConnector({ voiceConnectorId }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain("sk-live-abc123");
      expect(JSON.stringify(error.body)).not.toContain("sk-live-abc123");
      expect(JSON.stringify(error.body)).toContain("[REDACTED]");
    }
  });

  test("concurrent refreshes collapse into a single token request", async () => {
    let calls = 0;
    const client = createClient({
      refreshToken: async () => {
        calls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${calls}`;
      },
    });
    const tokens = await Promise.all([
      client.refreshAccessToken(),
      client.refreshAccessToken(),
      client.refreshAccessToken(),
      client.refreshAccessToken(),
    ]);
    expect(calls).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("SingleFlight releases the slot after a failure", async () => {
    let calls = 0;
    const flight = new SingleFlight<string>();
    const failing = flight.run(async () => {
      calls += 1;
      throw new Error("refresh failed");
    });
    await expect(failing).rejects.toThrow("refresh failed");
    const retried = await flight.run(async () => {
      calls += 1;
      return "ok";
    });
    expect(retried).toBe("ok");
    expect(calls).toBe(2);
  });

  test("redaction helpers mask secrets without dropping safe fields", () => {
    expect(redactText("Authorization: Bearer abc.def.ghi")).toBe("Authorization: Bearer [REDACTED]");
    expect(redactText("https://x.test/cb?access_token=secret&ok=1")).toBe(
      "https://x.test/cb?access_token=[REDACTED]&ok=1"
    );
    const value = redactValue({ Password: "p", Name: "n", nested: { token: "t" } }) as Record<string, unknown>;
    expect(value.Password).toBe("[REDACTED]");
    expect(value.Name).toBe("n");
    expect((value.nested as Record<string, unknown>).token).toBe("[REDACTED]");
  });
});

describe("MCP schema hardening", () => {
  test("prototype-polluted tool input is refused before the handler runs", async () => {
    const { fetch, urls } = mockFetch(() => json({}));
    const server = createHardenedMcpServer(new ChimeVoiceClient({ fetch }));
    const polluted = JSON.parse(
      '{"voiceConnectorId":"abcdef12-3456-7890-abcd-ef1234567890","__proto__":{"isAdmin":true}}'
    ) as unknown;
    const result = await server.callTool("get_voice_connector", polluted);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unsafe object key: __proto__");
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
    expect(urls).toHaveLength(0);
  });

  test("traversal in a tool path parameter never reaches fetch", async () => {
    const { fetch, urls } = mockFetch(() => json({}));
    const server = createHardenedMcpServer(new ChimeVoiceClient({ fetch }));
    const result = await server.callTool("get_voice_connector", { voiceConnectorId: "../../admin" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid path parameter");
    expect(urls).toHaveLength(0);
  });

  test("CRLF in a tool query parameter is refused", async () => {
    const { fetch, urls } = mockFetch(() => json({}));
    const server = createHardenedMcpServer(new ChimeVoiceClient({ fetch }));
    const result = await server.callTool("list_phone_numbers", { nextToken: "abc\r\nHost: evil" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid query parameter");
    expect(urls).toHaveLength(0);
  });

  test("oversized values are rejected by bounded schemas without backtracking", () => {
    const arnTool = MCP_TOOLS.find((tool) => tool.name === "list_tags_for_resource");
    const nameTool = MCP_TOOLS.find((tool) => tool.name === "create_voice_connector");
    if (!arnTool || !nameTool) {
      throw new Error("MCP tools missing");
    }
    const started = Date.now();
    expect(arnTool.inputSchema.safeParse({ arn: `arn:${"a:".repeat(200_000)}` }).success).toBe(false);
    expect(nameTool.inputSchema.safeParse({ Name: "a".repeat(200_000), RequireEncryption: true }).success).toBe(false);
    expect(nameTool.inputSchema.safeParse({ Name: "connector", RequireEncryption: true }).success).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("tool output and errors never echo a bearer token", async () => {
    const { fetch } = mockFetch(() => json({ AccessToken: "sk-live-xyz789", message: "bad Bearer sk-live-xyz789" }, 401));
    const server = createHardenedMcpServer(new ChimeVoiceClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("get_voice_connector", { voiceConnectorId });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain("sk-live-xyz789");
    const redacted = JSON.stringify(redactValue({ AccessToken: "sk-live-xyz789" }));
    expect(redacted).not.toContain("sk-live-xyz789");
    expect(redacted).toContain("[REDACTED]");
  });
});

describe("SDK payload budgets", () => {
  test("excessive nesting in a body is refused", async () => {
    const { fetch, urls } = mockFetch(() => json({}));
    const client = new ChimeVoiceClient({ fetch, maxRetries: 0 });
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 20; i += 1) {
      deep = { child: deep };
    }
    await expect(
      client.putVoiceConnectorLoggingConfiguration({ voiceConnectorId, LoggingConfiguration: deep })
    ).rejects.toThrow("Input exceeds maximum depth");
    expect(urls).toHaveLength(0);
  });

  test("excessive node count in a body is refused", async () => {
    const { fetch, urls } = mockFetch(() => json({}));
    const client = new ChimeVoiceClient({ fetch, maxRetries: 0 });
    const many = Array.from({ length: 6_000 }, (_, index) => `n-${index}`);
    await expect(client.deleteVoiceConnectorTerminationCredentials({ voiceConnectorId, Usernames: many }))
      .rejects.toThrow("Input exceeds maximum size");
    expect(urls).toHaveLength(0);
  });

  test("a refresh failure is not cached for later callers", async () => {
    let attempts = 0;
    const client = createClient({
      refreshToken: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh rejected");
        }
        return "fresh-token";
      },
    });
    const first = client.refreshAccessToken();
    const second = client.refreshAccessToken();
    await expect(first).rejects.toThrow("refresh rejected");
    await expect(second).rejects.toThrow("refresh rejected");
    await expect(client.refreshAccessToken()).resolves.toBe("fresh-token");
    expect(attempts).toBe(2);
  });
});
