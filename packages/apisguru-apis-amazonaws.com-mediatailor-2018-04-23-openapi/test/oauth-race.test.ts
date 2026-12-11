import { describe, expect, test } from "bun:test";
import { ApiError, createClient } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import { redactSecrets } from "../src/security";

interface ChaosServer {
  readonly baseUrl: string;
  readonly hits: number;
  readonly authHeaders: (string | null)[];
  stop(): Promise<void>;
}

function serve(handler: (request: Request, hit: number) => Response | Promise<Response>): ChaosServer {
  let hits = 0;
  const authHeaders: (string | null)[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      hits += 1;
      authHeaders.push(request.headers.get("Authorization"));
      return handler(request, hits);
    },
  });
  return {
    get baseUrl(): string {
      return `http://127.0.0.1:${server.port}`;
    },
    get hits(): number {
      return hits;
    },
    authHeaders,
    stop: async () => {
      await server.stop(true);
    },
  };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** An auth provider counting refreshes, with a short artificial latency. */
function authProvider(counter: { refreshes: number }, latencyMs = 5): () => Promise<string> {
  return async () => {
    counter.refreshes += 1;
    const issued = counter.refreshes;
    await new Promise((resolve) => setTimeout(resolve, latencyMs));
    return `Bearer token-${issued}`;
  };
}

describe("chaos: OAuth refresh race (single-flight)", () => {
  test("concurrent calls collapse into one refresh", async () => {
    const server = serve(() => json({ Items: [] }));
    const counter = { refreshes: 0 };
    try {
      const client = createClient({ baseUrl: server.baseUrl, auth: authProvider(counter) });
      await Promise.all([client.listChannels(), client.listSourceLocations(), client.listPlaybackConfigurations()]);
      expect(counter.refreshes).toBe(1);
      expect(new Set(server.authHeaders).size).toBe(1);
      expect(server.authHeaders[0]).toBe("Bearer token-1");
    } finally {
      await server.stop();
    }
  });

  test("a retry reuses the token resolved for the call", async () => {
    const server = serve((_request, hit) => (hit === 1 ? json({ message: "slow" }, 503) : json({ ok: true })));
    const counter = { refreshes: 0 };
    try {
      const client = createClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1, auth: authProvider(counter) });
      await client.listChannels();
      expect(counter.refreshes).toBe(1);
      expect(server.hits).toBe(2);
      expect(new Set(server.authHeaders)).toEqual(new Set(["Bearer token-1"]));
    } finally {
      await server.stop();
    }
  });

  test("a later call refreshes again after the in-flight token settles", async () => {
    const server = serve(() => json({ ok: true }));
    const counter = { refreshes: 0 };
    try {
      const client = createClient({ baseUrl: server.baseUrl, auth: authProvider(counter, 1) });
      await client.listChannels();
      await client.listChannels();
      expect(counter.refreshes).toBe(2);
      expect(server.authHeaders).toEqual(["Bearer token-1", "Bearer token-2"]);
    } finally {
      await server.stop();
    }
  });

  test("a failing refresh rejects every waiter and never caches the failure", async () => {
    const server = serve(() => json({ ok: true }));
    let attempts = 0;
    const auth: () => Promise<string> = async () => {
      attempts += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "Bearer token-2";
    };
    try {
      const client = createClient({ baseUrl: server.baseUrl, maxRetries: 0, auth });
      const results = await Promise.all(
        [client.listChannels(), client.listSourceLocations(), client.listPlaybackConfigurations()].map((pending) =>
          pending.then(() => "ok").catch(() => "failed")
        )
      );
      expect(results).toEqual(["failed", "failed", "failed"]);
      expect(attempts).toBe(1);
      await expect(client.listChannels()).resolves.toEqual({ ok: true });
      expect(attempts).toBe(2);
      expect(server.authHeaders).toEqual(["Bearer token-2"]);
    } finally {
      await server.stop();
    }
  });

  test("a static auth string is sent verbatim on every request", async () => {
    const server = serve(() => json({ ok: true }));
    try {
      const client = createClient({ baseUrl: server.baseUrl, auth: "AWS4-HMAC-SHA256 Credential=abc" });
      await client.listChannels();
      await client.listChannels();
      expect(server.authHeaders).toEqual(["AWS4-HMAC-SHA256 Credential=abc", "AWS4-HMAC-SHA256 Credential=abc"]);
    } finally {
      await server.stop();
    }
  });

  test("a token never leaks through a failure message", async () => {
    const token = "supersecretbearertokenvalue1234567890";
    const server = serve(() => json({ message: `rejected token=${token}` }, 401));
    try {
      const client = createClient({ baseUrl: server.baseUrl, maxRetries: 0, auth: `Bearer ${token}` });
      const error = await client.listChannels().catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
      const message = error instanceof Error ? error.message : "";
      expect(message).not.toContain(token);
      expect(redactSecrets(`token=${token}`)).not.toContain(token);
    } finally {
      await server.stop();
    }
  });

  test("a network failure is redacted and retried", async () => {
    const token = "supersecretbearertokenvalue1234567890";
    let attempts = 0;
    const fetchImpl = async (): Promise<Response> => {
      attempts += 1;
      throw new Error(`socket hang up while sending Authorization: Bearer ${token}`);
    };
    const client = createClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1, auth: `Bearer ${token}` });
    const error = await client.listChannels().catch((err: unknown) => err);
    expect(attempts).toBe(2);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(token);
    expect(message).toContain("[redacted]");
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("a 503 storm degrades into a tool error result", async () => {
    const server = serve(() => json({ message: "unavailable" }, 503));
    try {
      const serverTools = createMcpServer(createClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 }));
      const result = await serverTools.callTool("list_channels", {});
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text.startsWith("503:")).toBe(true);
      expect(server.hits).toBe(2);
    } finally {
      await server.stop();
    }
  });

  test("a malformed payload becomes a tool error, not a crash", async () => {
    const server = serve(() => new Response("{broken", { status: 200 }));
    try {
      const tools = createMcpTools(createClient({ baseUrl: server.baseUrl, maxRetries: 0 }));
      const tool = tools.find((entry) => entry.name === "list_source_locations");
      if (!tool) {
        throw new Error("list_source_locations tool missing");
      }
      const result = await tool.handler({});
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toContain("Malformed JSON response");
    } finally {
      await server.stop();
    }
  });

  test("an empty 204 from untag_resource yields an empty object payload", async () => {
    const server = serve(() => new Response(null, { status: 204 }));
    try {
      const serverTools = createMcpServer(createClient({ baseUrl: server.baseUrl, maxRetries: 0 }));
      const result = await serverTools.callTool("untag_resource", {
        ResourceArn: "arn:aws:mediatailor:us-east-1:1:channel/chan-1",
        tagKeys: ["env"],
      });
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe("{}");
    } finally {
      await server.stop();
    }
  });

  test("every tool schema rejects prototype-polluted input", () => {
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    const tools = createMcpTools(createClient({}));
    for (const tool of tools) {
      const result = tool.inputSchema.safeParse(polluted);
      expect(result.success).toBe(false);
    }
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("concurrent tool calls share a single token refresh", async () => {
    const server = serve(() => json({ Items: [] }));
    const counter = { refreshes: 0 };
    try {
      const serverTools = createMcpServer(createClient({ baseUrl: server.baseUrl, auth: authProvider(counter) }));
      const results = await Promise.all([
        serverTools.callTool("list_channels", {}),
        serverTools.callTool("list_source_locations", {}),
        serverTools.callTool("list_playback_configurations", {}),
      ]);
      expect(results.every((result) => result.isError === undefined)).toBe(true);
      expect(counter.refreshes).toBe(1);
      expect(server.hits).toBe(3);
    } finally {
      await server.stop();
    }
  });

  test("unknown tools and invalid inputs are reported without a request", async () => {
    const server = serve(() => json({ ok: true }));
    try {
      const serverTools = createMcpServer(createClient({ baseUrl: server.baseUrl }));
      const unknown = await serverTools.callTool("nope", {});
      expect(unknown.isError).toBe(true);
      const invalid = await serverTools.callTool("describe_channel", { ChannelName: "../etc/passwd" });
      expect(invalid.isError).toBe(true);
      expect(server.hits).toBe(0);
    } finally {
      await server.stop();
    }
  });
});
