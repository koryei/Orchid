import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AppConfigDataClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const configurationToken = "token-abc-123";
const sessionResponse = { InitialConfigurationToken: "initial-token" };
const latestResponse = {
  Configuration: "{\"featureFlag\":true}",
  NextPollConfigurationToken: "next-token",
  NextPollIntervalInSeconds: 30,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /configuration#configuration_token",
      "POST /configurationsessions",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("AppConfigDataClient", () => {
  test("getLatestConfiguration sends the token as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(latestResponse));
    const client = new AppConfigDataClient({ fetch });
    const result = await client.getLatestConfiguration({ configurationToken });
    expect(result).toEqual(latestResponse);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://appconfigdata.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/configuration");
    expect(url.searchParams.get("configuration_token")).toBe(configurationToken);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeNull();
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("startConfigurationSession posts the JSON body to the regional endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(sessionResponse, 201));
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.startConfigurationSession({
      ApplicationIdentifier: "app",
      EnvironmentIdentifier: "prod",
      ConfigurationProfileIdentifier: "flags",
      RequiredMinimumPollIntervalInSeconds: 60,
    });
    expect(result).toEqual(sessionResponse);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://appconfigdata.eu-west-1.amazonaws.com");
    expect(url.pathname).toBe("/configurationsessions");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      ApplicationIdentifier: "app",
      EnvironmentIdentifier: "prod",
      ConfigurationProfileIdentifier: "flags",
      RequiredMinimumPollIntervalInSeconds: 60,
    });
  });

  test("omits the optional poll interval when not provided and forwards SigV4 headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppConfigDataClient({
      fetch,
      headers: { "X-Amz-Date": "20240101T000000Z" },
    });
    await client.startConfigurationSession({
      ApplicationIdentifier: "app",
      EnvironmentIdentifier: "prod",
      ConfigurationProfileIdentifier: "flags",
      headers: { "X-Amz-Security-Token": "session-token" },
    });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      ApplicationIdentifier: "app",
      EnvironmentIdentifier: "prod",
      ConfigurationProfileIdentifier: "flags",
    });
    expect(calls[0]?.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    expect(calls[0]?.headers.get("X-Amz-Security-Token")).toBe("session-token");
  });

  test("honours a custom baseUrl and keeps requests same-origin", () => {
    const client = new AppConfigDataClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/configuration#configuration_token", {
      configuration_token: configurationToken,
    });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/configuration");
    expect(url.hash).toBe("");
    expect(url.searchParams.get("configuration_token")).toBe(configurationToken);
    expect(() => new AppConfigDataClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("validates identifiers, tokens and poll interval before sending", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AppConfigDataClient({ fetch });
    await expect(client.getLatestConfiguration({ configurationToken: "bad token" })).rejects.toThrow(
      "configurationToken must match"
    );
    await expect(
      client.startConfigurationSession({
        ApplicationIdentifier: "",
        EnvironmentIdentifier: "prod",
        ConfigurationProfileIdentifier: "flags",
      })
    ).rejects.toThrow("ApplicationIdentifier must be between 1 and 128 characters");
    await expect(
      client.startConfigurationSession({
        ApplicationIdentifier: "app",
        EnvironmentIdentifier: "prod",
        ConfigurationProfileIdentifier: "flags",
        RequiredMinimumPollIntervalInSeconds: 5,
      })
    ).rejects.toThrow("RequiredMinimumPollIntervalInSeconds must be an integer between 15 and 86400");
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new AppConfigDataClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.getLatestConfiguration({ configurationToken })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(latestResponse)
    );
    const client = new AppConfigDataClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLatestConfiguration({ configurationToken })).resolves.toEqual(
      latestResponse
    );
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "expired token" }, 482));
    const client = new AppConfigDataClient({ fetch, maxRetries: 3 });
    const error = await client
      .getLatestConfiguration({ configurationToken })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(482);
      expect(error.body).toEqual({ message: "expired token" });
    }
    expect(calls).toHaveLength(1);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new AppConfigDataClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .startConfigurationSession({
        ApplicationIdentifier: "app",
        EnvironmentIdentifier: "prod",
        ConfigurationProfileIdentifier: "flags",
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("normalizes plain-text configuration payloads", async () => {
    const { fetch } = mockFetch(() => new Response("plain-config", { status: 200 }));
    const client = new AppConfigDataClient({ fetch });
    await expect(client.getLatestConfiguration({ configurationToken })).resolves.toEqual({
      Configuration: "plain-config",
    });
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AppConfigDataClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getLatestConfiguration({ configurationToken }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /configuration#configuration_token",
      "POST /configurationsessions",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/configurationsessions" ? json(sessionResponse, 201) : json(latestResponse)
    );
    const tools = createMcpTools(new AppConfigDataClient({ fetch }));
    const latest = tools.find((entry) => entry.name === "get_latest_configuration");
    const start = tools.find((entry) => entry.name === "start_configuration_session");
    if (!latest || !start) {
      throw new Error("MCP tools missing");
    }
    const latestResult = await latest.handler({ configurationToken });
    expect(latestResult.isError).toBeUndefined();
    expect(JSON.parse(latestResult.content[0]?.text ?? "{}")).toEqual(latestResponse);
    const startResult = await start.handler({
      ApplicationIdentifier: "app",
      EnvironmentIdentifier: "prod",
      ConfigurationProfileIdentifier: "flags",
    });
    expect(startResult.isError).toBeUndefined();
    expect(JSON.parse(startResult.content[0]?.text ?? "{}")).toEqual(sessionResponse);
    expect(calls).toHaveLength(2);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "throttled" }, 480));
    const server = createMcpServer(new AppConfigDataClient({ fetch }));
    const invalidToken = await server.callTool("get_latest_configuration", {
      configurationToken: "bad token",
    });
    expect(invalidToken.isError).toBe(true);
    const invalidSession = await server.callTool("start_configuration_session", {
      ApplicationIdentifier: "app",
      EnvironmentIdentifier: "prod",
      ConfigurationProfileIdentifier: "flags",
      RequiredMinimumPollIntervalInSeconds: 1,
    });
    expect(invalidSession.isError).toBe(true);
    const failure = await server.callTool("get_latest_configuration", { configurationToken });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("480:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new AppConfigDataClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
