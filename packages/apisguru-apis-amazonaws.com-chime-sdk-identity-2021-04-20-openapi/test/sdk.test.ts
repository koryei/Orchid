import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ChimeIdentityClient,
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

const appInstanceArn = "arn:aws:chime:us-east-1:123456789012:app-instance/abc";
const userArn = "arn:aws:chime:us-east-1:123456789012:app-instance/abc/user/u1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(30);
    expect(keys).toContain("GET /app-instance-bots#app-instance-arn");
    expect(keys).toContain("POST /tags#operation=tag-resource");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("ChimeIdentityClient", () => {
  test("createAppInstance posts JSON to the regional endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ AppInstanceArn: appInstanceArn }, 201));
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.createAppInstance({
      Name: "my-instance",
      ClientRequestToken: "token-1",
    });
    expect(result.AppInstanceArn).toBe(appInstanceArn);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://identity-chime.eu-west-1.amazonaws.com");
    expect(url.pathname).toBe("/app-instances");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      Name: "my-instance",
      ClientRequestToken: "token-1",
    });
  });

  test("describeAppInstance substitutes and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ AppInstance: { AppInstanceArn: appInstanceArn } }));
    const client = new ChimeIdentityClient({ fetch });
    const result = await client.describeAppInstance({
      appInstanceArn: "arn:aws:chime:us-east-1:1:app-instance/a b",
    });
    expect(result.AppInstance?.AppInstanceArn).toBe(appInstanceArn);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/app-instances/arn%3Aaws%3Achime%3Aus-east-1%3A1%3Aapp-instance%2Fa%20b");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeNull();
  });

  test("listAppInstanceUsers sends query parameters including pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ AppInstanceUsers: [], NextToken: "next" }));
    const client = new ChimeIdentityClient({ fetch });
    const result = await client.listAppInstanceUsers({
      appInstanceArn,
      maxResults: 10,
      nextToken: "cursor",
    });
    expect(result.NextToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/app-instance-users");
    expect(url.searchParams.get("app-instance-arn")).toBe(appInstanceArn);
    expect(url.searchParams.get("max-results")).toBe("10");
    expect(url.searchParams.get("next-token")).toBe("cursor");
    expect(url.searchParams.has("MaxResults")).toBe(false);
  });

  test("tagResource hits /tags with the operation discriminator", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ChimeIdentityClient({ fetch });
    await client.tagResource({
      ResourceARN: appInstanceArn,
      Tags: [{ Key: "env", Value: "prod" }],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/tags");
    expect(url.searchParams.get("operation")).toBe("tag-resource");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      ResourceARN: appInstanceArn,
      Tags: [{ Key: "env", Value: "prod" }],
    });
  });

  test("deleteAppInstance sends DELETE and resolves with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ChimeIdentityClient({ fetch });
    await expect(client.deleteAppInstance({ appInstanceArn })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/app-instances/arn%3Aaws%3Achime%3Aus-east-1%3A123456789012%3Aapp-instance%2Fabc"
    );
  });

  test("honours a custom baseUrl and blocks non-http protocols", () => {
    const client = new ChimeIdentityClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/tags#arn", { arn: appInstanceArn });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/tags");
    expect(url.hash).toBe("");
    expect(url.searchParams.get("arn")).toBe(appInstanceArn);
    expect(() => new ChimeIdentityClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => ChimeIdentityClient.buildPath("/app-instances/{appInstanceArn}", {})).toThrow(
      "Missing path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new ChimeIdentityClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listAppInstances()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ AppInstances: [] })
    );
    const client = new ChimeIdentityClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAppInstances()).resolves.toEqual({ AppInstances: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 482));
    const client = new ChimeIdentityClient({ fetch, maxRetries: 3 });
    const error = await client
      .describeAppInstance({ appInstanceArn })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(482);
      expect(error.body).toEqual({ message: "forbidden" });
    }
    expect(calls).toHaveLength(1);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ChimeIdentityClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAppInstances().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ChimeIdentityClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listAppInstances({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(30);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/app-instances") && calls.length === 1
        ? json({ AppInstanceArn: appInstanceArn }, 201)
        : json({ AppInstance: { AppInstanceArn: appInstanceArn } })
    );
    const tools = createMcpTools(new ChimeIdentityClient({ fetch }));
    const create = tools.find((entry) => entry.name === "create_app_instance");
    const describe = tools.find((entry) => entry.name === "describe_app_instance");
    if (!create || !describe) {
      throw new Error("MCP tools missing");
    }
    const created = await create.handler({
      Name: "instance",
      ClientRequestToken: "token-1",
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}")).toEqual({ AppInstanceArn: appInstanceArn });
    const described = await describe.handler({ appInstanceArn });
    expect(described.isError).toBeUndefined();
    expect(JSON.parse(described.content[0]?.text ?? "{}")).toEqual({
      AppInstance: { AppInstanceArn: appInstanceArn },
    });
    expect(calls).toHaveLength(2);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "throttled" }, 480));
    const server = createMcpServer(new ChimeIdentityClient({ fetch }));
    const invalid = await server.callTool("describe_app_instance", { appInstanceArn: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("describe_app_instance", { appInstanceArn });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("480:")).toBe(true);
  });

  test("register endpoint tool wires the nested endpoint attributes", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ AppInstanceUserArn: userArn, EndpointId: "ep-1" }, 201)
    );
    const server = createMcpServer(new ChimeIdentityClient({ fetch }));
    const result = await server.callTool("register_app_instance_user_endpoint", {
      appInstanceUserArn: userArn,
      Type: "APNS",
      ResourceArn: appInstanceArn,
      EndpointAttributes: { DeviceToken: "device-token" },
      ClientRequestToken: "token-2",
      AllowMessages: "ALL",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      AppInstanceUserArn: userArn,
      EndpointId: "ep-1",
    });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      Type: "APNS",
      ResourceArn: appInstanceArn,
      EndpointAttributes: { DeviceToken: "device-token" },
      ClientRequestToken: "token-2",
      AllowMessages: "ALL",
    });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new ChimeIdentityClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(30);
  });
});
