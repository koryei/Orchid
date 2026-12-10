import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CognitoIdentityClient,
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
    headers: { "Content-Type": "application/x-amz-json-1.1", ...headers },
  });
}

const poolId = "us-east-1:0f0f0f0f-1111-2222-3333-444444444444";
const identityId = "us-east-1:aaaa1111-bbbb-2222-cccc-3333dddd4444";
const poolArn = "arn:aws:cognito-identity:us-east-1:123456789012:identitypool/us-east-1:0f0f";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(23);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(23);
    expect(keys).toContain("POST /#X-Amz-Target=AWSCognitoIdentityService.GetId");
    expect(keys).toContain("POST /#X-Amz-Target=AWSCognitoIdentityService.UpdateIdentityPool");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.method === "POST")).toBe(true);
  });
});

describe("CognitoIdentityClient", () => {
  test("getId posts the JSON payload with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ IdentityId: identityId }));
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.getId({
      IdentityPoolId: poolId,
      Logins: { "graph.facebook.com": "t" },
    });
    expect(result.IdentityId).toBe(identityId);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://cognito-identity.eu-west-1.amazonaws.com");
    expect(url.pathname).toBe("/");
    expect(url.hash).toBe("");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe("AWSCognitoIdentityService.GetId");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      IdentityPoolId: poolId,
      Logins: { "graph.facebook.com": "t" },
    });
  });

  test("listIdentityPools forwards pagination in the body and query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ IdentityPools: [], NextToken: "next" }));
    const client = new CognitoIdentityClient({ fetch });
    const result = await client.listIdentityPools({ MaxResults: 25, NextToken: "cursor" });
    expect(result.NextToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/");
    expect(url.searchParams.get("MaxResults")).toBe("25");
    expect(url.searchParams.get("NextToken")).toBe("cursor");
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "AWSCognitoIdentityService.ListIdentityPools"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ MaxResults: 25, NextToken: "cursor" });
  });

  test("getCredentialsForIdentity returns nested credentials", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        IdentityId: identityId,
        Credentials: {
          AccessKeyId: "AKIAEXAMPLE",
          SecretKey: "secret",
          SessionToken: "session",
          Expiration: "2030-01-01T00:00:00Z",
        },
      })
    );
    const client = new CognitoIdentityClient({ fetch });
    const result = await client.getCredentialsForIdentity({
      IdentityId: identityId,
      CustomRoleArn: poolArn,
    });
    expect(result.Credentials?.AccessKeyId).toBe("AKIAEXAMPLE");
    expect(result.Credentials?.Expiration).toBe("2030-01-01T00:00:00Z");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      IdentityId: identityId,
      CustomRoleArn: poolArn,
    });
  });

  test("deleteIdentityPool resolves with no body for an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new CognitoIdentityClient({ fetch });
    await expect(client.deleteIdentityPool({ IdentityPoolId: poolId })).resolves.toBeUndefined();
    expect(calls[0]?.headers.get("X-Amz-Target")).toBe(
      "AWSCognitoIdentityService.DeleteIdentityPool"
    );
  });

  test("honours a custom baseUrl and blocks non-http protocols", () => {
    const client = new CognitoIdentityClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/#X-Amz-Target=AWSCognitoIdentityService.GetId", { a: "b" });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/");
    expect(url.hash).toBe("");
    expect(url.searchParams.get("a")).toBe("b");
    expect(() =>
      new CognitoIdentityClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")
    ).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new CognitoIdentityClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.getId({ IdentityPoolId: poolId })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ IdentityId: identityId })
    );
    const client = new CognitoIdentityClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getId({ IdentityPoolId: poolId })).resolves.toEqual({
      IdentityId: identityId,
    });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 480));
    const client = new CognitoIdentityClient({ fetch, maxRetries: 3 });
    const error = await client
      .describeIdentity({ IdentityId: identityId })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(480);
      expect(error.body).toEqual({ message: "forbidden" });
    }
    expect(calls).toHaveLength(1);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new CognitoIdentityClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listIdentities({ IdentityPoolId: poolId, MaxResults: 5 })
      .catch((err: unknown) => err);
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
    const client = new CognitoIdentityClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getId({ IdentityPoolId: poolId }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(23);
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
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ IdentityId: identityId }) : json({ IdentityPoolId: poolId })
    );
    const tools = createMcpTools(new CognitoIdentityClient({ fetch }));
    const getId = tools.find((entry) => entry.name === "get_id");
    const describe = tools.find((entry) => entry.name === "describe_identity_pool");
    if (!getId || !describe) {
      throw new Error("MCP tools missing");
    }
    const got = await getId.handler({ IdentityPoolId: poolId });
    expect(got.isError).toBeUndefined();
    expect(JSON.parse(got.content[0]?.text ?? "{}")).toEqual({ IdentityId: identityId });
    const described = await describe.handler({ IdentityPoolId: poolId });
    expect(described.isError).toBeUndefined();
    expect(JSON.parse(described.content[0]?.text ?? "{}")).toEqual({ IdentityPoolId: poolId });
    expect(calls).toHaveLength(2);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "throttled" }, 480));
    const server = createMcpServer(new CognitoIdentityClient({ fetch }));
    const invalid = await server.callTool("describe_identity", { IdentityId: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("describe_identity", { IdentityId: identityId });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("480:")).toBe(true);
  });

  test("set identity pool roles tool wires nested role mappings", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new CognitoIdentityClient({ fetch }));
    const result = await server.callTool("set_identity_pool_roles", {
      IdentityPoolId: poolId,
      Roles: { authenticated: poolArn, unauthenticated: poolArn },
      RoleMappings: {
        "graph.facebook.com": {
          Type: "Rules",
          AmbiguousRoleResolution: "Deny",
          RulesConfiguration: {
            Rules: [
              {
                Claim: "isAdmin",
                MatchType: "Equals",
                Value: "paid",
                RoleARN: poolArn,
              },
            ],
          },
        },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      IdentityPoolId: poolId,
      Roles: { authenticated: poolArn, unauthenticated: poolArn },
      RoleMappings: {
        "graph.facebook.com": {
          Type: "Rules",
          AmbiguousRoleResolution: "Deny",
          RulesConfiguration: {
            Rules: [
              { Claim: "isAdmin", MatchType: "Equals", Value: "paid", RoleARN: poolArn },
            ],
          },
        },
      },
    });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new CognitoIdentityClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(23);
  });
});
