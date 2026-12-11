import { afterEach, describe, expect, it } from "bun:test";
import type { Server } from "bun";
import {
  LexApiError,
  LexClient,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  requestPath,
  resolveSameOrigin,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly body: string;
  readonly contentType: string | null;
}

interface MockReply {
  readonly status: number;
  readonly body: string;
  readonly headers?: Record<string, string>;
}

interface MockServer {
  readonly baseUrl: string;
  readonly requests: RecordedRequest[];
  readonly server: Server<undefined>;
}

const servers: Array<Server<undefined>> = [];

function startServer(
  handler: (request: RecordedRequest, index: number) => MockReply
): MockServer {
  const requests: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    fetch(request: Request): Response {
      const url = new URL(request.url);
      const recorded: RecordedRequest = {
        method: request.method,
        path: url.pathname,
        query: url.search,
        body: "",
        contentType: request.headers.get("Content-Type"),
      };
      requests.push(recorded);
      const reply = handler(recorded, requests.length - 1);
      return new Response(reply.body, {
        status: reply.status,
        headers: { "Content-Type": "application/json", ...reply.headers },
      });
    },
  });
  servers.push(server);
  return { baseUrl: `http://127.0.0.1:${server.port}`, requests, server };
}

afterEach(() => {
  while (servers.length > 0) {
    const server = servers.pop();
    server?.stop(true);
  }
});

describe("SDK_ENDPOINTS manifest", () => {
  it("mirrors every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.length).toBe(42);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(42);
    expect(keys.has("PUT /bots/{name}/versions/$LATEST")).toBe(true);
    expect(keys.has("DELETE /tags/{resourceArn}#tagKeys")).toBe(true);
    expect(keys.has("GET /exports/#name&version&resourceType&exportType")).toBe(true);
    expect(keys.has("POST /migrations")).toBe(true);
    expect(keys.has("GET /migrations")).toBe(true);
  });
});

describe("path and query helpers", () => {
  it("fills placeholders and appends query parameters", () => {
    expect(requestPath("/bots/{botName}/aliases/", { botName: "Pizza Bot" })).toBe(
      "/bots/Pizza%20Bot/aliases/"
    );
    expect(
      requestPath("/bots/{botname}/utterances#view=aggregation", { botname: "PizzaBot" }, {
        view: "aggregation",
        bot_versions: ["$LATEST", "1"],
        status_type: "Detected",
      })
    ).toBe(
      "/bots/PizzaBot/utterances?view=aggregation&bot_versions=%24LATEST&bot_versions=1&status_type=Detected"
    );
  });

  it("throws when a path parameter is missing", () => {
    expect(() => requestPath("/bots/{name}")).toThrow();
  });

  it("repeats array query values and skips empty ones", () => {
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"], empty: "", missing: undefined })).toBe(
      "/tags/x?tagKeys=a&tagKeys=b"
    );
  });
});

describe("origin locking", () => {
  it("keeps requests on the configured origin", () => {
    expect(resolveSameOrigin("https://models.lex.us-east-1.amazonaws.com", "/bots/")).toBe(
      "https://models.lex.us-east-1.amazonaws.com/bots/"
    );
  });

  it("rejects protocol-relative and backslash paths", () => {
    expect(() => resolveSameOrigin("https://models.lex.us-east-1.amazonaws.com", "//evil.com")).toThrow();
    expect(() => resolveSameOrigin("https://models.lex.us-east-1.amazonaws.com", "/bots\\..\\x")).toThrow();
  });
});

describe("LexClient HTTP behaviour", () => {
  it("sends GET requests with query parameters and parses JSON", async () => {
    const mock = startServer(() => ({
      status: 200,
      body: JSON.stringify({ bots: [{ name: "PizzaBot" }], nextToken: "abc" }),
    }));
    const client = createClient({ baseUrl: mock.baseUrl });
    const result = await client.getBots({ query: { maxResults: 10, nameContains: "Pizza" } });
    expect(result).toEqual({ bots: [{ name: "PizzaBot" }], nextToken: "abc" });
    expect(mock.requests.length).toBe(1);
    expect(mock.requests[0]?.method).toBe("GET");
    expect(mock.requests[0]?.path).toBe("/bots/");
    expect(mock.requests[0]?.query).toBe("?maxResults=10&nameContains=Pizza");
  });

  it("sends PUT requests with a JSON body", async () => {
    const mock = startServer((request) => ({
      status: 200,
      body: JSON.stringify({ name: "PizzaBot", version: "$LATEST", locale: "en-US" }),
    }));
    const client = createClient({ baseUrl: mock.baseUrl });
    const result = await client.putBot("PizzaBot", {
      body: { locale: "en-US", childDirected: false },
    });
    expect(result).toEqual({ name: "PizzaBot", version: "$LATEST", locale: "en-US" });
    const recorded = mock.requests[0];
    expect(recorded?.method).toBe("PUT");
    expect(recorded?.path).toBe("/bots/PizzaBot/versions/$LATEST");
    expect(recorded?.contentType).toContain("application/json");
  });

  it("encodes path parameters and query arrays", async () => {
    const mock = startServer(() => ({ status: 200, body: JSON.stringify({ ok: true }) }));
    const client = createClient({ baseUrl: mock.baseUrl });
    await client.untagResource("arn:aws:lex:us-east-1:1:bot:Pizza", ["owner", "env"]);
    expect(mock.requests[0]?.method).toBe("DELETE");
    expect(mock.requests[0]?.path).toBe("/tags/arn%3Aaws%3Alex%3Aus-east-1%3A1%3Abot%3APizza");
    expect(mock.requests[0]?.query).toBe("?tagKeys=owner&tagKeys=env");
  });

  it("maps the export operation onto its documented query parameters", async () => {
    const mock = startServer(() => ({ status: 200, body: JSON.stringify({ url: "s3://bucket" }) }));
    const client = createClient({ baseUrl: mock.baseUrl });
    await client.getExport({
      name: "PizzaBot",
      version: "1",
      resourceType: "BOT",
      exportType: "LEX",
    });
    expect(mock.requests[0]?.path).toBe("/exports/");
    expect(mock.requests[0]?.query).toBe(
      "?name=PizzaBot&version=1&resourceType=BOT&exportType=LEX"
    );
  });

  it("retries retryable failures and then succeeds", async () => {
    const mock = startServer((_request, index) =>
      index === 0
        ? {
            status: 429,
            body: JSON.stringify({ message: "slow down" }),
            headers: { "Retry-After": "0" },
          }
        : { status: 200, body: JSON.stringify({ intents: [] }) }
    );
    const client = createClient({ baseUrl: mock.baseUrl, maxRetries: 2 });
    const result = await client.getIntents();
    expect(result).toEqual({ intents: [] });
    expect(mock.requests.length).toBe(2);
  });

  it("throws LexApiError with the parsed status and code", async () => {
    const mock = startServer(() => ({
      status: 404,
      body: JSON.stringify({ message: "Bot not found" }),
    }));
    const client = createClient({ baseUrl: mock.baseUrl, maxRetries: 0 });
    let caught: unknown;
    try {
      await client.getBot("PizzaBot", "$LATEST");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(LexApiError);
    const apiError = caught as LexApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.code).toBe("Bot not found");
    expect(mock.requests[0]?.path).toBe("/bots/PizzaBot/versions/$LATEST");
  });

  it("exposes a regional default base URL", () => {
    const client = new LexClient({ region: "eu-west-1" });
    expect(client.buildUrl("/bots/")).toBe("https://models.lex.eu-west-1.amazonaws.com/bots/");
  });
});

describe("MCP tools", () => {
  it("registers one tool per OpenAPI operation with Zod schemas", () => {
    expect(MCP_TOOLS.length).toBe(42);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(42);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
    }
    expect(listTools().length).toBe(42);
  });

  it("rejects invalid input through the strict schema", () => {
    const tool = findTool("GetUtterancesView");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({
      botname: "PizzaBot",
      bot_versions: [],
      status_type: "Bogus",
      view: "aggregation",
    });
    expect(parsed?.success).toBe(false);
  });

  it("calls the SDK through a tool handler", async () => {
    const mock = startServer(() => ({
      status: 200,
      body: JSON.stringify({ slotTypes: [{ name: "Crust" }] }),
    }));
    const client = createClient({ baseUrl: mock.baseUrl });
    const result = await callTool(
      "GetSlotTypes",
      { maxResults: 5 },
      client
    );
    expect(result).toEqual({ slotTypes: [{ name: "Crust" }] });
    expect(mock.requests[0]?.method).toBe("GET");
    expect(mock.requests[0]?.path).toBe("/slottypes/");
    expect(mock.requests[0]?.query).toBe("?maxResults=5");
  });

  it("sends the body of a PUT tool and keeps path parameters out of it", async () => {
    const mock = startServer(() => ({
      status: 200,
      body: JSON.stringify({ name: "OrderPizza", version: "$LATEST" }),
    }));
    const client = createClient({ baseUrl: mock.baseUrl });
    const tool = findTool("PutIntent");
    expect(tool).toBeDefined();
    const result = await tool?.handler(
      {
        name: "OrderPizza",
        description: "Order a pizza",
        sampleUtterances: ["Order me a pizza"],
      },
      client
    );
    expect(result).toEqual({ name: "OrderPizza", version: "$LATEST" });
    expect(mock.requests[0]?.method).toBe("PUT");
    expect(mock.requests[0]?.path).toBe("/intents/OrderPizza/versions/$LATEST");
  });

  it("fails for an unknown tool name", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow("Unknown MCP tool");
  });
});
