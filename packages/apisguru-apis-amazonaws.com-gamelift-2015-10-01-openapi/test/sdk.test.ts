import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  GameLiftApiError,
  GameLiftClient,
  SDK_ENDPOINTS,
  createClient,
  operationPath,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, getTool } from "../src/mcp";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly target: string | null;
  readonly body: string | null;
}

function mockFetch(
  responder: (call: RecordedCall, index: number) => Response
): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const request = init ?? {};
    const headers = new Headers(request.headers);
    const call: RecordedCall = {
      url: String(input),
      method: request.method ?? "GET",
      target: headers.get("X-Amz-Target"),
      body: typeof request.body === "string" ? request.body : null,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const baseUrl = "https://gamelift.us-east-1.example.test";

describe("GameLiftClient", () => {
  test("exposes one SDK endpoint per operation, all POST to the JSON 1.1 target path", () => {
    expect(SDK_ENDPOINTS.length).toBeGreaterThanOrEqual(104);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(operationPath(endpoint.operationId));
      expect(endpoint.path.startsWith("/#X-Amz-Target=GameLift.")).toBe(true);
    }
    const ids = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    expect(ids.has("CreateFleet")).toBe(true);
    expect(ids.has("ValidateMatchmakingRuleSet")).toBe(true);
  });

  test("posts the X-Amz-Target header and JSON body for CreateFleet", async () => {
    const mock = mockFetch(() => jsonResponse({ FleetAttributes: { FleetId: "fleet-1" } }));
    const client = createClient({ baseUrl, fetch: mock.fetch });
    const result = await client.createFleet({ Name: "my-fleet", ComputeType: "EC2" });
    expect(result).toEqual({ FleetAttributes: { FleetId: "fleet-1" } });
    expect(mock.calls).toHaveLength(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.target).toBe("GameLift.CreateFleet");
    expect(call?.body).toBe(JSON.stringify({ Name: "my-fleet", ComputeType: "EC2" }));
    expect(call?.url).toBe(`${baseUrl}/#X-Amz-Target=GameLift.CreateFleet`);
  });

  test("throws GameLiftApiError with status and parsed body for non-retryable failures", async () => {
    const mock = mockFetch(() => jsonResponse({ message: "nope" }, 400));
    const client = createClient({ baseUrl, fetch: mock.fetch, maxRetries: 0 });
    const error = await client
      .describeFleetAttributes({ FleetIds: ["fleet-1"] })
      .then(() => null)
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(GameLiftApiError);
    expect((error as GameLiftApiError).status).toBe(400);
    expect((error as GameLiftApiError).body).toEqual({ message: "nope" });
  });

  test("retries retryable statuses and returns the eventual success", async () => {
    const mock = mockFetch((_call, index) =>
      index === 0
        ? jsonResponse({ message: "throttled" }, 503)
        : jsonResponse({ FleetIds: ["fleet-1"] })
    );
    const client = createClient({ baseUrl, fetch: mock.fetch, maxRetries: 1 });
    const result = await client.listFleets({});
    expect(result).toEqual({ FleetIds: ["fleet-1"] });
    expect(mock.calls).toHaveLength(2);
  });

  test("aborts a request through the provided AbortSignal", async () => {
    const controller = new AbortController();
    const blocking = async (
      _input: RequestInfo | URL,
      init?: RequestInit
    ): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new GameLiftClient({
      baseUrl,
      fetch: blocking as typeof globalThis.fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    const pending = client.send("StopMatchmaking", { TicketId: "ticket-1" });
    controller.abort();
    expect(pending).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP base URLs before issuing a request", () => {
    const client = new GameLiftClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("ListFleets")).toThrow("Unsupported protocol");
  });

  test("defaults to the regional GameLift endpoint", () => {
    expect(DEFAULT_BASE_URL).toBe("https://gamelift.us-east-1.amazonaws.com");
    expect(new GameLiftClient().baseUrl).toBe(DEFAULT_BASE_URL);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with schema, handler and target path", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toBe("POST");
      expect(tool.path).toBe(operationPath(tool.operationId));
    }
  });

  test("handler validates input and invokes the SDK for CreateGameSession", async () => {
    const mock = mockFetch(() => jsonResponse({ GameSession: { GameSessionId: "gs-1" } }));
    const tools = createMcpServer({ baseUrl, fetch: mock.fetch });
    const tool = tools.find((candidate) => candidate.operationId === "CreateGameSession");
    expect(tool).toBeDefined();
    const result = await tool?.handler({ MaximumPlayerSessionCount: 8, FleetId: "fleet-1" });
    expect(result).toEqual({ GameSession: { GameSessionId: "gs-1" } });
    expect(mock.calls[0]?.target).toBe("GameLift.CreateGameSession");
    expect(mock.calls[0]?.body).toBe(
      JSON.stringify({ MaximumPlayerSessionCount: 8, FleetId: "fleet-1" })
    );
  });

  test("strict schemas reject unknown fields and wrong types", () => {
    const tool = getTool("gamelift_delete_alias");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ AliasId: "alias-1" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ AliasId: "alias-1", Extra: 1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
  });

  test("enum-constrained fields accept only the OpenAPI literals", () => {
    const tool = getTool("gamelift_accept_match");
    expect(tool).toBeDefined();
    const valid = { TicketId: "t-1", PlayerIds: ["p-1"], AcceptanceType: "ACCEPT" };
    expect(tool?.inputSchema.safeParse(valid).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ ...valid, AcceptanceType: "MAYBE" }).success).toBe(false);
  });
});
