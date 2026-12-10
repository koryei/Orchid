import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  EbsApiError,
  EbsClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin, splitTemplate } from "../src/url";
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
    headers: { "Content-Type": "application/json" },
  });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://ebs.us-east-1.amazonaws.com";
const SNAPSHOT_ID = "snap-0123456789abcdef0";

describe("URL helpers", () => {
  test("splitTemplate separates the documented fragment into query keys", () => {
    expect(splitTemplate("/snapshots/{snapshotId}/blocks/{blockIndex}#blockToken")).toEqual({
      path: "/snapshots/{snapshotId}/blocks/{blockIndex}",
      fragmentKeys: ["blockToken"],
    });
    expect(splitTemplate("/snapshots").fragmentKeys).toEqual([]);
    expect(
      splitTemplate(
        "/snapshots/{snapshotId}/blocks/{blockIndex}#x-amz-Data-Length&x-amz-Checksum&x-amz-Checksum-Algorithm"
      ).fragmentKeys
    ).toEqual(["x-amz-Data-Length", "x-amz-Checksum", "x-amz-Checksum-Algorithm"]);
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/snapshots/{snapshotId}", { snapshotId: SNAPSHOT_ID })).toBe(
      `/snapshots/${SNAPSHOT_ID}`
    );
    expect(() => fillPath("/snapshots/{snapshotId}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("block-1")).toBe("block-1");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/snapshots/x/blocks", { maxResults: undefined })).toBe(
      "/snapshots/x/blocks"
    );
    expect(appendQuery("/snapshots/x/blocks", { maxResults: 500, pageToken: "tok" })).toBe(
      "/snapshots/x/blocks?maxResults=500&pageToken=tok"
    );
    expect(appendQuery("/snapshots/x/blocks", { tagKeys: ["a", "b"] })).toBe(
      "/snapshots/x/blocks?tagKeys=a&tagKeys=b"
    );
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/snapshots")).toBe(`${BASE}/snapshots`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("EbsClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/snapshots")).toBe(`${BASE}/snapshots`);
    expect(new EbsClient({ region: "eu-west-1" }).buildUrl("/snapshots")).toBe(
      "https://ebs.eu-west-1.amazonaws.com/snapshots"
    );
  });

  test("startSnapshot POSTs the JSON body to /snapshots", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ SnapshotId: SNAPSHOT_ID, Status: "pending", VolumeSize: 8 }, 201)
    );
    const client = new EbsClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.startSnapshot({ VolumeSize: 8, Description: "first" });

    expect(res.SnapshotId).toBe(SNAPSHOT_ID);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/snapshots`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.VolumeSize).toBe(8);
    expect(sent.Description).toBe("first");
  });

  test("getSnapshotBlock passes blockToken as query and encodes the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ BlockData: "AAAA" }));
    const client = new EbsClient({ fetch });

    const res = await client.getSnapshotBlock({
      snapshotId: SNAPSHOT_ID,
      blockIndex: 4,
      blockToken: "dG9rZW4=",
    });

    expect(res.BlockData).toBe("AAAA");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(
      `${BASE}/snapshots/${SNAPSHOT_ID}/blocks/4?blockToken=${encodeURIComponent("dG9rZW4=")}`
    );
  });

  test("putSnapshotBlock sends the required headers and block payload", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 201));
    const client = new EbsClient({ fetch });

    await client.putSnapshotBlock({
      snapshotId: SNAPSHOT_ID,
      blockIndex: 0,
      dataLength: 524288,
      checksum: "c2hhMjU2",
      blockData: "ZGF0YQ==",
      progress: 50,
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.headers.get("x-amz-Data-Length")).toBe("524288");
    expect(call.headers.get("x-amz-Checksum")).toBe("c2hhMjU2");
    expect(call.headers.get("x-amz-Checksum-Algorithm")).toBe("SHA256");
    expect(call.headers.get("x-amz-Progress")).toBe("50");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).BlockData).toBe("ZGF0YQ==");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/snapshots/${SNAPSHOT_ID}/blocks/0`);
    expect(url.searchParams.get("x-amz-Data-Length")).toBe("524288");
  });

  test("completeSnapshot sends the changed block count header", async () => {
    const { fetch, calls } = mockFetch(() => json({ Status: "completed" }, 202));
    const client = new EbsClient({ fetch });

    const res = await client.completeSnapshot({ snapshotId: SNAPSHOT_ID, changedBlocksCount: 3 });

    expect(res.Status).toBe("completed");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.headers.get("x-amz-ChangedBlocksCount")).toBe("3");
    expect(new URL(call.url).pathname).toBe(`/snapshots/completion/${SNAPSHOT_ID}`);
    expect(new URL(call.url).searchParams.get("x-amz-ChangedBlocksCount")).toBe("3");
  });

  test("listChangedBlocks keeps pagination in the query", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ChangedBlocks: [{ BlockIndex: 1 }], NextToken: "next" })
    );
    const client = new EbsClient({ fetch });

    const res = await client.listChangedBlocks({
      secondSnapshotId: SNAPSHOT_ID,
      firstSnapshotId: "snap-ffff",
      maxResults: 100,
    });

    expect(res.NextToken).toBe("next");
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/snapshots/${SNAPSHOT_ID}/changedblocks`);
    expect(url.searchParams.get("firstSnapshotId")).toBe("snap-ffff");
    expect(url.searchParams.get("maxResults")).toBe("100");
  });

  test("listSnapshotBlocks forwards the string pagination aliases", async () => {
    const { fetch, calls } = mockFetch(() => json({ Blocks: [] }));
    const client = new EbsClient({ fetch });

    await client.listSnapshotBlocks({
      snapshotId: SNAPSHOT_ID,
      MaxResults: "200",
      NextToken: "abc",
      startingBlockIndex: 0,
    });

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/snapshots/${SNAPSHOT_ID}/blocks`);
    expect(url.searchParams.get("MaxResults")).toBe("200");
    expect(url.searchParams.get("NextToken")).toBe("abc");
    expect(url.searchParams.get("startingBlockIndex")).toBe("0");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Blocks: [] });
    });
    const client = new EbsClient({ fetch, maxRetries: 2 });

    const res = await client.listSnapshotBlocks({ snapshotId: SNAPSHOT_ID });

    expect(res.Blocks).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws EbsApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new EbsClient({ fetch });

    let caught: unknown;
    try {
      await client.startSnapshot({ VolumeSize: 1 });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(EbsApiError);
    const apiError = caught as EbsApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new EbsClient({ fetch, maxRetries: 1 });

    await expect(client.listSnapshotBlocks({ snapshotId: SNAPSHOT_ID })).rejects.toBeInstanceOf(
      EbsApiError
    );
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new EbsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.listSnapshotBlocks({ snapshotId: SNAPSHOT_ID })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new EbsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.listSnapshotBlocks({ snapshotId: SNAPSHOT_ID })).rejects.toThrow();
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const concrete = fillPath(parts.path, {
        snapshotId: SNAPSHOT_ID,
        secondSnapshotId: SNAPSHOT_ID,
        blockIndex: 0,
      });
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 6 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(6);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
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
    expect(findTool("GetSnapshotBlock")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("GetSnapshotBlock")?.inputSchema.safeParse({
        snapshotId: "not-a-snapshot",
        blockIndex: 0,
        blockToken: "tok",
      }).success
    ).toBe(false);
    expect(findTool("StartSnapshot")?.inputSchema.safeParse({ VolumeSize: 0 }).success).toBe(false);
    expect(findTool("StartSnapshot")?.inputSchema.safeParse({ VolumeSize: 1 }).success).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Blocks: [{ BlockIndex: 0 }] }));
    const client = new EbsClient({ fetch });

    const res = await callTool("ListSnapshotBlocks", { snapshotId: SNAPSHOT_ID }, client);

    expect((res as { Blocks?: unknown[] }).Blocks).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/snapshots/${SNAPSHOT_ID}/blocks`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new EbsClient({ fetch });

    await expect(callTool("GetSnapshotBlock", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
