import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  JSON_CONTENT_TYPE,
  OPERATION_IDS,
  PaymentCryptographyApiError,
  PaymentCryptographyClient,
  SDK_ENDPOINTS,
  createClient,
  regionEndpoint,
  targetPath,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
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

const BASE = "https://controlplane.payment-cryptography.us-east-1.amazonaws.com";
const KEY_ARN = "arn:aws:payment-cryptography:us-east-2:111122223333:key/1234abcd12ab34cd56ef";
const ALIAS = "alias/ExampleAlias";

describe("PaymentCryptographyClient", () => {
  test("defaults to the us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(regionEndpoint("eu-west-1")).toBe(
      "https://controlplane.payment-cryptography.eu-west-1.amazonaws.com"
    );
    expect(createClient().buildUrl(targetPath("CreateKey"))).toBe(
      `${BASE}/#X-Amz-Target=PaymentCryptographyControlPlane.CreateKey`
    );
    expect(new PaymentCryptographyClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://controlplane.payment-cryptography.eu-west-1.amazonaws.com/"
    );
  });

  test("createAlias POSTs the JSON body with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ Alias: { AliasName: ALIAS, KeyArn: KEY_ARN } }));
    const client = new PaymentCryptographyClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = await client.createAlias({ AliasName: ALIAS, KeyArn: KEY_ARN });

    expect(res.Alias.AliasName).toBe(ALIAS);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=PaymentCryptographyControlPlane.CreateAlias`);
    expect(call.headers.get("X-Amz-Target")).toBe("PaymentCryptographyControlPlane.CreateAlias");
    expect(call.headers.get("Content-Type")).toBe(JSON_CONTENT_TYPE);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ AliasName: ALIAS, KeyArn: KEY_ARN });
  });

  test("createKey returns the created key metadata", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Key: {
          KeyArn: KEY_ARN,
          Enabled: true,
          Exportable: false,
          KeyState: "CREATE_COMPLETE",
          KeyCheckValue: "0123AB",
          KeyCheckValueAlgorithm: "CMAC",
          KeyOrigin: "AWS_PAYMENT_CRYPTOGRAPHY",
          CreateTimestamp: "2024-01-01T00:00:00Z",
          KeyAttributes: {
            KeyAlgorithm: "AES_256",
            KeyClass: "SYMMETRIC_KEY",
            KeyModesOfUse: { Encrypt: true, Decrypt: true },
            KeyUsage: "TR31_K0_KEY_ENCRYPTION_KEY",
          },
        },
      })
    );
    const client = new PaymentCryptographyClient({ fetch });

    const res = await client.createKey({
      Exportable: false,
      KeyAttributes: {
        KeyAlgorithm: "AES_256",
        KeyClass: "SYMMETRIC_KEY",
        KeyModesOfUse: { Encrypt: true, Decrypt: true },
        KeyUsage: "TR31_K0_KEY_ENCRYPTION_KEY",
      },
    });

    expect(res.Key.KeyState).toBe("CREATE_COMPLETE");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(
      "PaymentCryptographyControlPlane.CreateKey"
    );
  });

  test("listKeys paginates through the NextToken query parameter", async () => {
    let page = 0;
    const { fetch, calls } = mockFetch(() => {
      page += 1;
      if (page === 1) {
        return json({ Keys: [{ KeyArn: KEY_ARN }], NextToken: "page-2" });
      }
      return json({ Keys: [{ KeyArn: `${KEY_ARN}x` }] });
    });
    const client = new PaymentCryptographyClient({ fetch });

    const first = await client.listKeys({ MaxResults: 1 });
    const second = await client.listKeys({ MaxResults: 1, NextToken: first.NextToken });

    expect(first.NextToken).toBe("page-2");
    expect(second.Keys).toHaveLength(1);
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/?MaxResults=1#X-Amz-Target=PaymentCryptographyControlPlane.ListKeys`
    );
    expect(callAt(calls, 1).url).toContain("NextToken=page-2");
    expect(JSON.parse(callAt(calls, 1).body ?? "{}")).toEqual({
      MaxResults: 1,
      NextToken: "page-2",
    });
  });

  test("getKey returns the key material and metadata", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Key: {
          KeyArn: KEY_ARN,
          Enabled: true,
          Exportable: true,
          KeyState: "CREATE_COMPLETE",
          KeyCheckValue: "ABCDEF",
          KeyCheckValueAlgorithm: "ANSI_X9_24",
          KeyOrigin: "EXTERNAL",
          CreateTimestamp: "2024-01-01T00:00:00Z",
          KeyAttributes: {
            KeyAlgorithm: "TDES_2KEY",
            KeyClass: "SYMMETRIC_KEY",
            KeyModesOfUse: { Wrap: true, Unwrap: true },
            KeyUsage: "TR31_K0_KEY_ENCRYPTION_KEY",
          },
        },
      })
    );
    const client = new PaymentCryptographyClient({ fetch });

    const res = await client.getKey({ KeyIdentifier: KEY_ARN });

    expect(res.Key.KeyOrigin).toBe("EXTERNAL");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe(
      "PaymentCryptographyControlPlane.GetKey"
    );
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Key: { KeyArn: KEY_ARN } });
    });
    const client = new PaymentCryptographyClient({ fetch, maxRetries: 2 });

    const res = await client.stopKeyUsage({ KeyIdentifier: KEY_ARN });

    expect(res.Key.KeyArn).toBe(KEY_ARN);
    expect(calls).toHaveLength(2);
  });

  test("throws PaymentCryptographyApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "key not found", __type: "ResourceNotFoundException" }, 480)
    );
    const client = new PaymentCryptographyClient({ fetch });

    let caught: unknown;
    try {
      await client.getAlias({ AliasName: ALIAS });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(PaymentCryptographyApiError);
    const apiError = caught as PaymentCryptographyApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("key not found");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new PaymentCryptographyClient({ fetch, maxRetries: 1 });

    await expect(client.deleteAlias({ AliasName: ALIAS })).rejects.toBeInstanceOf(
      PaymentCryptographyApiError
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
    const client = new PaymentCryptographyClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getKey({ KeyIdentifier: KEY_ARN })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, targetPath("ListAliases"))).toBe(
      `${BASE}/#X-Amz-Target=PaymentCryptographyControlPlane.ListAliases`
    );
  });
});

describe("url helpers", () => {
  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/keys", { MaxResults: undefined })).toBe("/keys");
    expect(appendQuery("/keys", { MaxResults: 5 })).toBe("/keys?MaxResults=5");
    expect(appendQuery("/p?x=0#f", { NextToken: "m" })).toBe("/p?x=0&NextToken=m#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation as a unique POST path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_IDS.length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("POST /#X-Amz-Target=PaymentCryptographyControlPlane.CreateAlias")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=PaymentCryptographyControlPlane.UpdateAlias")).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.method === "POST")).toBe(true);
  });

  test("covers the documented twenty control plane operations", () => {
    expect(OPERATION_IDS).toHaveLength(20);
    expect(new Set(OPERATION_IDS).size).toBe(20);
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
    expect(findTool("DeleteKey")?.inputSchema.safeParse({ keyIdentifier: KEY_ARN }).success).toBe(
      true
    );
    expect(findTool("DeleteKey")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DeleteKey")?.inputSchema.safeParse({ keyIdentifier: KEY_ARN, unexpected: 1 }).success
    ).toBe(false);
    expect(
      findTool("DeleteKey")?.inputSchema.safeParse({ keyIdentifier: KEY_ARN, deleteKeyInDays: 1 })
        .success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Alias: { AliasName: ALIAS, KeyArn: KEY_ARN } }));
    const client = new PaymentCryptographyClient({ fetch });

    const res = await callTool("GetAlias", { aliasName: ALIAS }, client);

    expect((res as { Alias: { KeyArn: string } }).Alias.KeyArn).toBe(KEY_ARN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=PaymentCryptographyControlPlane.GetAlias`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ AliasName: ALIAS });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PaymentCryptographyClient({ fetch });

    await expect(callTool("GetKey", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("toRequestBody converts camelCase input to PascalCase JSON", () => {
    expect(toRequestBody({ keyIdentifier: "k", deleteKeyInDays: 7, missing: undefined })).toEqual({
      KeyIdentifier: "k",
      DeleteKeyInDays: 7,
    });
  });
});
