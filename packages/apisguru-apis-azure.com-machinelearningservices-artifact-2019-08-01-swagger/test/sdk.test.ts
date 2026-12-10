import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ARTIFACT,
  ARTIFACT_LIST,
  ARTIFACT_PATH,
  BATCH_RESULT,
  CONTAINER,
  CONTAINER_SAS,
  CONTENT_INFORMATION,
  CONTENT_INFORMATION_LIST,
  ERROR_BODY,
  ITEM_PATH,
  ORIGIN,
  RESOURCE_GROUP,
  ROOT_PATH,
  SUB_ID,
  WORKSPACE,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

const WORKSPACE_PARAMS = { resourceGroupName: RESOURCE_GROUP, workspaceName: WORKSPACE } as const;
const ITEM_PARAMS = { ...WORKSPACE_PARAMS, origin: ORIGIN, container: CONTAINER } as const;

const TEMPLATE_ROOT =
  "/artifact/v2.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/artifacts";
const TEMPLATE_ITEM = `${TEMPLATE_ROOT}/{origin}/{container}`;

describe("SDK endpoint manifest", () => {
  test("covers all 18 OpenAPI operations with unique operationIds", () => {
    expect(SDK_ENDPOINTS).toHaveLength(18);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `POST ${TEMPLATE_ROOT}/batch/metadata`,
      `POST ${TEMPLATE_ROOT}/metadata`,
      `POST ${TEMPLATE_ROOT}/register`,
      `POST ${TEMPLATE_ROOT}/storageuri/batch/metadata`,
      `GET ${TEMPLATE_ITEM}`,
      `DELETE ${TEMPLATE_ITEM}/batch`,
      `POST ${TEMPLATE_ITEM}/batch/ingest/containersas`,
      `POST ${TEMPLATE_ITEM}/batch/metadata`,
      `POST ${TEMPLATE_ITEM}/batch/metadata:delete`,
      `GET ${TEMPLATE_ITEM}/content`,
      `POST ${TEMPLATE_ITEM}/content`,
      `GET ${TEMPLATE_ITEM}/contentinfo`,
      `GET ${TEMPLATE_ITEM}/contentinfo/storageuri`,
      `DELETE ${TEMPLATE_ITEM}/metadata`,
      `GET ${TEMPLATE_ITEM}/metadata`,
      `GET ${TEMPLATE_ITEM}/prefix/contentinfo`,
      `GET ${TEMPLATE_ITEM}/prefix/contentinfo/storageuri`,
      `GET ${TEMPLATE_ITEM}/write`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(18);
  });
});

describe("OrchidClient", () => {
  test("listInContainer interpolates the path and forwards paging query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(ARTIFACT_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const page = await client.listInContainer(ITEM_PARAMS, { path: ARTIFACT_PATH, continuationToken: "tok" });
    expect(page).toEqual(ARTIFACT_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://azure.local");
    expect(calls[0]?.url.pathname).toBe(ITEM_PATH);
    expect(calls[0]?.url.searchParams.get("path")).toBe(ARTIFACT_PATH);
    expect(calls[0]?.url.searchParams.get("continuationToken")).toBe("tok");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("createArtifact and registerArtifact post JSON bodies to the workspace paths", async () => {
    const { fetch, calls } = mockFetch(() => json(ARTIFACT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createArtifact(WORKSPACE_PARAMS, ARTIFACT);
    const registered = await client.registerArtifact(WORKSPACE_PARAMS, ARTIFACT);
    expect(created.artifactId).toBe(ARTIFACT.artifactId);
    expect(registered.path).toBe(ARTIFACT_PATH);
    expect(calls.map((call) => call.url.pathname)).toEqual([`${ROOT_PATH}/metadata`, `${ROOT_PATH}/register`]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ARTIFACT);
  });

  test("batchGetById and batchGetStorageById send ArtifactIdList payloads", async () => {
    const { fetch, calls } = mockFetch(() => json(BATCH_RESULT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const ids = { artifactIds: ["a/one", "b/two"] };
    const byId = await client.batchGetById(WORKSPACE_PARAMS, ids);
    const byStorage = await client.batchGetStorageById(WORKSPACE_PARAMS, ids);
    expect(byId.artifacts).toEqual(BATCH_RESULT.artifacts);
    expect(byStorage.errors).toEqual({});
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ROOT_PATH}/batch/metadata`,
      `${ROOT_PATH}/storageuri/batch/metadata`,
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(ids);
  });

  test("deleteMetadata tolerates a 204 No Content response and passes hardDelete", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const deleted = await client.deleteMetadata(ITEM_PARAMS, { path: ARTIFACT_PATH, hardDelete: true });
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(`${ITEM_PATH}/metadata`);
    expect(calls[0]?.url.searchParams.get("hardDelete")).toBe("true");
  });

  test("getArtifact and getContentInformation read metadata and content info", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.endsWith("contentinfo") ? CONTENT_INFORMATION : ARTIFACT)
    );
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const metadata = await client.getArtifact(ITEM_PARAMS, { path: ARTIFACT_PATH });
    expect(metadata.etag).toBe("0x8D9A1");
    const info = await client.getContentInformation(ITEM_PARAMS, { path: ARTIFACT_PATH });
    expect(info.contentUri).toBe(CONTENT_INFORMATION.contentUri);
    expect(calls.map((call) => call.url.pathname)).toEqual([`${ITEM_PATH}/metadata`, `${ITEM_PATH}/contentinfo`]);
  });

  test("upload posts raw bytes with an octet-stream content type", async () => {
    const { fetch, calls } = mockFetch(() => json(ARTIFACT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const uploaded = await client.upload(ITEM_PARAMS, "payload", { path: ARTIFACT_PATH, append: true, index: 2 });
    expect(uploaded).toEqual(ARTIFACT);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
    expect(calls[0]?.body).toBe("payload");
    expect(calls[0]?.url.searchParams.get("append")).toBe("true");
    expect(calls[0]?.url.searchParams.get("index")).toBe("2");
  });

  test("download returns the raw response body as bytes", async () => {
    const { fetch } = mockFetch(() => new Response("binary-body", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const bytes = await client.download(ITEM_PARAMS, { path: ARTIFACT_PATH });
    expect(new TextDecoder().decode(bytes)).toBe("binary-body");
  });

  test("SAS helpers hit write, prefix contentinfo and storageuri paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.includes("prefix/contentinfo") ? CONTENT_INFORMATION_LIST : CONTENT_INFORMATION)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const write = await client.getSas(ITEM_PARAMS, { path: ARTIFACT_PATH });
    expect(write.container).toBe(CONTAINER);
    const prefix = await client.listSasByPrefix(ITEM_PARAMS, { path: "model/" });
    expect(prefix.continuationToken).toBe("info-token");
    const storage = await client.listStorageUriByPrefix(ITEM_PARAMS);
    expect(storage.value?.[0]?.origin).toBe(ORIGIN);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ITEM_PATH}/write`,
      `${ITEM_PATH}/prefix/contentinfo`,
      `${ITEM_PATH}/prefix/contentinfo/storageuri`,
    ]);
  });

  test("batch ingest and batch delete post their bodies to the batch sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("containersas") ? json(ARTIFACT_LIST) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const ingested = await client.batchIngestFromSas(ITEM_PARAMS, CONTAINER_SAS);
    expect(ingested.value).toHaveLength(1);
    await client.batchCreateEmptyArtifacts(ITEM_PARAMS, { paths: [{ path: "a/b" }] });
    await client.deleteBatchMetadata(ITEM_PARAMS, { paths: [{ path: "a/b" }] }, { hardDelete: true });
    await client.deleteMetadataInContainer(ITEM_PARAMS, { hardDelete: false });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ITEM_PATH}/batch/ingest/containersas`,
      `${ITEM_PATH}/batch/metadata`,
      `${ITEM_PATH}/batch/metadata:delete`,
      `${ITEM_PATH}/batch`,
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CONTAINER_SAS);
    expect(calls[2]?.url.searchParams.get("hardDelete")).toBe("true");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(ARTIFACT)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getArtifact(ITEM_PARAMS, { path: ARTIFACT_PATH })).resolves.toEqual(ARTIFACT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError with status and parsed body once exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json(ERROR_BODY, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listInContainer(ITEM_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(ERROR_BODY);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json(ERROR_BODY, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getArtifact(ITEM_PARAMS, { path: ARTIFACT_PATH })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listInContainer(ITEM_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/artifacts")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.listInContainer(ITEM_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listInContainer(ITEM_PARAMS, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(ARTIFACT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getArtifact(ITEM_PARAMS, { path: ARTIFACT_PATH });
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(18);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(18);
    expect(new Set(MCP_TOOLS.map((tool) => tool.operationId)).size).toBe(18);
  });

  test("artifacts_list_in_container handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(ARTIFACT_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "artifacts_list_in_container");
    if (!tool) {
      throw new Error("artifacts_list_in_container tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      workspaceName: WORKSPACE,
      origin: ORIGIN,
      container: CONTAINER,
      path: ARTIFACT_PATH,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ARTIFACT_LIST));
    expect(calls[0]?.url.searchParams.get("path")).toBe(ARTIFACT_PATH);
  });

  test("artifacts_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json(ERROR_BODY, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      workspaceName: WORKSPACE,
      origin: ORIGIN,
      container: CONTAINER,
    };
    const invalid = await server.callTool("artifacts_get", { ...base, path: "../escape" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("artifacts_get", { ...base, path: ARTIFACT_PATH });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("artifacts_upload and artifacts_download round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "POST" ? json(ARTIFACT) : new Response("file-contents", { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      workspaceName: WORKSPACE,
      origin: ORIGIN,
      container: CONTAINER,
    };
    const uploaded = await server.callTool("artifacts_upload", { ...base, content: "hello", path: ARTIFACT_PATH });
    expect(uploaded.isError).toBeUndefined();
    expect(JSON.parse(uploaded.content[0]?.text ?? "{}").artifactId).toBe(ARTIFACT.artifactId);
    const downloaded = await server.callTool("artifacts_download", { ...base, path: ARTIFACT_PATH });
    expect(downloaded.isError).toBeUndefined();
    expect(downloaded.content[0]?.text).toBe("file-contents");
    expect(calls.map((call) => call.method)).toEqual(["POST", "GET"]);
  });

  test("batch and metadata tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("metadata") && url.pathname.includes("batch") ? json(BATCH_RESULT) : json(ARTIFACT)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const workspaceBase = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      workspaceName: WORKSPACE,
    };
    const itemBase = { ...workspaceBase, origin: ORIGIN, container: CONTAINER };
    const batch = await server.callTool("artifacts_batch_get_by_id", {
      ...workspaceBase,
      artifactIds: { artifactIds: ["a/one"] },
    });
    expect(batch.isError).toBeUndefined();
    const created = await server.callTool("artifacts_create", { ...workspaceBase, artifact: ARTIFACT });
    expect(created.isError).toBeUndefined();
    const metadata = await server.callTool("artifacts_get", { ...itemBase, path: ARTIFACT_PATH });
    expect(metadata.isError).toBeUndefined();
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `POST ${ROOT_PATH}/batch/metadata`,
      `POST ${ROOT_PATH}/metadata`,
      `GET ${ITEM_PATH}/metadata`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
