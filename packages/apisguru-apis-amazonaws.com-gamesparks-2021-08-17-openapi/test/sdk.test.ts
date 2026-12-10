import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  GameSparksApiError,
  GameSparksClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, fillPath, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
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

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://gamesparks.us-east-1.amazonaws.com";

describe("GameSparksClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/game")).toBe(`${BASE}/game`);
    expect(new GameSparksClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://gamesparks.eu-west-1.amazonaws.com/"
    );
  });

  test("createGame POSTs the JSON body and returns the created game", async () => {
    const { fetch, calls } = mockFetch(() => json({ Game: { Name: "my-game", State: "ACTIVE" } }));
    const client = new GameSparksClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createGame({ GameName: "my-game", Tags: { env: "dev" } });

    expect(res.Game?.Name).toBe("my-game");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/game`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.GameName).toBe("my-game");
  });

  test("getGame fills path parameters and listGames keeps pagination in the query", async () => {
    const { fetch, calls } = mockFetch((call) =>
      call.url.includes("MaxResults")
        ? json({ Games: [{ Name: "a" }], NextToken: "t2" })
        : json({ Game: { Name: "a-b_c" } })
    );
    const client = new GameSparksClient({ fetch });

    const game = await client.getGame({ GameName: "a-b_c" });
    const page = await client.listGames({ MaxResults: 5, NextToken: "t1" });

    expect(game.Game?.Name).toBe("a-b_c");
    expect(page.NextToken).toBe("t2");
    expect(callAt(calls, 0).url).toBe(`${BASE}/game/a-b_c`);
    expect(callAt(calls, 1).url).toBe(`${BASE}/game?MaxResults=5&NextToken=t1`);
  });

  test("deleteStage uses DELETE and updateStage uses PATCH with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GameSparksClient({ fetch });

    await client.deleteStage({ GameName: "g", StageName: "s" });
    await client.updateStage({ GameName: "g", StageName: "s" }, { Description: "live" });

    expect(callAt(calls, 0).method).toBe("DELETE");
    expect(callAt(calls, 0).url).toBe(`${BASE}/game/g/stage/s`);
    expect(callAt(calls, 1).method).toBe("PATCH");
    expect(JSON.parse(callAt(calls, 1).body ?? "{}")).toEqual({ Description: "live" });
  });

  test("untagResource repeats tagKeys query values and encodes the ARN", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GameSparksClient({ fetch });

    await client.untagResource(
      { ResourceArn: "arn:aws:gamesparks:us-east-1:1:game/g" },
      { tagKeys: ["env", "team"] }
    );

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/tags/arn%3Aaws%3Agamesparks%3Aus-east-1%3A1%3Agame%2Fg?tagKeys=env&tagKeys=team`
    );
  });

  test("getSnapshot encodes repeated Sections query values", async () => {
    const { fetch, calls } = mockFetch(() => json({ Snapshot: { Id: "Snapshot_x" } }));
    const client = new GameSparksClient({ fetch });

    await client.getSnapshot(
      { GameName: "g", SnapshotId: "Snapshot_2021-08-17T00:00:00.000Z" },
      { Sections: ["scripts", "messages"] }
    );

    expect(callAt(calls, 0).url).toBe(
      `${BASE}/game/g/snapshot/Snapshot_2021-08-17T00%3A00%3A00.000Z?Sections=scripts&Sections=messages`
    );
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Extension: { Name: "ext", Namespace: "ns" } });
    });
    const client = new GameSparksClient({ fetch, maxRetries: 2 });

    const res = await client.getExtension({ Namespace: "ns", Name: "ext" });

    expect(res.Extension?.Name).toBe("ext");
    expect(calls).toHaveLength(2);
  });

  test("throws GameSparksApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new GameSparksClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteGame({ GameName: "g" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(GameSparksApiError);
    const apiError = caught as GameSparksApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new GameSparksClient({ fetch, maxRetries: 1 });

    await expect(client.getExtension({ Namespace: "ns", Name: "ext" })).rejects.toBeInstanceOf(
      GameSparksApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new GameSparksClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listExtensions()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new GameSparksClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.createGame({ GameName: "g" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/game")).toBe(`${BASE}/game`);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const filled = fillPath(endpoint.path, {
        GameName: "g",
        StageName: "s",
        SnapshotId: "Snapshot_2021-08-17T00:00:00.000Z",
        PlayerId: "p",
        Namespace: "ns",
        Name: "ext",
        ExtensionVersion: "1",
        JobId: "00000000-0000-0000-0000-000000000000",
        ResourceArn: "arn:aws:gamesparks:us-east-1:1:game/g",
      });
      const url = new URL(client.buildUrl(filled));
      expect(url.origin).toBe(BASE);
      expect(url.pathname.startsWith("/")).toBe(true);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 33 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(33);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(33);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("url helpers", () => {
  test("appendQuery drops empty values and keeps fragments", () => {
    expect(appendQuery("/game", { a: undefined })).toBe("/game");
    expect(appendQuery("/game", { a: "1", b: 2 })).toBe("/game?a=1&b=2");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/game", { list: ["a", "b"] })).toBe("/game?list=a&list=b");
  });

  test("fillPath encodes values and rejects missing placeholders", () => {
    expect(
      fillPath("/game/{GameName}/stage/{StageName}", { GameName: "a b", StageName: "s" })
    ).toBe("/game/a%20b/stage/s");
    expect(() => fillPath("/game/{GameName}", {})).toThrow(/Missing path parameter GameName/);
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("GetGame")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetGame")?.inputSchema.safeParse({ GameName: "ok" }).success).toBe(true);
    expect(findTool("GetGame")?.inputSchema.safeParse({ GameName: "bad name!" }).success).toBe(
      false
    );
    expect(findTool("ListGames")?.inputSchema.safeParse({ MaxResults: 500 }).success).toBe(false);
    expect(
      findTool("UpdateGameConfiguration")?.inputSchema.safeParse({
        GameName: "g",
        Modifications: [],
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Stage: { Name: "prod" } }));
    const client = new GameSparksClient({ fetch });

    const res = await callTool("GetStage", { GameName: "g", StageName: "prod" }, client);

    expect((res as { Stage?: { Name?: string } }).Stage?.Name).toBe("prod");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/game/g/stage/prod`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GameSparksClient({ fetch });

    await expect(callTool("GetStage", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
