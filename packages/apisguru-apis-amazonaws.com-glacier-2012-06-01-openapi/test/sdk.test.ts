import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  GlacierApiError,
  GlacierClient,
  PATHS,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

const BASE = "https://glacier.us-east-1.amazonaws.com";
const ACCOUNT = "111122223333";
const VAULT = "my-vault";

describe("GlacierClient", () => {
  test("defaults to the us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl(PATHS.vaults, { accountId: ACCOUNT })).toBe(
      `${BASE}/${ACCOUNT}/vaults`
    );
    expect(new GlacierClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://glacier.eu-west-1.amazonaws.com/"
    );
  });

  test("createVault issues a PUT to the vault resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: `/${ACCOUNT}/vaults/${VAULT}` }, 201));
    const client = new GlacierClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.createVault({ accountId: ACCOUNT, vaultName: VAULT });

    expect(res.location).toBe(`/${ACCOUNT}/vaults/${VAULT}`);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/${ACCOUNT}/vaults/${VAULT}`);
    expect(call.method).toBe("PUT");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call.body).toBeUndefined();
  });

  test("listVaults keeps pagination params in the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Marker: "m2", VaultList: [] }));
    const client = new GlacierClient({ fetch });

    const res = await client.listVaults({ accountId: ACCOUNT, limit: 10, marker: "m1" });

    expect(res.Marker).toBe("m2");
    expect(callAt(calls, 0).url).toBe(`${BASE}/${ACCOUNT}/vaults?marker=m1&limit=10`);
  });

  test("uploadArchive posts the body with description and tree-hash headers", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ archiveId: "arch-1", checksum: "abc", location: "/x" }, 201)
    );
    const client = new GlacierClient({ fetch });

    const res = await client.uploadArchive({
      accountId: ACCOUNT,
      vaultName: VAULT,
      body: { body: "payload" },
      archiveDescription: "first",
      treeHash: "a".repeat(64),
    });

    expect(res.archiveId).toBe("arch-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/${ACCOUNT}/vaults/${VAULT}/archives`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("x-amz-archive-description")).toBe("first");
    expect(call.headers.get("x-amz-sha256-tree-hash")).toBe("a".repeat(64));
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect((JSON.parse(call.body ?? "{}") as JsonObject).body).toBe("payload");
  });

  test("addTagsToVault appends the operation selector as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new GlacierClient({ fetch });

    await client.addTagsToVault({ accountId: ACCOUNT, vaultName: VAULT, Tags: { team: "platform" } });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/${ACCOUNT}/vaults/${VAULT}/tags?operation=add`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ Tags: { team: "platform" } });
  });

  test("removeTagsFromVault uses the remove selector and sends TagKeys", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new GlacierClient({ fetch });

    await client.removeTagsFromVault({
      accountId: ACCOUNT,
      vaultName: VAULT,
      TagKeys: ["team", "env"],
    });

    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/${ACCOUNT}/vaults/${VAULT}/tags?operation=remove`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ TagKeys: ["team", "env"] });
  });

  test("getJobOutput forwards a byte range header", async () => {
    const { fetch, calls } = mockFetch(() => json({ body: "data", status: 200 }));
    const client = new GlacierClient({ fetch });

    const res = await client.getJobOutput({
      accountId: ACCOUNT,
      vaultName: VAULT,
      jobId: "job-1",
      range: "bytes=0-1048575",
    });

    expect(res.status).toBe(200);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/${ACCOUNT}/vaults/${VAULT}/jobs/job-1/output`);
    expect(call.headers.get("Range")).toBe("bytes=0-1048575");
  });

  test("path parameters are URL-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GlacierClient({ fetch });

    await client.describeVault({ accountId: ACCOUNT, vaultName: "a b/c" });

    expect(callAt(calls, 0).url).toBe(`${BASE}/${ACCOUNT}/vaults/a%20b%2Fc`);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/x", { a: undefined })).toBe("/x");
    expect(appendQuery("/x", { a: "1" })).toBe("/x?a=1");
    expect(appendQuery("/x#T", { a: "1" })).toBe("/x?a=1#T");
    expect(appendQuery("/x?y=0#T", { a: "1" })).toBe("/x?y=0&a=1#T");
    expect(appendQuery("/x", { a: "" })).toBe("/x");
  });

  test("retries on 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("throttled", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ Tags: { team: "platform" } });
    });
    const client = new GlacierClient({ fetch, maxRetries: 2 });

    const res = await client.listTagsForVault({ accountId: ACCOUNT, vaultName: VAULT });

    expect(res.Tags?.["team"]).toBe("platform");
    expect(calls).toHaveLength(2);
  });

  test("throws GlacierApiError with the parsed body on a non-retryable 404", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: "ResourceNotFoundException", message: "no vault" }, 404)
    );
    const client = new GlacierClient({ fetch });

    let caught: unknown;
    try {
      await client.deleteVault({ accountId: ACCOUNT, vaultName: VAULT });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(GlacierApiError);
    const apiError = caught as GlacierApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.code).toBe("ResourceNotFoundException");
    expect((apiError.body as JsonObject).message).toBe("no vault");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 500 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("boom", { status: 500 }));
    const client = new GlacierClient({ fetch, maxRetries: 1 });

    await expect(
      client.abortMultipartUpload({ accountId: ACCOUNT, vaultName: VAULT, uploadId: "u1" })
    ).rejects.toBeInstanceOf(GlacierApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new GlacierClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.createVault({ accountId: ACCOUNT, vaultName: VAULT })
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
    const client = new GlacierClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(
      client.deleteVault({ accountId: ACCOUNT, vaultName: VAULT })
    ).rejects.toThrow();
  });

  test("refuses to resolve a template with a missing path parameter", () => {
    const client = createClient();
    expect(() => client.buildUrl(PATHS.archive, { accountId: ACCOUNT })).toThrow(
      /Missing path parameter: vaultName/
    );
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 33 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(33);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(33);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toMatch(/^(GET|POST|PUT|DELETE)$/);
      expect(endpoint.path.startsWith("/{accountId}/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("every endpoint is dispatchable against the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = client.buildUrl(endpoint.path, {
        accountId: ACCOUNT,
        vaultName: VAULT,
        uploadId: "u",
        archiveId: "a",
        jobId: "j",
        lockId: "l",
      });
      const parsed = new URL(url);
      expect(parsed.origin).toBe(BASE);
      expect(parsed.pathname.startsWith(`/${ACCOUNT}`)).toBe(true);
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
    const listVaults = findTool("ListVaults");
    expect(listVaults).toBeDefined();
    expect(listVaults?.inputSchema.safeParse({}).success).toBe(false);
    expect(listVaults?.inputSchema.safeParse({ accountId: "-" }).success).toBe(true);
    expect(listVaults?.inputSchema.safeParse({ accountId: "not/an/id" }).success).toBe(false);
    expect(findTool("CreateVault")?.inputSchema.safeParse({ accountId: ACCOUNT }).success).toBe(
      false
    );
    expect(
      findTool("CreateVault")?.inputSchema.safeParse({ accountId: ACCOUNT, vaultName: "bad name" })
        .success
    ).toBe(false);
    expect(findTool("GetJobOutput")?.inputSchema.safeParse({
      accountId: ACCOUNT,
      vaultName: VAULT,
      jobId: "j",
      range: "nope",
    }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ VaultList: [{ VaultName: VAULT, VaultARN: "arn:aws:glacier:us-east-1:1:vaults/x" }] })
    );
    const client = new GlacierClient({ fetch });

    const res = await callTool("ListVaults", { accountId: ACCOUNT, limit: 2 }, client);

    const vaults = (res as { VaultList?: Array<{ VaultName?: string }> }).VaultList ?? [];
    expect(vaults[0]?.VaultName).toBe(VAULT);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/${ACCOUNT}/vaults?limit=2`);
    expect(call.method).toBe("GET");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GlacierClient({ fetch });

    await expect(callTool("CreateVault", { accountId: ACCOUNT }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
