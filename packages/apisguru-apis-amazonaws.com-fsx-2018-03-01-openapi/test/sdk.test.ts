import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  FsxApiError,
  FsxClient,
  SDK_ENDPOINTS,
  TARGET_PREFIX,
  createClient,
  type FsxOperationId,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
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

const BASE = "https://fsx.us-east-1.amazonaws.com";
const TARGET = `${TARGET_PREFIX}.`;
const FS_ID = "fs-0123456789abcdef0";
const VOL_ID = "fsvol-0123456789abcdef0";
const BACKUP_ID = "backup-0123456789abcdef0";
const SVM_ID = "svm-0123456789abcdef0";
const SNAP_ID = "fsvolsnap-0123456789abcdef0";
const ARN = "arn:aws:fsx:us-east-1:012345678912:file-system/fs-0123456789abcdef0";

describe("FsxClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new FsxClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://fsx.eu-west-1.amazonaws.com/"
    );
    expect(new FsxClient({ baseUrl: "https://fsx.cn-north-1.amazonaws.com.cn/" }).buildUrl("/")).toBe(
      "https://fsx.cn-north-1.amazonaws.com.cn/"
    );
  });

  test("describeFileSystems POSTs JSON with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ FileSystems: [{ FileSystemId: FS_ID, Lifecycle: "AVAILABLE" }] })
    );
    const client = new FsxClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.describeFileSystems({ FileSystemIds: [FS_ID] });

    expect(res.FileSystems?.[0]?.Lifecycle).toBe("AVAILABLE");
    expect(calls).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AWSSimbaAPIService_v20180301.DescribeFileSystems`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call.headers.get("X-Amz-Target")).toBe(`${TARGET}DescribeFileSystems`);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.FileSystemIds).toEqual([FS_ID]);
  });

  test("paginated operations keep MaxResults and NextToken in the query string", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Backups: [{ BackupId: BACKUP_ID }], NextToken: "t2" })
    );
    const client = new FsxClient({ fetch });

    const res = await client.describeBackups({ MaxResults: 5, NextToken: "t1" });

    expect(res.NextToken).toBe("t2");
    expect(res.Backups?.[0]?.BackupId).toBe(BACKUP_ID);
    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.searchParams.get("MaxResults")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("t1");
    expect(url.hash).toBe(`#X-Amz-Target=${TARGET}DescribeBackups`);
  });

  test("non-paginated operations never append a query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Backup: { BackupId: BACKUP_ID } }));
    const client = new FsxClient({ fetch });

    await client.createBackup({ FileSystemId: FS_ID, MaxResults: 3 });

    expect(callAt(calls, 0).url).toBe(
      `${BASE}/#X-Amz-Target=AWSSimbaAPIService_v20180301.CreateBackup`
    );
  });

  test("appendQuery leaves paths without params untouched", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Volumes: [{ VolumeId: VOL_ID, Lifecycle: "AVAILABLE" }] });
    });
    const client = new FsxClient({ fetch, maxRetries: 2 });

    const res = await client.describeVolumes({ VolumeIds: [VOL_ID] });

    expect(res.Volumes?.[0]?.Lifecycle).toBe("AVAILABLE");
    expect(calls).toHaveLength(2);
  });

  test("throws FsxApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Message: "denied", __type: "AccessDeniedException" }, 403)
    );
    const client = new FsxClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteBackup({ BackupId: BACKUP_ID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(FsxApiError);
    const apiError = caught as FsxApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).Message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new FsxClient({ fetch, maxRetries: 1 });

    await expect(client.deleteVolume({ VolumeId: VOL_ID })).rejects.toBeInstanceOf(FsxApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new FsxClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.describeSnapshots({})).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new FsxClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.tagResource({ ResourceARN: ARN })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });

  test("invoke rejects unknown operation ids", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new FsxClient({ fetch });
    const bogus = "NotAnOperation" as FsxOperationId;
    await expect(client.invoke(bogus, {})).rejects.toThrow(/Unknown FSx operation/);
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=${TARGET}${endpoint.operationId}`);
      expect(endpoint.method).toBe("POST");
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 41 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(41);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(41);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(`/#X-Amz-Target=${TARGET}${endpoint.operationId}`);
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
    expect(findTool("DescribeFileSystems")?.inputSchema.safeParse({ FileSystemIds: ["nope"] }).success).toBe(false);
    expect(findTool("DescribeFileSystems")?.inputSchema.safeParse({ FileSystemIds: [FS_ID] }).success).toBe(true);
    expect(findTool("ListTagsForResource")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("ListTagsForResource")?.inputSchema.safeParse({ ResourceARN: ARN }).success).toBe(true);
    expect(findTool("DeleteBackup")?.inputSchema.safeParse({ BackupId: "backup-zzz" }).success).toBe(false);
    expect(
      findTool("TagResource")?.inputSchema.safeParse({ ResourceARN: ARN, Tags: [] }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Snapshot: { SnapshotId: SNAP_ID, Name: "snap-1", Lifecycle: "CREATING" } })
    );
    const client = new FsxClient({ fetch });

    const res = await callTool("CreateSnapshot", { Name: "snap-1", VolumeId: VOL_ID }, client);

    const snapshot = (res as JsonObject).Snapshot as JsonObject | undefined;
    expect(snapshot?.Name).toBe("snap-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AWSSimbaAPIService_v20180301.CreateSnapshot`);
    expect(call.method).toBe("POST");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Name).toBe("snap-1");
    expect(sent.VolumeId).toBe(VOL_ID);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FsxClient({ fetch });

    await expect(callTool("DeleteVolume", {}, client)).rejects.toThrow();
    await expect(callTool("DeleteStorageVirtualMachine", { StorageVirtualMachineId: "x" }, client)).rejects.toThrow();
    expect(findTool("DeleteStorageVirtualMachine")?.inputSchema.safeParse({ StorageVirtualMachineId: SVM_ID }).success).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
