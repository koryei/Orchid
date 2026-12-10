import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AppConfigClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { MCP_SERVER } from "../src/index";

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

const app = { Id: "abc1234", Name: "Example-Application" };
const applicationPath = { ApplicationId: app.Id };
const resourceArn = "arn:aws:appconfig:us-east-1:111122223333:application/abc1234";

describe("SDK endpoint manifest", () => {
  test("lists every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(43);
    expect(keys).toContain("POST /applications");
    expect(keys).toContain("GET /applications/{ApplicationId}");
    expect(keys).toContain("DELETE /deployementstrategies/{DeploymentStrategyId}");
    expect(keys).toContain("GET /tags/{ResourceArn}");
    expect(keys).toContain("DELETE /tags/{ResourceArn}#tagKeys");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("AppConfigClient", () => {
  test("GET /applications/{ApplicationId} encodes the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(app));
    const client = new AppConfigClient({ fetch });
    const result = await client.getApplication(applicationPath);
    expect(result).toEqual(app);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://appconfig.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/applications/abc1234");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("POST /applications sends the JSON body with Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json(app, 201));
    const client = createClient({ fetch, region: "eu-west-1" });
    await client.createApplication({ body: { Name: "Example-Application" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://appconfig.eu-west-1.amazonaws.com");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ Name: "Example-Application" });
  });

  test("list query parameters are serialized into the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Items: [app], NextToken: "n1" }));
    const client = new AppConfigClient({ fetch });
    const page = await client.listApplications({ query: { max_results: 25, next_token: "abc" } });
    expect(page.Items).toEqual([app]);
    expect(page.NextToken).toBe("n1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/applications");
    expect(url.searchParams.get("max_results")).toBe("25");
    expect(url.searchParams.get("next_token")).toBe("abc");
  });

  test("array query parameters repeat the key (UntagResource)", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new AppConfigClient({ fetch });
    await client.untagResource({ ResourceArn: resourceArn }, { query: { tagKeys: ["env", "owner"] } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(resourceArn)}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env", "owner"]);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("numeric path parameters are stringified (hosted configuration version)", async () => {
    const { fetch, calls } = mockFetch(() => json({ VersionNumber: 3 }));
    const client = new AppConfigClient({ fetch });
    await client.getHostedConfigurationVersion({
      ApplicationId: app.Id,
      ConfigurationProfileId: "ur8hx2f",
      VersionNumber: 3,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/applications/abc1234/configurationprofiles/ur8hx2f/hostedconfigurationversions/3"
    );
  });

  test("OpenAPI hash markers are stripped from the request target", async () => {
    const { fetch, calls } = mockFetch(() => json({ Content: "{}" }));
    const client = new AppConfigClient({ fetch });
    await client.getConfiguration(
      { Application: "my-app", Environment: "prod", Configuration: "flags" },
      { query: { client_id: "client-1" } }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/applications/my-app/environments/prod/configurations/flags");
    expect(url.hash).toBe("");
    expect(url.searchParams.get("client_id")).toBe("client-1");
  });

  test("honours a custom baseUrl and rejects bad protocols or missing params", () => {
    const client = new AppConfigClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/applications/{ApplicationId}", applicationPath);
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/applications/abc1234");
    expect(() => new AppConfigClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.buildUrl("/applications/{Missing}")).toThrow(
      "Missing path parameter: Missing"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(app));
    const client = new AppConfigClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.getApplication(applicationPath)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(app)
    );
    const client = new AppConfigClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getApplication(applicationPath)).resolves.toEqual(app);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 480));
    const client = new AppConfigClient({ fetch, maxRetries: 3 });
    const error = await client.getApplication(applicationPath).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(480);
      expect(error.body).toEqual({ message: "not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new AppConfigClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listApplications().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AppConfigClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listApplications({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(keys)).toEqual(
      new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`))
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/applications" ? json(app, 201) : json(app)
    );
    const tools = createMcpTools(new AppConfigClient({ fetch }));
    const create = tools.find((entry) => entry.name === "create_application");
    const get = tools.find((entry) => entry.name === "get_application");
    if (!create || !get) {
      throw new Error("MCP tools missing");
    }
    const created = await create.handler({ body: { Name: "Example-Application" } });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}")).toEqual(app);
    const fetched = await get.handler(applicationPath);
    expect(fetched.isError).toBeUndefined();
    expect(JSON.parse(fetched.content[0]?.text ?? "{}")).toEqual(app);
    expect(calls).toHaveLength(2);
  });

  test("handlers forward query parameters including arrays", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new AppConfigClient({ fetch }));
    const result = await server.callTool("untag_resource", {
      ResourceArn: resourceArn,
      tagKeys: ["env"],
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("tagKeys")).toEqual(["env"]);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "throttled" }, 480));
    const server = createMcpServer(new AppConfigClient({ fetch }));
    const invalid = await server.callTool("get_application", { ApplicationId: "" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input")).toBe(true);
    const invalidVersion = await server.callTool("get_hosted_configuration_version", {
      ApplicationId: app.Id,
      ConfigurationProfileId: "ur8hx2f",
      VersionNumber: "not-a-number",
    });
    expect(invalidVersion.isError).toBe(true);
    const failure = await server.callTool("get_application", applicationPath);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("480:")).toBe(true);
  });

  test("default server instance exposes the full catalogue and rejects unknown tools", async () => {
    expect(MCP_SERVER.listTools()).toHaveLength(MCP_TOOLS.length);
    const result = await MCP_SERVER.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
