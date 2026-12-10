import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CognitoSyncClient,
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

const poolId = "us-east-1:23ec4050-6aea-7089-a2dd-08002example";
const identityId = "us-east-1:aaaa4050-6aea-7089-a2dd-08002example";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(17);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(17);
    expect(keys).toContain("GET /identitypools");
    expect(keys).toContain("POST /identitypools/{IdentityPoolId}/bulkpublish");
    expect(keys).toContain(
      "DELETE /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}/subscriptions/{DeviceId}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("CognitoSyncClient", () => {
  test("listIdentityPoolUsage sends query parameters to the regional endpoint", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ IdentityPoolUsages: [{ IdentityPoolId: poolId }], Count: 1, NextToken: "next" })
    );
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.listIdentityPoolUsage({ maxResults: 10, nextToken: "cursor" });
    expect(result.Count).toBe(1);
    expect(result.NextToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://cognito-sync.eu-west-1.amazonaws.com");
    expect(url.pathname).toBe("/identitypools");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("nextToken")).toBe("cursor");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeNull();
  });

  test("describeDataset substitutes and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Dataset: { DatasetName: "my dataset", IdentityId: identityId } })
    );
    const client = new CognitoSyncClient({ fetch });
    const result = await client.describeDataset({
      IdentityPoolId: poolId,
      IdentityId: identityId,
      DatasetName: "my dataset",
    });
    expect(result.Dataset?.DatasetName).toBe("my dataset");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/identitypools/${encodeURIComponent(poolId)}/identities/${encodeURIComponent(identityId)}/datasets/my%20dataset`
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("updateRecords posts the sync session token and patches", async () => {
    const { fetch, calls } = mockFetch(() => json({ Records: [{ Key: "k", SyncCount: 2 }] }));
    const client = new CognitoSyncClient({ fetch });
    const result = await client.updateRecords({
      IdentityPoolId: poolId,
      IdentityId: identityId,
      DatasetName: "ds",
      SyncSessionToken: "token-1",
      DeviceId: "device-1",
      RecordPatches: [{ Op: "replace", Key: "k", Value: "v", SyncCount: 1 }],
      clientContext: "ctx-1",
    });
    expect(result.Records?.[0]?.SyncCount).toBe(2);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("x-amz-Client-Context")).toBe("ctx-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      DeviceId: "device-1",
      RecordPatches: [{ Op: "replace", Key: "k", Value: "v", SyncCount: 1 }],
      SyncSessionToken: "token-1",
    });
  });

  test("subscribeToDataset sends POST and resolves with no body", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 200));
    const client = new CognitoSyncClient({ fetch });
    await expect(
      client.subscribeToDataset({
        IdentityPoolId: poolId,
        IdentityId: identityId,
        DatasetName: "ds",
        DeviceId: "device-1",
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/subscriptions/device-1")).toBe(true);
  });

  test("setIdentityPoolConfiguration serialises only provided fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ IdentityPoolId: poolId }));
    const client = new CognitoSyncClient({ fetch });
    const result = await client.setIdentityPoolConfiguration({
      IdentityPoolId: poolId,
      PushSync: {
        ApplicationArns: ["arn:aws:sns:us-east-1:1:app/GCM/app"],
        RoleArn: "arn:aws:iam::1:role/r",
      },
    });
    expect(result.IdentityPoolId).toBe(poolId);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      PushSync: { ApplicationArns: ["arn:aws:sns:us-east-1:1:app/GCM/app"], RoleArn: "arn:aws:iam::1:role/r" },
    });
  });

  test("honours a custom baseUrl and blocks non-http protocols", () => {
    const client = new CognitoSyncClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/identitypools", { maxResults: 5 });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/identitypools");
    expect(url.searchParams.get("maxResults")).toBe("5");
    expect(() => new CognitoSyncClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      CognitoSyncClient.buildPath("/identitypools/{IdentityPoolId}", {})
    ).toThrow("Missing path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new CognitoSyncClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listIdentityPoolUsage()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ Count: 0 })
    );
    const client = new CognitoSyncClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listIdentityPoolUsage()).resolves.toEqual({ Count: 0 });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 480));
    const client = new CognitoSyncClient({ fetch, maxRetries: 3 });
    const error = await client.bulkPublish({ IdentityPoolId: poolId }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(480);
      expect(error.body).toEqual({ message: "forbidden" });
    }
    expect(calls).toHaveLength(1);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new CognitoSyncClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listIdentityPoolUsage().catch((err: unknown) => err);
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
    const client = new CognitoSyncClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listIdentityPoolUsage({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(17);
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
    const { fetch, calls } = mockFetch((url, _init, call) =>
      url.pathname.endsWith("/identitypools") && call === 1
        ? json({ IdentityPoolUsages: [], Count: 0 })
        : json({ Dataset: { DatasetName: "ds" } })
    );
    const tools = createMcpTools(new CognitoSyncClient({ fetch }));
    const list = tools.find((entry) => entry.name === "list_identity_pool_usage");
    const describe = tools.find((entry) => entry.name === "describe_dataset");
    if (!list || !describe) {
      throw new Error("MCP tools missing");
    }
    const listed = await list.handler({});
    expect(listed.isError).toBeUndefined();
    expect(JSON.parse(listed.content[0]?.text ?? "{}")).toEqual({ IdentityPoolUsages: [], Count: 0 });
    const described = await describe.handler({
      IdentityPoolId: poolId,
      IdentityId: identityId,
      DatasetName: "ds",
    });
    expect(described.isError).toBeUndefined();
    expect(JSON.parse(described.content[0]?.text ?? "{}")).toEqual({ Dataset: { DatasetName: "ds" } });
    expect(calls).toHaveLength(2);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "throttled" }, 484));
    const server = createMcpServer(new CognitoSyncClient({ fetch }));
    const invalid = await server.callTool("describe_identity_pool_usage", { IdentityPoolId: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("describe_identity_pool_usage", { IdentityPoolId: poolId });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("484:")).toBe(true);
  });

  test("register device tool wires platform and push token", async () => {
    const { fetch, calls } = mockFetch(() => json({ DeviceId: "device-9" }));
    const server = createMcpServer(new CognitoSyncClient({ fetch }));
    const result = await server.callTool("register_device", {
      IdentityPoolId: poolId,
      IdentityId: identityId,
      Platform: "GCM",
      Token: "push-token",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ DeviceId: "device-9" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/identitypools/${encodeURIComponent(poolId)}/identity/${encodeURIComponent(identityId)}/device`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ Platform: "GCM", Token: "push-token" });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new CognitoSyncClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});
