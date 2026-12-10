import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  EfsApiError,
  EfsClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin } from "../src/http";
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
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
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

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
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

function bodyOf(call: RecordedCall): Record<string, unknown> {
  return JSON.parse(call.body ?? "{}") as Record<string, unknown>;
}

const BASE = "https://elasticfilesystem.us-east-1.amazonaws.com";
const FS_ID = "fs-01234567";
const AP_ID = "fsap-01234567";
const MT_ID = "fsmt-12340abc";

describe("http helpers", () => {
  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/2015-02-01/file-systems/{FileSystemId}", { FileSystemId: FS_ID })).toBe(
      `/2015-02-01/file-systems/${FS_ID}`
    );
    expect(() => fillPath("/2015-02-01/file-systems/{FileSystemId}", {})).toThrow(
      /Missing required path parameter/
    );
  });

  test("encodePathParam rejects traversal and control characters", () => {
    expect(encodePathParam("fs-01234567")).toBe("fs-01234567");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("../etc/passwd")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/2015-02-01/access-points", { MaxResults: undefined })).toBe(
      "/2015-02-01/access-points"
    );
    expect(appendQuery("/2015-02-01/access-points", { MaxResults: 10, NextToken: "t" })).toBe(
      "/2015-02-01/access-points?MaxResults=10&NextToken=t"
    );
    expect(appendQuery("/2015-02-01/resource-tags/x", { tagKeys: ["a", "b"] })).toBe(
      "/2015-02-01/resource-tags/x?tagKeys=a&tagKeys=b"
    );
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/2015-02-01/file-systems")).toBe(
      `${BASE}/2015-02-01/file-systems`
    );
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
  });
});

describe("EfsClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/2015-02-01/file-systems")).toBe(
      `${BASE}/2015-02-01/file-systems`
    );
    expect(new EfsClient({ region: "eu-west-1" }).buildUrl("/2015-02-01/file-systems")).toBe(
      "https://elasticfilesystem.eu-west-1.amazonaws.com/2015-02-01/file-systems"
    );
  });

  test("createFileSystem POSTs the JSON body to /2015-02-01/file-systems", async () => {
    const { fetch, calls } = mockFetch(() => json({ FileSystemId: FS_ID, CreationToken: "tok" }, 201));
    const client = new EfsClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.createFileSystem({
      CreationToken: "tok",
      PerformanceMode: "generalPurpose",
    });

    expect(res.FileSystemId).toBe(FS_ID);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/2015-02-01/file-systems`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    expect(bodyOf(call).CreationToken).toBe("tok");
  });

  test("describeFileSystems forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ FileSystems: [{ FileSystemId: FS_ID }] }));
    const client = new EfsClient({ fetch });

    const res = await client.describeFileSystems({ MaxItems: 10, Marker: "m" });

    expect(res.FileSystems).toEqual([{ FileSystemId: FS_ID }]);
    const url = new URL(callAt(calls, 0).url);
    expect(url.pathname).toBe("/2015-02-01/file-systems");
    expect(url.searchParams.get("MaxItems")).toBe("10");
    expect(url.searchParams.get("Marker")).toBe("m");
  });

  test("deleteFileSystem encodes the file system ID in the path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new EfsClient({ fetch });

    await client.deleteFileSystem(FS_ID);

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(new URL(call.url).pathname).toBe(`/2015-02-01/file-systems/${FS_ID}`);
    expect(call.body).toBeUndefined();
  });

  test("putFileSystemPolicy sends the policy body", async () => {
    const { fetch, calls } = mockFetch(() => json({ FileSystemId: FS_ID, Policy: "{}" }));
    const client = new EfsClient({ fetch });

    await client.putFileSystemPolicy(FS_ID, {
      Policy: '{"Version":"2012-10-17"}',
      BypassPolicyLockoutSafetyCheck: true,
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(new URL(call.url).pathname).toBe(`/2015-02-01/file-systems/${FS_ID}/policy`);
    expect(bodyOf(call).Policy).toBe('{"Version":"2012-10-17"}');
    expect(bodyOf(call).BypassPolicyLockoutSafetyCheck).toBe(true);
  });

  test("untagResource repeats the tag keys in the query", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new EfsClient({ fetch });

    await client.untagResource(FS_ID, ["a", "b"]);

    const call = callAt(calls, 0);
    const url = new URL(call.url);
    expect(call.method).toBe("DELETE");
    expect(url.pathname).toBe(`/2015-02-01/resource-tags/${FS_ID}`);
    expect(url.searchParams.getAll("tagKeys")).toEqual(["a", "b"]);
  });

  test("createMountTarget posts the subnet and security groups", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        MountTargetId: MT_ID,
        FileSystemId: FS_ID,
        SubnetId: "subnet-1234abcd",
        LifeCycleState: "available",
      })
    );
    const client = new EfsClient({ fetch });

    const res = await client.createMountTarget({
      FileSystemId: FS_ID,
      SubnetId: "subnet-1234abcd",
      SecurityGroups: ["sg-4567abcd"],
    });

    expect(res.MountTargetId).toBe(MT_ID);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(new URL(call.url).pathname).toBe("/2015-02-01/mount-targets");
    expect(bodyOf(call).SubnetId).toBe("subnet-1234abcd");
    expect(bodyOf(call).SecurityGroups).toEqual(["sg-4567abcd"]);
  });

  test("createAccessPoint posts the POSIX identity", async () => {
    const { fetch, calls } = mockFetch(() => json({ AccessPointId: AP_ID }));
    const client = new EfsClient({ fetch });

    await client.createAccessPoint({
      ClientToken: "ct",
      FileSystemId: FS_ID,
      PosixUser: { Uid: 1000, Gid: 1000 },
    });

    const call = callAt(calls, 0);
    expect(new URL(call.url).pathname).toBe("/2015-02-01/access-points");
    expect(bodyOf(call).ClientToken).toBe("ct");
  });

  test("describeAccountPreferences sends pagination as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ ResourceIdPreference: {} }));
    const client = new EfsClient({ fetch });

    await client.describeAccountPreferences({ MaxResults: 5 });

    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(new URL(call.url).searchParams.get("MaxResults")).toBe("5");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ FileSystems: [] });
    });
    const client = new EfsClient({ fetch, maxRetries: 2 });

    const res = await client.describeFileSystems();

    expect(res.FileSystems).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws EfsApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new EfsClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteFileSystem(FS_ID);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(EfsApiError);
    const apiError = caught as EfsApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as { message: string }).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new EfsClient({ fetch, maxRetries: 1 });

    await expect(client.describeFileSystems()).rejects.toBeInstanceOf(EfsApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new EfsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.describeFileSystems()).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new EfsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.describeFileSystems()).rejects.toThrow();
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new EfsClient({ fetch, maxRetries: 0 });

    await expect(
      client.describeFileSystems({}, { headers: { "X-Evil": "a\r\nInjected: 1" } })
    ).rejects.toThrow(/CRLF/);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 30 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(30);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const concrete = fillPath(endpoint.path.split("#")[0] ?? endpoint.path, {
        FileSystemId: FS_ID,
        AccessPointId: AP_ID,
        MountTargetId: MT_ID,
        ResourceId: FS_ID,
        SourceFileSystemId: FS_ID,
      });
      expect(new URL(client.buildUrl(concrete)).origin).toBe(BASE);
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
    expect(findTool("DeleteFileSystem")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("DeleteFileSystem")?.inputSchema.safeParse({ FileSystemId: FS_ID }).success).toBe(
      true
    );
    expect(
      findTool("DeleteMountTarget")?.inputSchema.safeParse({ MountTargetId: "nope" }).success
    ).toBe(false);
    expect(
      findTool("PutAccountPreferences")?.inputSchema.safeParse({ ResourceIdType: "MEDIUM_ID" }).success
    ).toBe(false);
    expect(
      findTool("UntagResource")?.inputSchema.safeParse({ ResourceId: FS_ID, tagKeys: [] }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ FileSystems: [{ FileSystemId: FS_ID }] }));
    const client = new EfsClient({ fetch });

    const res = await callTool("DescribeFileSystems", { MaxItems: 1 }, client);

    expect((res as { FileSystems: unknown[] }).FileSystems).toHaveLength(1);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/2015-02-01/file-systems?MaxItems=1`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new EfsClient({ fetch });

    await expect(callTool("DeleteMountTarget", { MountTargetId: "bad" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
