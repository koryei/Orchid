import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  JSON_CONTENT_TYPE,
  KmsApiError,
  KmsClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
  regionEndpoint,
  targetPath,
  type JsonObject,
} from "../src/client";
import { appendQuery, expandPath, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools, toRequestBody } from "../src/mcp";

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

const BASE = "https://kms.us-east-1.amazonaws.com";
const KEY_ARN = "arn:aws:kms:us-east-2:111122223333:key/1234abcd-12ab-34cd-56ef-1234567890ab";

describe("KmsClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(regionEndpoint("eu-west-1")).toBe("https://kms.eu-west-1.amazonaws.com");
    expect(createClient().buildUrl(targetPath("Encrypt"))).toBe(
      `${BASE}/#X-Amz-Target=TrentService.Encrypt`
    );
    expect(new KmsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://kms.eu-west-1.amazonaws.com/"
    );
  });

  test("encrypt POSTs the JSON body with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ CiphertextBlob: "Y2lwaGVy", KeyId: KEY_ARN, EncryptionAlgorithm: "SYMMETRIC_DEFAULT" })
    );
    const client = new KmsClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.encrypt({ KeyId: KEY_ARN, Plaintext: "aGVsbG8=" });

    expect(res.KeyId).toBe(KEY_ARN);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=TrentService.Encrypt`);
    expect(call.headers.get("X-Amz-Target")).toBe("TrentService.Encrypt");
    expect(call.headers.get("Content-Type")).toBe(JSON_CONTENT_TYPE);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ KeyId: KEY_ARN, Plaintext: "aGVsbG8=" });
  });

  test("decrypt returns the plaintext and key id", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ KeyId: KEY_ARN, Plaintext: "aGVsbG8=", EncryptionAlgorithm: "SYMMETRIC_DEFAULT" })
    );
    const client = new KmsClient({ fetch });

    const res = await client.decrypt({ CiphertextBlob: "Y2lwaGVy" });

    expect(res.Plaintext).toBe("aGVsbG8=");
    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe("TrentService.Decrypt");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ CiphertextBlob: "Y2lwaGVy" });
  });

  test("describeKey returns key metadata", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ KeyMetadata: { KeyId: "k-1", Arn: KEY_ARN, KeyState: "Enabled" } })
    );
    const client = new KmsClient({ fetch });

    const res = await client.describeKey({ KeyId: KEY_ARN });

    expect(res.KeyMetadata?.KeyState).toBe("Enabled");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe("TrentService.DescribeKey");
  });

  test("listKeys paginates through the marker", async () => {
    let page = 0;
    const { fetch, calls } = mockFetch(() => {
      page += 1;
      if (page === 1) {
        return json({ Keys: [{ KeyId: "k-1" }], Truncated: true, NextMarker: "m-2" });
      }
      return json({ Keys: [{ KeyId: "k-2" }], Truncated: false });
    });
    const client = new KmsClient({ fetch });

    const first = await client.listKeys({ Limit: 1 });
    const second = await client.listKeys({ Limit: 1, Marker: first.NextMarker });

    expect(first.NextMarker).toBe("m-2");
    expect(second.Keys?.[0]?.KeyId).toBe("k-2");
    expect(JSON.parse(callAt(calls, 1).body ?? "{}")).toEqual({ Limit: 1, Marker: "m-2" });
  });

  test("generateDataKey returns a plaintext and an encrypted data key", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ CiphertextBlob: "ZW5j", Plaintext: "cGxhaW4=", KeyId: KEY_ARN })
    );
    const client = new KmsClient({ fetch });

    const res = await client.generateDataKey({ KeyId: KEY_ARN, KeySpec: "AES_256" });

    expect(res.Plaintext).toBe("cGxhaW4=");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe("TrentService.GenerateDataKey");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ KeyRotationEnabled: true });
    });
    const client = new KmsClient({ fetch, maxRetries: 2 });

    const res = await client.getKeyRotationStatus({ KeyId: KEY_ARN });

    expect(res.KeyRotationEnabled).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("throws KmsApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "NotFoundException", message: "key not found" }, 480)
    );
    const client = new KmsClient({ fetch });

    let caught: unknown;
    try {
      await client.describeKey({ KeyId: KEY_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(KmsApiError);
    const apiError = caught as KmsApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("key not found");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new KmsClient({ fetch, maxRetries: 1 });

    await expect(client.enableKey({ KeyId: KEY_ARN })).rejects.toBeInstanceOf(KmsApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new KmsClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.sign({
      KeyId: KEY_ARN,
      Message: "aGk=",
      SigningAlgorithm: "RSASSA_PSS_SHA_256",
    })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new KmsClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.describeKey({ KeyId: KEY_ARN })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, targetPath("ListKeys"))).toBe(
      `${BASE}/#X-Amz-Target=TrentService.ListKeys`
    );
  });
});

describe("url helpers", () => {
  test("expandPath encodes values and rejects traversal", () => {
    expect(expandPath("/keys/{keyId}/tags", { keyId: "a b" })).toBe("/keys/a%20b/tags");
    expect(() => expandPath("/keys/{keyId}", {})).toThrow(/Missing path parameter/);
    expect(() => expandPath("/keys/{keyId}", { keyId: ".." })).toThrow(/Invalid path parameter/);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/keys", { limit: undefined })).toBe("/keys");
    expect(appendQuery("/keys", { limit: 5 })).toBe("/keys?limit=5");
    expect(appendQuery("/p?x=0#f", { marker: "m" })).toBe("/p?x=0&marker=m#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation as a unique POST path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_IDS.length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("POST /#X-Amz-Target=TrentService.Encrypt")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=TrentService.VerifyMac")).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.method === "POST")).toBe(true);
  });

  test("covers the documented fifty KMS operations", () => {
    expect(OPERATION_IDS).toHaveLength(50);
    expect(new Set(OPERATION_IDS).size).toBe(50);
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

  test("input schemas are strict and reject invalid payloads", () => {
    expect(findTool("Encrypt")?.inputSchema.safeParse({ keyId: KEY_ARN }).success).toBe(false);
    expect(
      findTool("Encrypt")?.inputSchema.safeParse({ keyId: KEY_ARN, plaintext: "aGk=" }).success
    ).toBe(true);
    expect(
      findTool("Encrypt")?.inputSchema.safeParse({
        keyId: KEY_ARN,
        plaintext: "aGk=",
        unexpected: 1,
      }).success
    ).toBe(false);
    expect(
      findTool("ScheduleKeyDeletion")?.inputSchema.safeParse({
        keyId: KEY_ARN,
        pendingWindowInDays: 3,
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ KeyId: KEY_ARN, CiphertextBlob: "ZW5j", EncryptionAlgorithm: "SYMMETRIC_DEFAULT" })
    );
    const client = new KmsClient({ fetch });

    const res = await callTool("Encrypt", { keyId: KEY_ARN, plaintext: "aGk=" }, client);

    expect((res as { CiphertextBlob?: string }).CiphertextBlob).toBe("ZW5j");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=TrentService.Encrypt`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ KeyId: KEY_ARN, Plaintext: "aGk=" });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KmsClient({ fetch });

    await expect(callTool("DescribeKey", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("toRequestBody converts camelCase input to PascalCase JSON", () => {
    expect(toRequestBody({ keyId: "k", pendingWindowInDays: 7, missing: undefined })).toEqual({
      KeyId: "k",
      PendingWindowInDays: 7,
    });
  });
});
