/**
 * Chaos coverage for the MCP dispatch layer: every tool is driven through the
 * facade against a stateful mock whose behaviour changes per request.
 */
import { describe, expect, test } from "bun:test";
import { DaniWebClient, MCP_TOOLS, callTool, createMcpServer, findTool } from "../src/index";

interface Call {
  readonly method: string;
  readonly url: string;
}

type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function asFetch(impl: FetchLike): typeof globalThis.fetch {
  return impl as unknown as typeof globalThis.fetch;
}

/** A fetch whose response depends on the call index, cycling through a script. */
function cyclingFetch(script: ReadonlyArray<() => Response>): { fetch: typeof globalThis.fetch; calls: Call[] } {
  const calls: Call[] = [];
  const impl: FetchLike = async (input, init) => {
    const index = calls.length;
    calls.push({ method: init?.method ?? "GET", url: String(input) });
    const step = script[index % script.length];
    if (!step) throw new Error("empty script");
    return step();
  };
  return { fetch: asFetch(impl), calls };
}

function json(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("MCP chaos: dispatch under failure", () => {
  test("a tool call recovers from a 503 outage", async () => {
    const mock = cyclingFetch([() => json(503, { error: "unavailable" }), () => json(200, { data: [] })]);
    const client = new DaniWebClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 });
    const result = await callTool(client, "webhooks_list", {});
    expect(result).toEqual({ data: [] });
    expect(mock.calls.length).toBe(2);
  });

  test("a tool call honours a 429 Retry-After", async () => {
    const mock = cyclingFetch([
      () => json(429, { error: "slow down" }, { "Retry-After": "0" }),
      () => json(200, { data: [{ id: 1 }] }),
    ]);
    const client = new DaniWebClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 });
    const result = await callTool(client, "apps_list", { limit: 1 });
    expect(result).toEqual({ data: [{ id: 1 }] });
    expect(mock.calls[0]?.url).toBe("https://www.daniweb.com/connect/api/v4/apps?limit=1");
  });

  test("a tool call rejects malformed JSON", async () => {
    const mock = cyclingFetch([() => new Response("<<", { status: 200 })]);
    const client = new DaniWebClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(callTool(client, "industries_list", {})).rejects.toThrow("Malformed JSON response");
  });

  test("a tool call tolerates an empty 204 response", async () => {
    const mock = cyclingFetch([() => new Response(null, { status: 204 })]);
    const client = new DaniWebClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(callTool(client, "positions_delete", { ID: 3 })).resolves.toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("concurrent tool calls share one OAuth refresh", async () => {
    const mock = cyclingFetch([() => json(200, { data: [] })]);
    let refreshes = 0;
    const token = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 3));
      return "mcp-token";
    };
    const server = createMcpServer(new DaniWebClient({ token, fetch: mock.fetch }));
    await Promise.all([
      server.callTool("apps_list", {}),
      server.callTool("groups_list", {}),
      server.callTool("users_me", {}),
      server.callTool("webhooks_list", {}),
    ]);
    expect(refreshes).toBe(1);
  });

  test("every tool rejects unknown arguments before dispatch", () => {
    for (const tool of MCP_TOOLS) {
      const parsed = tool.inputSchema.safeParse({ definitely_not_a_field: "x" });
      expect(parsed.success).toBe(false);
    }
  });

  test("lookup helpers resolve known tools and reject unknown ones", async () => {
    expect(findTool("markdown_emoticons")).toBeDefined();
    expect(findTool("nope")).toBeUndefined();
    const mock = cyclingFetch([() => json(200, { data: [] })]);
    const client = new DaniWebClient({ fetch: mock.fetch });
    await expect(callTool(client, "nope", {})).rejects.toThrow("Unknown MCP tool");
    expect(mock.calls.length).toBe(0);
  });
});
