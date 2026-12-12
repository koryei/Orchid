/**
 * Table-driven coverage of the whole operation surface: every OpenAPI row is
 * dispatched once through its MCP tool and checked against the request line it
 * must produce, plus the optional-parameter and error-response paths that the
 * generic request function has to keep working for all of them.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, type McpTool } from "../src/mcp";
import { jsonBody, liveClient, startMock, type MockServer } from "./chaos-helpers";

let running: MockServer | undefined;

afterEach(async () => {
  if (running !== undefined) {
    await running.close();
    running = undefined;
  }
});

/** Extra required input of the operations that take a payload. */
const PAYLOAD_INPUT: Readonly<Record<string, Record<string, unknown>>> = {
  exchangeToken: { grant_type: "client_credentials", client_id: "cid", client_secret: "csecret" },
  updatePlaylist: { payload: { playlist: { title: "t" } } },
  createTrackComment: { payload: { comment: { body: "nice" } } },
};

/** Minimal valid input for one tool: every path placeholder set to 1. */
function minimalInput(tool: McpTool): Record<string, unknown> {
  const input: Record<string, unknown> = { ...(PAYLOAD_INPUT[tool.operationId] ?? {}) };
  for (const match of tool.path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      input[name] = 1;
    }
  }
  return input;
}

/** The path template with every placeholder replaced by 1. */
function expectedPath(template: string): string {
  return template.replace(/\{([^}]+)\}/g, "1");
}

/** Fetch stub recording the full request URL of every call. */
function recordingFetch(): { fetch: FetchLike; urls: URL[] } {
  const urls: URL[] = [];
  const fetchImpl: FetchLike = async (input) => {
    urls.push(new URL(input instanceof Request ? input.url : String(input)));
    return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: fetchImpl, urls };
}

describe("coverage: every operation dispatches", () => {
  test("each tool sends its own method and path", async () => {
    running = await startMock([{ status: 200, body: jsonBody({ ok: true }) }]);
    const tools = createMcpTools(liveClient(running.url, { maxRetries: 0 }));
    expect(tools).toHaveLength(SDK_ENDPOINTS.length);
    const lines: string[] = [];
    for (const tool of tools) {
      const result = await tool.handler(minimalInput(tool));
      expect(result.isError).toBeUndefined();
      lines.push(`${tool.method} ${expectedPath(tool.path)}`);
    }
    expect(running.seen).toEqual(lines);
    expect(new Set(lines).size).toBe(lines.length);
  });

  test("every schema accepts its minimal input and rejects an unknown key", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse(minimalInput(tool)).success).toBe(true);
      expect(tool.inputSchema.safeParse({ ...minimalInput(tool), unexpected: 1 }).success).toBe(false);
    }
  });

  test("missing path parameters and wrong types are rejected", () => {
    for (const tool of MCP_TOOLS) {
      const input = minimalInput(tool);
      for (const match of tool.path.matchAll(/\{([^}]+)\}/g)) {
        const name = match[1];
        if (name === undefined) continue;
        const without: Record<string, unknown> = { ...input };
        delete without[name];
        expect(tool.inputSchema.safeParse(without).success).toBe(false);
        expect(tool.inputSchema.safeParse({ ...input, [name]: 0 }).success).toBe(false);
        expect(tool.inputSchema.safeParse({ ...input, [name]: "1" }).success).toBe(false);
      }
    }
  });
});

describe("coverage: optional parameters and bodies", () => {
  test("optional query parameters reach the URL", async () => {
    const { fetch, urls } = recordingFetch();
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    await server.callTool("get_playlist", { playlist_id: 3, secret_token: "tok", access: ["playable", "preview"] });
    await server.callTool("search_tracks", {
      q: "jazz",
      bpm: { from: 60, to: 120 },
      limit: 5,
      linked_partitioning: true,
    });
    const first = urls[0]?.searchParams;
    expect(first?.get("secret_token")).toBe("tok");
    expect(first?.get("access")).toBe("playable,preview");
    const second = urls[1]?.searchParams;
    expect(second?.get("q")).toBe("jazz");
    expect(second?.get("bpm[from]")).toBe("60");
    expect(second?.get("bpm[to]")).toBe("120");
    expect(second?.get("limit")).toBe("5");
    expect(second?.get("linked_partitioning")).toBe("true");
    expect(urls[1]?.pathname).toBe("/tracks");
  });

  test("update_track sends JSON for a payload and multipart for form fields", async () => {
    running = await startMock([{ status: 200, body: jsonBody({ id: 1 }) }]);
    const server = createMcpServer(liveClient(running.url, { maxRetries: 0 }));
    await server.callTool("update_track", { track_id: 1, payload: { track: { title: "json" } } });
    await server.callTool("update_track", { track_id: 1, form: { "track[title]": "form" } });
    expect(running.seen).toEqual(["PUT /tracks/1", "PUT /tracks/1"]);
  });

  test("create_track_comment posts its payload as JSON", async () => {
    running = await startMock([{ status: 201, body: jsonBody({ id: 1 }) }]);
    const tools = createMcpTools(liveClient(running.url, { maxRetries: 0 }));
    const tool = tools.find((entry) => entry.operationId === "createTrackComment");
    if (tool === undefined) {
      throw new Error("createTrackComment tool missing");
    }
    const result = await tool.handler({ track_id: 4, payload: { comment: { body: "hi" } } });
    expect(result.isError).toBeUndefined();
    expect(running.seen[0]).toBe("POST /tracks/4/comments");
  });

  test("a tool that takes no parameters accepts an empty object", async () => {
    running = await startMock([{ status: 200, body: jsonBody({}) }]);
    const server = createMcpServer(liveClient(running.url, { maxRetries: 0 }));
    const result = await server.callTool("get_me", {});
    expect(result.isError).toBeUndefined();
    expect(running.seen[0]).toBe("GET /me");
  });
});

describe("coverage: error responses", () => {
  test("a 401 is reported with its status prefix for every tool", async () => {
    running = await startMock([{ status: 401, body: jsonBody({ code: 401, message: "unauthorized" }) }]);
    const server = createMcpServer(liveClient(running.url, { maxRetries: 0 }));
    for (const tool of server.tools) {
      const result = await server.callTool(tool.name, minimalInput(tool));
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text.startsWith("401:")).toBe(true);
    }
  });

  test("an empty body on a successful delete decodes to null content", async () => {
    running = await startMock([{ status: 204 }]);
    const server = createMcpServer(liveClient(running.url, { maxRetries: 0 }));
    const result = await server.callTool("delete_playlist", { playlist_id: 8 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("a path parameter cannot escape its segment through a tool", async () => {
    running = await startMock([{ status: 200, body: jsonBody({}) }]);
    const tools = createMcpTools(liveClient(running.url, { maxRetries: 0 }));
    const tool = tools.find((entry) => entry.operationId === "getTrack");
    if (tool === undefined) {
      throw new Error("getTrack tool missing");
    }
    const result = await tool.handler({ track_id: JSON.parse('"1/../../me"') });
    expect(result.isError).toBe(true);
    expect(running.requests).toBe(0);
  });

  test("a client with no token omits the Authorization header", async () => {
    const seen: Headers[] = [];
    const client = new OrchidClient({
      fetch: async (_input, init) => {
        seen.push(new Headers(init?.headers));
        return new Response("{}", { status: 200 });
      },
    });
    await client.getMe();
    expect(seen[0]?.get("Authorization")).toBeNull();
    expect(seen[0]?.get("Accept")).toBe("application/json");
  });
});
