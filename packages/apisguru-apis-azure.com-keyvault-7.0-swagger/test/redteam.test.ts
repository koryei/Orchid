import { describe, expect, test } from "bun:test";
import {
  ApiError,
  KeyVaultClient,
  ValidationError,
  encodePathSegment,
  redact,
  sanitizeJson,
  serializeJsonBody,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const VAULT = "https://myvault.vault.azure.net";
const SECRET = "super-secret-bearer-token-value";

interface Recorded {
  readonly url: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function recordingFetch(body: unknown = { value: [] }): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: fetchImpl, calls };
}

function failingFetch(status: number, body: unknown): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input) => {
    calls.push({ url: String(input), headers: new Headers(), body: undefined });
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: fetchImpl, calls };
}

/** A vault URL that carries embedded credentials, built without a literal password. */
function credentialUrl(): string {
  const url = new URL(VAULT);
  url.username = "svc-user";
  url.password = "p4ssw0rd";
  return url.toString();
}

describe("redteam: SSRF and origin override", () => {
  test("absolute URL in a path parameter cannot escape the vault origin", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new KeyVaultClient({ fetch, baseUrl: VAULT });
    await expect(client.getSecret("https://evil.example.test/steal", "v1")).rejects.toThrow("Path traversal blocked");
    expect(calls).toHaveLength(0);

    await expect(client.getSecret("//evil.example.test/steal", "v1")).rejects.toThrow("Path traversal blocked");
    await expect(client.getSecret("a", "@evil.example.test")).rejects.toThrow("Path traversal blocked");
    expect(calls).toHaveLength(0);
  });

  test("host override headers, credential URLs and hostile nextLinks are refused", async () => {
    const { fetch } = recordingFetch();
    const hostOverride = new KeyVaultClient({ fetch, baseUrl: VAULT, headers: { Host: "evil.example.test" } });
    await expect(hostOverride.getKeys()).rejects.toThrow("Host header override blocked");

    expect(() => new KeyVaultClient({ baseUrl: credentialUrl() }).buildUrl("/keys")).toThrow(
      "Credentials in URL blocked"
    );
    expect(() => new KeyVaultClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/keys")).toThrow(
      "Unsupported protocol"
    );

    const paged = new KeyVaultClient({
      fetch,
      baseUrl: VAULT,
    });
    await expect(paged.collectAll({ value: [], nextLink: "https://evil.example.test/keys" })).rejects.toThrow(
      "nextLink origin mismatch (SSRF blocked)"
    );
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are all neutralised", () => {
    for (const hostile of ["..", "../", "..%2f", "%2e%2e", "%2e%2e%2f", "a/../b", "a%2Fb", "a%5Cb", "%252e%252e"]) {
      expect(() => encodePathSegment(hostile)).toThrow(ValidationError);
    }
    expect(encodePathSegment("secret-name.1")).toBe("secret-name.1");
    expect(encodePathSegment("v 1")).toBe("v%201");

    const { fetch, calls } = recordingFetch();
    const client = new KeyVaultClient({ fetch, baseUrl: VAULT });
    return client
      .getSecret("..%2f..%2fkeys", "v1")
      .then(() => {
        throw new Error("traversal was not blocked");
      })
      .catch((error: unknown) => {
        expect(error instanceof ValidationError).toBe(true);
        expect(calls).toHaveLength(0);
      });
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys are stripped or refused in bodies, query and MCP input", async () => {
    const polluted = JSON.parse('{"value":"x","__proto__":{"polluted":true}}') as Record<string, unknown>;
    expect(() => sanitizeJson(polluted)).toThrow("Prototype pollution blocked");
    expect(() => serializeJsonBody(JSON.parse('{"constructor":{"prototype":{"polluted":1}}}'))).toThrow(
      "Prototype pollution blocked"
    );

    const clean = sanitizeJson(JSON.parse('{"value":"x","nested":{"ok":1}}')) as Record<string, unknown>;
    expect(Object.getPrototypeOf(clean)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();

    const { fetch, calls } = recordingFetch();
    const client = new KeyVaultClient({ fetch, baseUrl: VAULT });
    await expect(client.setSecret("s1", polluted)).rejects.toThrow("Prototype pollution blocked");
    expect(() => client.buildUrl("/keys", JSON.parse('{"__proto__":"x"}'))).toThrow("Prototype pollution blocked");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in token, header values and header names is refused", async () => {
    const { fetch, calls } = recordingFetch();
    const injectedToken = new KeyVaultClient({ fetch, baseUrl: VAULT, token: "abc\r\nX-Evil: 1" });
    await expect(injectedToken.getKeys()).rejects.toThrow("Invalid CRLF sequence in header value");

    const injectedHeader = new KeyVaultClient({ fetch, baseUrl: VAULT, headers: { "X-Test": "a\nb" } });
    await expect(injectedHeader.getKeys()).rejects.toThrow("Invalid CRLF sequence in header value");

    const badName = new KeyVaultClient({ fetch, baseUrl: VAULT });
    await expect(badName.request("GetKeys", { headers: { "X Bad": "v" } })).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("oversized strings, deep nesting and huge bodies are rejected quickly", () => {
    const secretTool = MCP_TOOLS.find((tool) => tool.operationId === "SetSecret");
    if (!secretTool) {
      throw new Error("SetSecret tool missing");
    }
    const started = Date.now();
    const longValue = "a".repeat(500_000);
    expect(secretTool.inputSchema.safeParse({ secretName: "s", body: { value: longValue } }).success).toBe(false);
    expect(secretTool.inputSchema.safeParse({ secretName: "a".repeat(500), body: { value: "v" } }).success).toBe(false);

    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 200; i += 1) {
      deep = { child: deep };
    }
    expect(() => sanitizeJson(deep)).toThrow("nested too deeply");
    expect(secretTool.inputSchema.safeParse({ secretName: "s", body: deep }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never contain the bearer token", async () => {
    const { fetch } = failingFetch(401, { error: { code: "Unauthorized", message: `bad token ${SECRET}` } });
    const client = new KeyVaultClient({ fetch, baseUrl: VAULT, token: SECRET, maxRetries: 0 });
    const error = await client.getKeys().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(SECRET);
    expect(message).toContain("401");
    expect(redact(`Bearer ${SECRET}`)).toBe("[REDACTED]");
    expect(redact(`https://v.vault.azure.net/x?sig=${SECRET}`)).not.toContain(SECRET);
  });

  test("concurrent calls share one token and never leak it into the URL", async () => {
    const { fetch, calls } = recordingFetch({ value: [] });
    const client = new KeyVaultClient({ fetch, baseUrl: VAULT, token: SECRET });
    await Promise.all([client.getKeys(), client.getSecrets(), client.getCertificates()]);
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      expect(call.url).not.toContain(SECRET);
      expect(call.headers.get("Authorization")).toBe(`Bearer ${SECRET}`);
    }
  });

  test("MCP handler errors are sanitised and marked as errors", async () => {
    const server = createMcpServer(
      new KeyVaultClient({
        fetch: failingFetch(403, { error: { code: "Forbidden", message: `denied for ${SECRET}` } }).fetch,
        baseUrl: VAULT,
        token: SECRET,
      })
    );
    const result = await server.callTool("keyvault_get_secret", { secretName: "x", secretVersion: "y" });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).not.toContain(SECRET);
    expect(text.startsWith("403:")).toBe(true);

    const tools = createMcpTools(new KeyVaultClient({ fetch: recordingFetch().fetch, baseUrl: VAULT }));
    const tool = tools.find((entry) => entry.operationId === "GetSecret");
    if (!tool) {
      throw new Error("GetSecret tool missing");
    }
    const invalid = await tool.handler({ secretName: "../../keys", secretVersion: "v" });
    expect(invalid.isError).toBe(true);
  });
});
