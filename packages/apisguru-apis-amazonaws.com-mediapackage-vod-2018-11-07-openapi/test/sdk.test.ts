import { describe, expect, test } from "bun:test";
import { ApiError, MediaPackageVodClient, SDK_ENDPOINTS, createClient } from "../src/client";
import type { FetchLike } from "../src/client";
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

const groupArn = "arn:aws:mediapackage-vod:us-east-1:123456789012:packaging-groups/group-1";
const assetArn = "arn:aws:mediapackage-vod:us-east-1:123456789012:assets/asset-1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(17);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(17);
    expect(keys).toContain("POST /assets");
    expect(keys).toContain("PUT /packaging_groups/{id}/configure_logs");
    expect(keys).toContain("DELETE /tags/{resource-arn}#tagKeys");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("MediaPackageVodClient", () => {
  test("createAsset posts JSON to the regional endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: "asset-1", Arn: assetArn }));
    const client = createClient({ fetch, region: "eu-west-1" });
    const result = await client.createAsset({
      id: "asset-1",
      packagingGroupId: "group-1",
      sourceArn: "arn:aws:s3:::bucket/key.mp4",
      sourceRoleArn: "arn:aws:iam::123456789012:role/MediaPackage",
    });
    expect(result.Id).toBe("asset-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://mediapackage-vod.eu-west-1.amazonaws.com");
    expect(url.pathname).toBe("/assets");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      id: "asset-1",
      packagingGroupId: "group-1",
      sourceArn: "arn:aws:s3:::bucket/key.mp4",
      sourceRoleArn: "arn:aws:iam::123456789012:role/MediaPackage",
    });
  });

  test("listAssets sends every query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ Assets: [], NextToken: "next" }));
    const client = new MediaPackageVodClient({ fetch });
    const result = await client.listAssets({
      maxResults: 10,
      nextToken: "cursor",
      packagingGroupId: "group-1",
    });
    expect(result.NextToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/assets");
    expect(url.searchParams.get("maxResults")).toBe("10");
    expect(url.searchParams.get("nextToken")).toBe("cursor");
    expect(url.searchParams.get("packagingGroupId")).toBe("group-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeNull();
  });

  test("describeAsset and deleteAsset use the encoded id path parameter", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ Id: "asset-1", Arn: assetArn }) : json({}, 202)
    );
    const client = new MediaPackageVodClient({ fetch });
    const described = await client.describeAsset({ id: "asset 1" });
    expect(described.Arn).toBe(assetArn);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/assets/asset%201");
    expect(calls[0]?.method).toBe("GET");
    const deleted = await client.deleteAsset({ id: "asset-1" });
    expect(deleted).toEqual({});
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/assets/asset-1");
  });

  test("packaging group lifecycle hits every method and path", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: "group-1", Arn: groupArn }));
    const client = new MediaPackageVodClient({ fetch });
    await client.createPackagingGroup({ id: "group-1" });
    await client.listPackagingGroups({ maxResults: 5 });
    await client.describePackagingGroup({ id: "group-1" });
    await client.updatePackagingGroup({
      id: "group-1",
      authorization: { CdnIdentifierSecret: "secret-arn", SecretsRoleArn: "role-arn" },
    });
    await client.configureLogs({ id: "group-1", egressAccessLogs: { LogGroupName: "/aws/mpv" } });
    await client.deletePackagingGroup({ id: "group-1" });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /packaging_groups",
      "GET /packaging_groups",
      "GET /packaging_groups/group-1",
      "PUT /packaging_groups/group-1",
      "PUT /packaging_groups/group-1/configure_logs",
      "DELETE /packaging_groups/group-1",
    ]);
    expect(JSON.parse(calls[4]?.body ?? "{}")).toEqual({
      egressAccessLogs: { LogGroupName: "/aws/mpv" },
    });
  });

  test("createPackagingConfiguration forwards nested package settings", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: "config-1" }));
    const client = new MediaPackageVodClient({ fetch });
    const result = await client.createPackagingConfiguration({
      id: "config-1",
      packagingGroupId: "group-1",
      hlsPackage: {
        HlsManifests: [{ ManifestName: "index", AdMarkers: "NONE" }],
        SegmentDurationSeconds: 6,
      },
    });
    expect(result.Id).toBe("config-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      id: "config-1",
      packagingGroupId: "group-1",
      hlsPackage: {
        HlsManifests: [{ ManifestName: "index", AdMarkers: "NONE" }],
        SegmentDurationSeconds: 6,
      },
    });
  });

  test("tag helpers hit the resource-arn path and tagKeys query", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ Tags: { env: "prod" } })
        : new Response(null, { status: call === 2 ? 200 : 204 })
    );
    const client = new MediaPackageVodClient({ fetch });
    const listed = await client.listTagsForResource({ "resource-arn": groupArn });
    expect(listed.Tags).toEqual({ env: "prod" });
    await client.tagResource({ "resource-arn": groupArn, tags: { env: "prod" } });
    await client.untagResource({ "resource-arn": groupArn, tagKeys: ["env", "team"] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/tags/${encodeURIComponent(groupArn)}`);
    expect(calls[1]?.method).toBe("POST");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { env: "prod" } });
    expect(calls[2]?.method).toBe("DELETE");
    const untagUrl = new URL(calls[2]?.url ?? "");
    expect(untagUrl.pathname).toBe(`/tags/${encodeURIComponent(groupArn)}`);
    expect(untagUrl.hash).toBe("");
    expect(untagUrl.searchParams.get("tagKeys")).toBe("env,team");
  });

  test("honours a custom baseUrl and blocks non-http protocols", () => {
    const client = new MediaPackageVodClient({ baseUrl: "https://example.test/api/" });
    const url = client.buildUrl("/tags/resource-1#tagKeys", { tagKeys: "a,b" });
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/tags/resource-1");
    expect(url.hash).toBe("");
    expect(url.searchParams.get("tagKeys")).toBe("a,b");
    expect(() =>
      new MediaPackageVodClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")
    ).toThrow("Unsupported protocol");
    expect(() => MediaPackageVodClient.buildPath("/assets/{id}", {})).toThrow(
      "Missing path parameter"
    );
    expect(MediaPackageVodClient.buildPath("/assets/{id}", { id: "a b" })).toBe("/assets/a%20b");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new MediaPackageVodClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listAssets()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ Assets: [] })
    );
    const client = new MediaPackageVodClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAssets()).resolves.toEqual({ Assets: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for documented 4xx responses without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 482));
    const client = new MediaPackageVodClient({ fetch, maxRetries: 3 });
    const error = await client
      .describePackagingGroup({ id: "group-1" })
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
    const client = new MediaPackageVodClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPackagingConfigurations().catch((err: unknown) => err);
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
    const client = new MediaPackageVodClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAssets({}, { signal: controller.signal })).rejects.toThrow("aborted");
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

  test("asset tool schema enforces id shape and required fields", () => {
    const createAsset = MCP_TOOLS.find((tool) => tool.name === "create_asset");
    if (!createAsset) {
      throw new Error("create_asset tool missing");
    }
    expect(
      createAsset.inputSchema.safeParse({
        id: "asset-1",
        packagingGroupId: "group-1",
        sourceArn: "arn:aws:s3:::bucket/key.mp4",
        sourceRoleArn: "arn:aws:iam::123456789012:role/MediaPackage",
      }).success
    ).toBe(true);
    expect(createAsset.inputSchema.safeParse({ id: "asset-1" }).success).toBe(false);
    expect(
      createAsset.inputSchema.safeParse({
        id: "bad id",
        packagingGroupId: "group-1",
        sourceArn: "arn:aws:s3:::bucket/key.mp4",
        sourceRoleArn: "arn:aws:iam::123456789012:role/MediaPackage",
      }).success
    ).toBe(false);
  });

  test("handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/packaging_groups"
        ? json({ Id: "group-1", Arn: groupArn }, 201)
        : json({ Id: "group-1", Arn: groupArn })
    );
    const tools = createMcpTools(new MediaPackageVodClient({ fetch }));
    const create = tools.find((entry) => entry.name === "create_packaging_group");
    const describe = tools.find((entry) => entry.name === "describe_packaging_group");
    if (!create || !describe) {
      throw new Error("MCP tools missing");
    }
    const created = await create.handler({ id: "group-1" });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}")).toEqual({ Id: "group-1", Arn: groupArn });
    const fetched = await describe.handler({ id: "group-1" });
    expect(fetched.isError).toBeUndefined();
    expect(JSON.parse(fetched.content[0]?.text ?? "{}")).toEqual({ Id: "group-1", Arn: groupArn });
    expect(calls).toHaveLength(2);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "throttled" }, 485));
    const server = createMcpServer(new MediaPackageVodClient({ fetch }));
    const invalid = await server.callTool("describe_asset", { id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("describe_asset", { id: "asset-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("485:")).toBe(true);
  });

  test("wires the untag resource query parameter", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new MediaPackageVodClient({ fetch }));
    const result = await server.callTool("untag_resource", {
      resourceArn: groupArn,
      tagKeys: ["env", "team"],
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(groupArn)}`);
    expect(url.searchParams.get("tagKeys")).toBe("env,team");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new MediaPackageVodClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});
