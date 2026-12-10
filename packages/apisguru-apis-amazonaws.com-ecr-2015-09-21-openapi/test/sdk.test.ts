import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  EcrApiError,
  EcrClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery } from "../src/query";
import { resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://api.ecr.us-east-1.amazonaws.com";
const REPO_ARN = "arn:aws:ecr:us-east-1:123456789012:repository/ubuntu";
const UPLOAD_ID = "6b3c1e2a-1111-2222-3333-444455556666";

describe("EcrClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.ListImages")).toBe(
      `${BASE}/#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.ListImages`
    );
    expect(new EcrClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://api.ecr.eu-west-1.amazonaws.com/"
    );
  });

  test("createRepository POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ repository: { repositoryName: "ubuntu" } }));
    const client = new EcrClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createRepository({ repositoryName: "ubuntu", imageTagMutability: "IMMUTABLE" });

    expect(res.repository?.repositoryName).toBe("ubuntu");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.CreateRepository`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(
      "AmazonEC2ContainerRegistry_V20150921.CreateRepository"
    );
    expect(call.headers.get("Content-Type")).toBe("application/x-amz-json-1.1");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.repositoryName).toBe("ubuntu");
    expect(sent.imageTagMutability).toBe("IMMUTABLE");
  });

  test("describeImages keeps pagination params in the query string before the fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({ imageDetails: [], nextToken: "tok-2" }));
    const client = new EcrClient({ fetch });

    const res = await client.describeImages({ repositoryName: "ubuntu", maxResults: 5, nextToken: "tok-1" });

    expect(res.nextToken).toBe("tok-2");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?maxResults=5&nextToken=tok-1#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.DescribeImages`
    );
    expect((JSON.parse(call.body ?? "{}") as JsonObject).repositoryName).toBe("ubuntu");
  });

  test("getAuthorizationToken sends an operation selector with no pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ authorizationData: [{ proxyEndpoint: "https://1.dkr.ecr.us-east-1.amazonaws.com" }] }));

    const res = await new EcrClient({ fetch }).getAuthorizationToken();

    expect(res.authorizationData?.[0]?.proxyEndpoint).toBe(
      "https://1.dkr.ecr.us-east-1.amazonaws.com"
    );
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.GetAuthorizationToken`);
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/#T", { a: undefined })).toBe("/#T");
    expect(appendQuery("/#T", { a: "1" })).toBe("/?a=1#T");
    expect(appendQuery("/?x=0#T", { a: "1" })).toBe("/?x=0&a=1#T");
    expect(appendQuery("/plain", { a: "1" })).toBe("/plain?a=1");
  });

  test("retries on a 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ tags: [{ Key: "team", Value: "platform" }] });
    });

    const res = await new EcrClient({ fetch, maxRetries: 2 }).listTagsForResource({
      resourceArn: REPO_ARN,
    });

    expect(res.tags?.[0]?.Key).toBe("team");
    expect(calls).toHaveLength(2);
  });

  test("throws EcrApiError with the parsed body on a non-retryable 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "RepositoryNotFoundException", message: "missing" }, 400)
    );

    let caught: unknown;
    try {
      await new EcrClient({ fetch }).describeRepositories({ repositoryNames: ["ubuntu"] });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(EcrApiError);
    const apiError = caught as EcrApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("RepositoryNotFoundException");
    expect((apiError.body as JsonObject).message).toBe("missing");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));

    await expect(
      new EcrClient({ fetch, maxRetries: 1 }).deleteRepository({ repositoryName: "ubuntu" })
    ).rejects.toBeInstanceOf(EcrApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );

    await expect(
      new EcrClient({ fetch, timeoutMs: 1, maxRetries: 0 }).initiateLayerUpload({
        repositoryName: "ubuntu",
      })
    ).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new EcrClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.completeLayerUpload({
      repositoryName: "ubuntu",
      uploadId: UPLOAD_ID,
      layerDigests: ["sha256:abc"],
    })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.PutImage")).toBe(
      `${BASE}/#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.PutImage`
    );
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${endpoint.operationId}`);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 41 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(41);
    expect(OPERATION_IDS).toHaveLength(41);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(41);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path.startsWith(`/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.`)).toBe(true);
      expect(endpoint.path.endsWith(endpoint.operationId)).toBe(true);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("CreateRepository")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("CreateRepository")?.inputSchema.safeParse({ repositoryName: "ubuntu" }).success).toBe(true);
    expect(findTool("DeleteRepository")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DescribeImages")?.inputSchema.safeParse({ repositoryName: "ubuntu", maxResults: 5000 }).success).toBe(false);
    expect(findTool("StartImageScan")?.inputSchema.safeParse({ repositoryName: "ubuntu" }).success).toBe(false);
    expect(findTool("UploadLayerPart")?.inputSchema.safeParse({
      repositoryName: "ubuntu",
      uploadId: "not-a-uuid",
      partFirstByte: 0,
      partLastByte: 1,
      layerPartBlob: "",
    }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ imageIds: [{ imageTag: "latest" }] })
    );
    const client = new EcrClient({ fetch });

    const res = await callTool(
      "ListImages",
      { repositoryName: "ubuntu", maxResults: 2, filter: { tagStatus: "TAGGED" } },
      client
    );

    const ids = (res as { imageIds?: Array<{ imageTag?: string }> }).imageIds ?? [];
    expect(ids[0]?.imageTag).toBe("latest");
    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/?maxResults=2#X-Amz-Target=AmazonEC2ContainerRegistry_V20150921.ListImages`
    );
    expect(call.method).toBe("POST");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).filter).toEqual({ tagStatus: "TAGGED" });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new EcrClient({ fetch });

    await expect(callTool("GetRepositoryPolicy", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
