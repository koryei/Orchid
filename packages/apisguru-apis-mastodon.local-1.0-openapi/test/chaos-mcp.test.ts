import { afterEach, describe, expect, test } from "bun:test";
import { MastodonApiError, MastodonClient, SDK_ENDPOINTS } from "../src/client";
import { createMastodonMcpTools, type McpTool } from "../src/mcp";
import { GuardError } from "../src/guards";
import {
  type MockServer,
  emptyReply,
  jsonReply,
  malformedJsonReply,
  rateLimitReply,
  startMock,
  textReply,
} from "./chaos-helpers";

let mock: MockServer | null = null;

afterEach(() => {
  mock?.stop();
  mock = null;
});

const boot = (): MockServer => {
  mock = startMock();
  return mock;
};

const pathParamsOf = (path: string): ReadonlyArray<string> =>
  Array.from(path.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "");

const setAt = (target: Record<string, unknown>, keys: ReadonlyArray<string>): void => {
  let cursor = target;
  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index] ?? "";
    const last = index === keys.length - 1;
    if (last) {
      cursor[key] = "1";
      return;
    }
    const existing = cursor[key];
    if (existing === null || typeof existing !== "object" || Array.isArray(existing)) {
      const next: Record<string, unknown> = {};
      cursor[key] = next;
      cursor = next;
    } else {
      cursor = existing as Record<string, unknown>;
    }
  }
};

/** Smallest argument object the tool's strict schema accepts, discovered by probing. */
const minimalArgs = (tool: McpTool): Record<string, unknown> => {
  const args: Record<string, unknown> = {};
  for (const key of pathParamsOf(tool.path)) args[key] = "1";
  for (let probe = 0; probe < 8; probe += 1) {
    const parsed = tool.inputSchema.safeParse(args);
    if (parsed.success) return args;
    const issue = parsed.error.issues[0];
    if (!issue || issue.path.length === 0) return args;
    setAt(args, issue.path.map((segment) => String(segment)));
  }
  return args;
};

const toolsFor = (server: MockServer): ReadonlyArray<McpTool> => {
  const client = new MastodonClient({ baseUrl: server.origin, accessToken: "chaos-token", fetch: fetch });
  return createMastodonMcpTools(() => client);
};

describe("chaos: MCP dispatch against a stateful mock", () => {
  test("every MCP tool accepts its minimal arguments and reaches the mock", async () => {
    const server = boot();
    const tools = toolsFor(server);
    expect(tools.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of tools) {
      const result = await tool.handler(minimalArgs(tool));
      expect(result).toEqual({ ok: true });
    }
    expect(server.hits.length).toBe(tools.length);
  });

  test("the mock sees the exact method and interpolated path for each tool", async () => {
    const server = boot();
    const tools = toolsFor(server);
    const sample = tools.filter((tool) => tool.path.includes("{")).slice(0, 12);
    expect(sample.length).toBeGreaterThan(0);
    for (const tool of sample) {
      await tool.handler(minimalArgs(tool));
    }
    for (let index = 0; index < sample.length; index += 1) {
      const tool = sample[index];
      const hit = server.hits[index];
      expect(hit?.method).toBe(tool?.method ?? "");
      expect(hit?.path).toBe((tool?.path ?? "").replace(/\{[^}]+\}/g, "1"));
    }
  });

  test("a 429 surfaces as a typed API error through the MCP handler", async () => {
    const server = boot();
    server.push(rateLimitReply("1"));
    const tool = toolsFor(server).find((entry) => entry.name === "getInstance");
    expect(tool).toBeDefined();
    await expect(tool?.handler({})).rejects.toBeInstanceOf(MastodonApiError);
  });

  test("an empty 204 reply resolves to undefined through the MCP handler", async () => {
    const server = boot();
    server.push(emptyReply(204));
    const tool = toolsFor(server).find((entry) => entry.name === "deleteStatus");
    await expect(tool?.handler({ id: "9" })).resolves.toBeUndefined();
  });

  test("malformed JSON is returned verbatim instead of crashing the handler", async () => {
    const server = boot();
    server.push(malformedJsonReply(200));
    const tool = toolsFor(server).find((entry) => entry.name === "getStatus");
    await expect(tool?.handler({ id: "1" })).resolves.toBe('{"id": "1", oops');
  });

  test("an HTML error page still produces a typed error with the right status", async () => {
    const server = boot();
    server.push(textReply("<html>bad gateway</html>", 502));
    const tool = toolsFor(server).find((entry) => entry.name === "getTrends");
    try {
      await tool?.handler({ query: {} });
      throw new Error("expected failure");
    } catch (error) {
      expect(error instanceof MastodonApiError).toBe(true);
      if (error instanceof MastodonApiError) expect(error.status).toBe(502);
    }
  });

  test("path traversal through an MCP path parameter is refused before fetch", async () => {
    const server = boot();
    const tool = toolsFor(server).find((entry) => entry.name === "getAccount");
    await expect(tool?.handler({ id: "../../admin" })).rejects.toBeInstanceOf(GuardError);
    expect(server.hits.length).toBe(0);
  });

  test("unknown arguments are rejected by the strict schema", async () => {
    const server = boot();
    const tool = toolsFor(server).find((entry) => entry.name === "verifyCredentials");
    await expect(tool?.handler({ extra: "x" })).rejects.toThrow(/Invalid input for verifyCredentials/);
    expect(server.hits.length).toBe(0);
  });

  test("query arrays and bodies are forwarded to the mock request", async () => {
    const server = boot();
    const tools = toolsFor(server);
    const notifications = tools.find((entry) => entry.name === "getNotifications");
    await notifications?.handler({ query: { limit: 10, exclude_types: ["follow", "favourite"] } });
    expect(server.hits[0]?.search).toContain("exclude_types=follow");
    expect(server.hits[0]?.search).toContain("exclude_types=favourite");

    server.push(jsonReply({ id: "77" }));
    const createStatus = tools.find((entry) => entry.name === "createStatus");
    await createStatus?.handler({ body: { status: "hello" } });
    expect(server.hits[1]?.method).toBe("POST");
    expect(server.hits[1]?.body).toBe(JSON.stringify({ status: "hello" }));
  });
});
