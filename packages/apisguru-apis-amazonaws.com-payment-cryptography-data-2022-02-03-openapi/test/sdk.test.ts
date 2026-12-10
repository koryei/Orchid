import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  PaymentCryptographyDataApiError,
  PaymentCryptographyDataClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { encodePathParam, fillPath, resolveSameOrigin } from "../src/url";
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

const BASE = "https://dataplane.payment-cryptography.us-east-1.amazonaws.com";
const KEY_ARN = "arn:aws:payment-cryptography:us-east-1:123456789012:key/abcdefghijklmnop";
const KEY_ALIAS = "alias/payment-data";

describe("PaymentCryptographyDataClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/mac/generate")).toBe(`${BASE}/mac/generate`);
    expect(new PaymentCryptographyDataClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://dataplane.payment-cryptography.eu-west-1.amazonaws.com/"
    );
  });

  test("encryptData POSTs JSON to the templated key path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ CipherText: "0011", KeyArn: KEY_ARN, KeyCheckValue: "AABBCC" })
    );
    const client = new PaymentCryptographyDataClient({
      fetch,
      headers: { "X-Amz-Security-Token": "session" },
    });

    const res = await client.encryptData(KEY_ALIAS, {
      EncryptionAttributes: { Symmetric: { Mode: "CBC" } },
      PlainText: "0123456789ABCDEF",
    });

    expect(res.KeyCheckValue).toBe("AABBCC");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/keys/${KEY_ALIAS}/encrypt`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(call.headers.get("X-Amz-Target")).toBe("PaymentCryptographyData.EncryptData");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect((sent.PlainText as string).length).toBe(16);
  });

  test("decryptData keeps the ARN separators readable in the path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ KeyArn: KEY_ARN, KeyCheckValue: "DDEEFF", PlainText: "0123456789ABCDEF" })
    );
    const client = new PaymentCryptographyDataClient({ fetch });

    const res = await client.decryptData(KEY_ARN, {
      CipherText: "0011223344556677",
      DecryptionAttributes: { Symmetric: { Mode: "ECB" } },
    });

    expect(res.PlainText).toBe("0123456789ABCDEF");
    expect(callAt(calls, 0).url).toBe(`${BASE}/keys/${KEY_ARN}/decrypt`);
  });

  test("reEncryptData uses the incoming key identifier in the path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ CipherText: "0011", KeyArn: KEY_ARN, KeyCheckValue: "112233" })
    );
    const client = new PaymentCryptographyDataClient({ fetch });

    await client.reEncryptData(KEY_ALIAS, {
      CipherText: "0011223344556677",
      IncomingEncryptionAttributes: { Symmetric: { Mode: "CBC" } },
      OutgoingEncryptionAttributes: { Symmetric: { Mode: "ECB" } },
      OutgoingKeyIdentifier: KEY_ARN,
    });

    expect(callAt(calls, 0).url).toBe(`${BASE}/keys/${KEY_ALIAS}/reencrypt`);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ KeyArn: KEY_ARN, KeyCheckValue: "AABBCC", Mac: "0011" });
    });
    const client = new PaymentCryptographyDataClient({ fetch, maxRetries: 2 });

    const res = await client.generateMac({
      GenerationAttributes: { Algorithm: "HMAC_SHA256" },
      KeyIdentifier: KEY_ALIAS,
      MessageData: "0011",
    });

    expect(res.Mac).toBe("0011");
    expect(calls).toHaveLength(2);
  });

  test("throws PaymentCryptographyDataApiError with the parsed body on a 403", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: "denied" }, 403)
    );
    const client = new PaymentCryptographyDataClient({ fetch });

    let caught: unknown;
    try {
      await client.verifyMac({
        KeyIdentifier: KEY_ALIAS,
        Mac: "0011",
        MessageData: "0011",
        VerificationAttributes: { Algorithm: "CMAC" },
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(PaymentCryptographyDataApiError);
    const apiError = caught as PaymentCryptographyDataApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new PaymentCryptographyDataClient({ fetch, maxRetries: 1 });

    await expect(
      client.generatePinData({
        EncryptionKeyIdentifier: KEY_ALIAS,
        GenerationAttributes: {},
        GenerationKeyIdentifier: KEY_ALIAS,
        PinBlockFormat: "ISO_FORMAT_0",
        PrimaryAccountNumber: "4111111111111111",
      })
    ).rejects.toBeInstanceOf(PaymentCryptographyDataApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new PaymentCryptographyDataClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.translatePinData({
        EncryptedPinBlock: "0011223344556677",
        IncomingKeyIdentifier: KEY_ALIAS,
        IncomingTranslationAttributes: { IsoFormat0: { PrimaryAccountNumber: "4111111111111111" } },
        OutgoingKeyIdentifier: KEY_ALIAS,
        OutgoingTranslationAttributes: { IsoFormat1: {} },
      })
    ).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/mac/generate")).toBe(`${BASE}/mac/generate`);
  });

  test("path parameters cannot smuggle traversal or a foreign origin", () => {
    expect(() => encodePathParam("../etc/passwd")).toThrow(/traversal/);
    expect(() => encodePathParam("//evil.example.com")).toThrow(/foreign origin/);
    expect(() => encodePathParam("a\\b")).toThrow(/foreign origin/);
    expect(() => fillPath("/keys/{KeyIdentifier}/encrypt", {})).toThrow(/Missing path parameter/);
    expect(encodePathParam("alias/a b")).toBe("alias/a%20b");
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const concrete = fillPath(endpoint.path, {
        KeyIdentifier: KEY_ALIAS,
        IncomingKeyIdentifier: KEY_ALIAS,
      });
      const url = new URL(client.buildUrl(concrete));
      expect(url.origin).toBe(BASE);
      expect(url.pathname.startsWith("/keys/") || url.pathname.startsWith("/")).toBe(true);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 11 unique POST operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(11);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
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
    expect(findTool("DecryptData")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DecryptData")?.inputSchema.safeParse({
        KeyIdentifier: KEY_ALIAS,
        CipherText: "0011223344556677",
        DecryptionAttributes: { Symmetric: { Mode: "CBC" } },
      }).success
    ).toBe(true);
    expect(
      findTool("DecryptData")?.inputSchema.safeParse({
        KeyIdentifier: "not-a-key",
        CipherText: "0011223344556677",
        DecryptionAttributes: { Symmetric: { Mode: "CBC" } },
      }).success
    ).toBe(false);
    expect(
      findTool("VerifyPinData")?.inputSchema.safeParse({
        EncryptedPinBlock: "0011223344556677",
        EncryptionKeyIdentifier: KEY_ALIAS,
        PinBlockFormat: "ISO_FORMAT_0",
        PrimaryAccountNumber: "4111111111111111",
        VerificationAttributes: { VisaPin: { PinVerificationKeyIndex: 1, VerificationValue: "1234" } },
        VerificationKeyIdentifier: KEY_ALIAS,
      }).success
    ).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ KeyArn: KEY_ARN, KeyCheckValue: "AABBCC", ValidationData: "123" })
    );
    const client = new PaymentCryptographyDataClient({ fetch });

    const res = await callTool(
      "GenerateCardValidationData",
      {
        GenerationAttributes: { CardVerificationValue2: { CardExpiryDate: "2030" } },
        KeyIdentifier: KEY_ALIAS,
        PrimaryAccountNumber: "4111111111111111",
      },
      client
    );

    expect((res as { ValidationData?: string }).ValidationData).toBe("123");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/cardvalidationdata/generate`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PaymentCryptographyDataClient({ fetch });

    await expect(callTool("VerifyMac", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
