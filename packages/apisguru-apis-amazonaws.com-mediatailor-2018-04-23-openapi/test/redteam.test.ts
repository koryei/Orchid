import { describe, expect, test } from "bun:test";
import { OrchidClient, SecurityError, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

describe("redteam: SSRF and origin override", () => {
  test("rejects a base URL carrying embedded credentials", () => {
    expect(() => new OrchidClient({ baseUrl: "https://evil.test@api.mediatailor.us-east-1.amazonaws.com" })).toThrow(
      SecurityError
    );
  });

  test("rejects a base URL with a whitespace-smuggled second origin", () => {
    expect(
      () => new OrchidClient({ baseUrl: "https://api.mediatailor.us-east-1.amazonaws.com https://evil.test" })
    ).toThrow(SecurityError);
  });

  test("keeps path parameters on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://api.mediatailor.us-east-1.amazonaws.com" });
    const url = client.buildUrl("/channel/{ChannelName}", { ChannelName: "//evil.test/steal" });
    expect(url.origin).toBe("https://api.mediatailor.us-east-1.amazonaws.com");
    expect(url.host).toBe("api.mediatailor.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/channel/%2F%2Fevil.test%2Fsteal");
  });
});

describe("redteam: path traversal", () => {
  const refused = ["../../admin", "..%2f..%2fadmin", "a\\..\\b", "chan\r\nX-Injected: 1"];

  test("every traversal payload is refused before the network", () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    for (const payload of refused) {
      expect(() => client.buildUrl("/channel/{ChannelName}", { ChannelName: payload })).toThrow(SecurityError);
    }
    expect(calls).toHaveLength(0);
  });

  test("percent-encoded traversal is neutralised into one encoded segment", () => {
    const client = new OrchidClient({});
    const url = client.buildUrl("/channel/{ChannelName}/policy", { ChannelName: "%2e%2e%2f%2e%2e%2fsecret" });
    expect(url.pathname).toBe("/channel/%252e%252e%252f%252e%252e%252fsecret/policy");
    expect(url.pathname.split("/").filter(Boolean)).toHaveLength(3);
    expect(url.pathname.includes("..")).toBe(false);
  });

  test("MCP name schema refuses traversal and CRLF values", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch().fetch }));
    const tool = tools.find((entry) => entry.name === "describe_channel");
    if (!tool) {
      throw new Error("describe_channel tool missing");
    }
    expect(tool.inputSchema.safeParse({ ChannelName: "../admin" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ChannelName: "chan\r\nX-Injected: 1" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ChannelName: "chan-1" }).success).toBe(true);
  });
});

const POLLUTION = JSON.parse('{"__proto__":{"polluted":true},"safe":1}') as Record<string, unknown>;
const CONSTRUCTOR_POLLUTION = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<string, unknown>;

describe("redteam: prototype pollution", () => {
  test("SDK refuses __proto__ and constructor.prototype bodies", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    await expect(client.createChannel("chan-1", POLLUTION)).rejects.toThrow(SecurityError);
    await expect(client.putPlaybackConfiguration(CONSTRUCTOR_POLLUTION)).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("SDK refuses prototype-polluting query keys", () => {
    const client = new OrchidClient({});
    const query = JSON.parse('{"__proto__":{"x":1}}') as Record<string, never>;
    expect(() => client.buildUrl("/channels", {}, query)).toThrow(SecurityError);
  });

  test("MCP body schema neutralises polluted payloads", async () => {
    const { fetch, calls } = mockFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("put_playback_configuration", { body: POLLUTION });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Forbidden JSON key");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("auth header carrying CRLF is refused before the request", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, auth: "AWS4-HMAC-SHA256 Credential=abc\r\nX-Evil: 1" });
    await expect(client.listChannels()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("custom header values carrying CRLF are refused", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    await expect(client.listChannels()).resolves.toBeDefined();
    await expect(client.call("GET", "/channels", { headers: { "X-Trace": "ok\r\nX-Evil: 1" } })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(1);
    expect(calls[0]?.headers.get("X-Evil")).toBeNull();
  });

  test("constructor rejects a header map with CRLF at build time", () => {
    expect(() => new OrchidClient({ headers: { "X-Trace": "a\r\nb" } })).toThrow(SecurityError);
  });

  test("query values carrying CRLF are refused", () => {
    const client = new OrchidClient({});
    expect(() => client.buildUrl("/channels", {}, { nextToken: "tok\r\nX-Evil: 1" })).toThrow(SecurityError);
  });
});

describe("redteam: ReDoS and payload limits", () => {
  test("deeply nested JSON bodies are refused quickly", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    let nested: unknown = { leaf: true };
    for (let i = 0; i < 200; i += 1) {
      nested = { child: nested };
    }
    const started = Date.now();
    await expect(client.putPlaybackConfiguration(nested as Record<string, unknown>)).rejects.toThrow(
      "maximum nesting depth"
    );
    expect(Date.now() - started).toBeLessThan(1000);
    expect(calls).toHaveLength(0);
  });

  test("oversized name input is rejected in linear time", () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch().fetch }));
    const tool = tools.find((entry) => entry.name === "describe_channel");
    if (!tool) {
      throw new Error("describe_channel tool missing");
    }
    const pathological = "a".repeat(200_000) + "!";
    const started = Date.now();
    expect(tool.inputSchema.safeParse({ ChannelName: pathological }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("cyclic bodies are refused", async () => {
    const { fetch } = mockFetch();
    const client = new OrchidClient({ fetch });
    const cyclic: Record<string, unknown> = { name: "loop" };
    cyclic.self = cyclic;
    await expect(client.putPlaybackConfiguration(cyclic)).rejects.toThrow("Cyclic JSON payload rejected");
  });
});

describe("redteam: token leakage and OAuth refresh race", () => {
  test("network error messages never contain the token", async () => {
    const token = "supersecretbearertokenvalue1234567890";
    const failing: FetchLike = async () => {
      throw new Error(`connect ECONNREFUSED while sending Authorization: Bearer ${token}`);
    };
    const client = new OrchidClient({ fetch: failing, maxRetries: 0, auth: `Bearer ${token}` });
    const error = await client.listChannels().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(token);
    expect(message).toContain("[redacted]");
  });

  test("MCP tool errors never contain the token", async () => {
    const token = "supersecretbearertokenvalue1234567890";
    const failing: FetchLike = async () => {
      throw new Error(`upstream rejected token=${token}`);
    };
    const server = createMcpServer(new OrchidClient({ fetch: failing, maxRetries: 0 }));
    const result = await server.callTool("list_channels", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(token);
  });

  test("concurrent requests share one in-flight token refresh", async () => {
    const { fetch, calls } = mockFetch();
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      auth: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `AWS4-HMAC-SHA256 Credential=key${refreshes}`;
      },
    });
    const results = await Promise.all([
      client.listChannels(),
      client.listSourceLocations(),
      client.listPlaybackConfigurations(),
    ]);
    expect(results).toHaveLength(3);
    expect(calls).toHaveLength(3);
    expect(refreshes).toBe(1);
    const authHeaders = new Set(calls.map((call) => call.headers.get("Authorization")));
    expect(authHeaders.size).toBe(1);
    expect(authHeaders.has("AWS4-HMAC-SHA256 Credential=key1")).toBe(true);
  });
});
