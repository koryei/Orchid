import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ProtonClient,
  SDK_ENDPOINTS,
  createClient,
  splitTargetPath,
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

const environmentResponse = {
  environment: {
    name: "my-env",
    arn: "arn:aws:proton:us-east-1:111122223333:environment/my-env",
    deploymentStatus: "SUCCEEDED",
    templateName: "env-template",
    templateMajorVersion: "1",
    templateMinorVersion: "0",
  },
};

describe("SDK endpoint manifest", () => {
  test("lists every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(87);
    expect(keys).toContain(
      "POST /#X-Amz-Target=AwsProton20200720.GetEnvironment"
    );
    expect(keys).toContain("POST /#X-Amz-Target=AwsProton20200720.TagResource");
    expect(keys).toContain(
      "POST /#X-Amz-Target=AwsProton20200720.UpdateTemplateSyncConfig"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("splits the target fragment from the request path", () => {
    expect(splitTargetPath("/#X-Amz-Target=AwsProton20200720.GetService")).toEqual({
      pathname: "/",
      target: "AwsProton20200720.GetService",
    });
    expect(splitTargetPath("/health")).toEqual({ pathname: "/health", target: null });
  });
});

describe("ProtonClient", () => {
  test("GetEnvironment posts to the regional endpoint with X-Amz-Target", async () => {
    const { fetch, calls } = mockFetch(() => json(environmentResponse));
    const client = new ProtonClient({ fetch });
    const result = await client.getEnvironment({ body: { name: "my-env" } });
    expect(result).toEqual(environmentResponse);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://proton.us-east-1.amazonaws.com");
    expect(url.pathname).toBe("/");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "AwsProton20200720.GetEnvironment"
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "my-env" });
  });

  test("honours a custom region and serializes query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ environments: [] }));
    const client = createClient({ fetch, region: "eu-west-1" });
    await client.listEnvironments({ query: { maxResults: 10, nextToken: "tok" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://proton.eu-west-1.amazonaws.com");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("nextToken")).toBe("tok");
  });

  test("array query parameters repeat the key", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ProtonClient({ fetch });
    await client.invoke("POST", "/#X-Amz-Target=AwsProton20200720.ListServices", {
      query: { filter: ["a", "b"] },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("filter")).toEqual(["a", "b"]);
  });

  test("honours a custom baseUrl and rejects bad protocols", () => {
    const client = new ProtonClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/#X-Amz-Target=AwsProton20200720.GetService");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/");
    expect(url.hash).toBe("");
    expect(() => new ProtonClient({ baseUrl: "ftp://example.test" }).buildUrl("/")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(environmentResponse));
    const client = new ProtonClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.getEnvironment()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(environmentResponse)
    );
    const client = new ProtonClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getEnvironment()).resolves.toEqual(environmentResponse);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 480));
    const client = new ProtonClient({ fetch, maxRetries: 3 });
    const error = await client.getEnvironment().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(480);
      expect(error.body).toEqual({ message: "not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ProtonClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServices().catch((err: unknown) => err);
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
    const client = new ProtonClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listServices({ signal: controller.signal })).rejects.toThrow("aborted");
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
      expect(tool.inputSchema.safeParse({ body: {} }).success).toBe(true);
    }
  });

  test("handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch(() => json(environmentResponse));
    const tools = createMcpTools(new ProtonClient({ fetch }));
    const get = tools.find((entry) => entry.name === "get_environment");
    const list = tools.find((entry) => entry.name === "list_environments");
    if (!get || !list) {
      throw new Error("MCP tools missing");
    }
    const fetched = await get.handler({ body: { name: "my-env" } });
    expect(fetched.isError).toBeUndefined();
    expect(JSON.parse(fetched.content[0]?.text ?? "{}")).toEqual(environmentResponse);
    const listed = await list.handler({ body: {}, maxResults: 5, nextToken: "tok" });
    expect(listed.isError).toBeUndefined();
    expect(calls).toHaveLength(2);
    const url = new URL(calls[1]?.url ?? "");
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(url.searchParams.get("nextToken")).toBe("tok");
    expect(calls[1]?.headers.get("X-Amz-Target")).toBe("AwsProton20200720.ListEnvironments");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "throttled" }, 483));
    const server = createMcpServer(new ProtonClient({ fetch }));
    const invalid = await server.callTool("get_environment", { body: {}, extra: true });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input")).toBe(true);
    const failure = await server.callTool("get_environment", { body: { name: "my-env" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("483:")).toBe(true);
  });

  test("default server instance exposes the full catalogue and rejects unknown tools", async () => {
    expect(MCP_SERVER.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(MCP_SERVER.name).toBe("apisguru-apis-amazonaws.com-proton-2020-07-20-openapi");
    const result = await MCP_SERVER.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
