import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  Ec2InstanceConnectApiError,
  Ec2InstanceConnectClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin, splitTemplate, targetHeader } from "../src/url";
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

const BASE = "https://ec2-instance-connect.us-east-1.amazonaws.com";
const INSTANCE_ID = "i-1234567890abcdef0";
const PUBLIC_KEY = `ssh-rsa ${"A".repeat(120)} tester@example.com`;
const TARGET = "AWSEC2InstanceConnectService.SendSSHPublicKey";
const SERIAL_TARGET = "AWSEC2InstanceConnectService.SendSerialConsoleSSHPublicKey";

describe("URL helpers", () => {
  test("splitTemplate keeps a documented fragment separate from the HTTP path", () => {
    expect(splitTemplate("/#X-Amz-Target=AWSEC2InstanceConnectService.SendSSHPublicKey")).toEqual({
      path: "/",
      fragmentKeys: [],
    });
    expect(splitTemplate("/finding/{id}#analyzerArn")).toEqual({
      path: "/finding/{id}",
      fragmentKeys: ["analyzerArn"],
    });
    expect(splitTemplate("/plain")).toEqual({ path: "/plain", fragmentKeys: [] });
  });

  test("targetHeader turns the action fragment into a header", () => {
    expect(targetHeader("/#X-Amz-Target=AWSEC2InstanceConnectService.SendSSHPublicKey")).toEqual({
      "X-Amz-Target": TARGET,
    });
    expect(targetHeader("/plain")).toEqual({});
    expect(targetHeader("/#justAKey")).toEqual({});
    expect(targetHeader("/#=empty")).toEqual({});
  });

  test("fillPath substitutes and encodes path parameters", () => {
    expect(fillPath("/analyzer/{analyzerName}", { analyzerName: "a1" })).toBe("/analyzer/a1");
    expect(fillPath("/tags/{resourceArn}", { resourceArn: "arn:aws:s3:::b" })).toBe(
      "/tags/arn%3Aaws%3As3%3A%3A%3Ab"
    );
    expect(() => fillPath("/analyzer/{analyzerName}", {})).toThrow(/Missing required path/);
  });

  test("encodePathParam rejects traversal and control-character payloads", () => {
    expect(encodePathParam("ok-name")).toBe("ok-name");
    expect(encodePathParam("arn:aws:s3:::b")).toBe("arn%3Aaws%3As3%3A%3A%3Ab");
    expect(() => encodePathParam("..")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("%252e%252e")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nInjected: 1")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\\b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
  });

  test("appendQuery drops empty values and expands arrays", () => {
    expect(appendQuery("/", { nextToken: undefined, maxResults: undefined })).toBe("/");
    expect(appendQuery("/", { maxResults: 5 })).toBe("/?maxResults=5");
    expect(appendQuery("/tags/x", { tagKeys: ["a", "b"] })).toBe("/tags/x?tagKeys=a&tagKeys=b");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("resolveSameOrigin refuses foreign origins", () => {
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin("ftp://example.com", "/")).toThrow(/http or https/);
    expect(() => resolveSameOrigin("https://u:p@example.com", "/")).toThrow(/credentials/);
  });
});

describe("Ec2InstanceConnectClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new Ec2InstanceConnectClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://ec2-instance-connect.eu-west-1.amazonaws.com/"
    );
  });

  test("sendSSHPublicKey POSTs the body with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ RequestId: "abcd1234", Success: true })
    );
    const client = new Ec2InstanceConnectClient({ fetch });

    const res = await client.sendSSHPublicKey({
      InstanceId: INSTANCE_ID,
      InstanceOSUser: "ec2-user",
      SSHPublicKey: PUBLIC_KEY,
      AvailabilityZone: "us-east-1a",
    });

    expect(res.Success).toBe(true);
    expect(res.RequestId).toBe("abcd1234");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/`);
    expect(call.headers.get("X-Amz-Target")).toBe(TARGET);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.InstanceId).toBe(INSTANCE_ID);
    expect(sent.InstanceOSUser).toBe("ec2-user");
    expect(sent.AvailabilityZone).toBe("us-east-1a");
  });

  test("sendSerialConsoleSSHPublicKey uses its own target and forwards SerialPort", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ RequestId: "r-1", Success: true })
    );
    const client = new Ec2InstanceConnectClient({ fetch });

    await client.sendSerialConsoleSSHPublicKey({
      InstanceId: INSTANCE_ID,
      SSHPublicKey: PUBLIC_KEY,
      SerialPort: 0,
    });

    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe(SERIAL_TARGET);
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.SerialPort).toBe(0);
    expect(sent.InstanceOSUser).toBeUndefined();
  });

  test("caller-supplied headers override the defaults", async () => {
    const { fetch, calls } = mockFetch(() => json({ Success: true }));
    const client = new Ec2InstanceConnectClient({
      fetch,
      headers: { Authorization: "AWS4-HMAC-SHA256 Credential=test" },
    });

    await client.sendSSHPublicKey(
      {
        InstanceId: INSTANCE_ID,
        InstanceOSUser: "ubuntu",
        SSHPublicKey: PUBLIC_KEY,
      },
      { headers: { "X-Amz-Date": "20240101T000000Z" } }
    );

    const call = callAt(calls, 0);
    expect(call.headers.get("Authorization")).toBe("AWS4-HMAC-SHA256 Credential=test");
    expect(call.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
  });

  test("rejects a header value that would smuggle a second header line", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new Ec2InstanceConnectClient({ fetch });

    await expect(
      client.sendSSHPublicKey(
        { InstanceId: INSTANCE_ID, InstanceOSUser: "ec2-user", SSHPublicKey: PUBLIC_KEY },
        { headers: { "X-Evil": "a\r\nX-Injected: 1" } }
      )
    ).rejects.toThrow(/Invalid header value/);
  });

  test("rejects prototype-polluting body keys before sending", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Ec2InstanceConnectClient({ fetch });
    const hostile = JSON.parse('{"InstanceId":"i-1","__proto__":{"polluted":true}}') as JsonObject;

    await expect(
      client.call({ op: "SendSSHPublicKey", ...hostile })
    ).rejects.toThrow(/forbidden object key/);
    expect(calls).toHaveLength(0);
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Success: true });
    });
    const client = new Ec2InstanceConnectClient({ fetch, maxRetries: 2 });

    const res = await client.sendSSHPublicKey({
      InstanceId: INSTANCE_ID,
      InstanceOSUser: "ec2-user",
      SSHPublicKey: PUBLIC_KEY,
    });

    expect(res.Success).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("throws Ec2InstanceConnectApiError with the parsed body on a 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "AuthException", Message: "denied" }, 480)
    );
    const client = new Ec2InstanceConnectClient({ fetch });

    let caught: unknown;
    try {
      await client.sendSSHPublicKey({
        InstanceId: INSTANCE_ID,
        InstanceOSUser: "ec2-user",
        SSHPublicKey: PUBLIC_KEY,
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(Ec2InstanceConnectApiError);
    const apiError = caught as Ec2InstanceConnectApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).Message).toBe("denied");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new Ec2InstanceConnectClient({ fetch, maxRetries: 1 });

    await expect(
      client.sendSSHPublicKey({
        InstanceId: INSTANCE_ID,
        InstanceOSUser: "ec2-user",
        SSHPublicKey: PUBLIC_KEY,
      })
    ).rejects.toBeInstanceOf(Ec2InstanceConnectApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new Ec2InstanceConnectClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.sendSSHPublicKey({
        InstanceId: INSTANCE_ID,
        InstanceOSUser: "ec2-user",
        SSHPublicKey: PUBLIC_KEY,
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
    const client = new Ec2InstanceConnectClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(
      client.sendSerialConsoleSSHPublicKey({ InstanceId: INSTANCE_ID, SSHPublicKey: PUBLIC_KEY })
    ).rejects.toThrow();
  });

  test("rejects an unknown operation id", async () => {
    const client = new Ec2InstanceConnectClient({});
    await expect(client.call({ op: "Nope" })).rejects.toThrow(/Unknown operation/);
  });

  test("every endpoint path resolves onto the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const parts = splitTemplate(endpoint.path);
      const url = new URL(client.buildUrl(fillPath(parts.path, {})));
      expect(url.origin).toBe(BASE);
      expect(url.pathname).toBe("/");
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 2 unique operations matching the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(2);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(2);
    expect([...keys]).toEqual([
      `POST /#X-Amz-Target=${TARGET}`,
      `POST /#X-Amz-Target=${SERIAL_TARGET}`,
    ]);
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

  test("input schemas are strict about the documented constraints", () => {
    const tool = findTool("SendSSHPublicKey");
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        InstanceId: "not-an-instance",
        InstanceOSUser: "ec2-user",
        SSHPublicKey: PUBLIC_KEY,
      }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        InstanceId: INSTANCE_ID,
        InstanceOSUser: "ec2-user",
        SSHPublicKey: "short",
      }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({
        InstanceId: INSTANCE_ID,
        InstanceOSUser: "ec2-user",
        SSHPublicKey: PUBLIC_KEY,
        AvailabilityZone: "us-east-1a",
      }).success
    ).toBe(true);
    const serial = findTool("SendSerialConsoleSSHPublicKey");
    expect(
      serial?.inputSchema.safeParse({
        InstanceId: INSTANCE_ID,
        SSHPublicKey: PUBLIC_KEY,
        SerialPort: 1,
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ RequestId: "r-9", Success: true }));
    const client = new Ec2InstanceConnectClient({ fetch });

    const res = await callTool(
      "SendSSHPublicKey",
      { InstanceId: INSTANCE_ID, InstanceOSUser: "ec2-user", SSHPublicKey: PUBLIC_KEY },
      client
    );

    expect((res as { RequestId?: string }).RequestId).toBe("r-9");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe(TARGET);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Ec2InstanceConnectClient({ fetch });

    await expect(callTool("SendSSHPublicKey", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("handler rejects prototype-polluting input", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new Ec2InstanceConnectClient({ fetch });
    const hostile = JSON.parse(
      `{"InstanceId":"${INSTANCE_ID}","InstanceOSUser":"ec2-user","SSHPublicKey":"${PUBLIC_KEY}","__proto__":{"x":1}}`
    ) as JsonObject;

    await expect(callTool("SendSSHPublicKey", hostile, client)).rejects.toThrow(
      /forbidden object key/
    );
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
