import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  JSON_CONTENT_TYPE,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SecretsManagerApiError,
  SecretsManagerClient,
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

const BASE = "https://secretsmanager.us-east-1.amazonaws.com";
const SECRET_ARN = "arn:aws:secretsmanager:us-east-2:111122223333:secret:db-creds-AbCdEf";
const VERSION_TOKEN = "EXAMPLE1-90ab-cdef-fedc-ba987EXAMPLE";

describe("SecretsManagerClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(regionEndpoint("eu-west-1")).toBe("https://secretsmanager.eu-west-1.amazonaws.com");
    expect(createClient().buildUrl(targetPath("GetSecretValue"))).toBe(
      `${BASE}/#X-Amz-Target=secretsmanager.GetSecretValue`
    );
    expect(new SecretsManagerClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://secretsmanager.eu-west-1.amazonaws.com/"
    );
  });

  test("getSecretValue POSTs the JSON body with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        ARN: SECRET_ARN,
        Name: "db-creds",
        SecretString: '{"username":"admin"}',
        VersionId: VERSION_TOKEN,
        VersionStages: ["AWSCURRENT"],
      })
    );
    const client = new SecretsManagerClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.getSecretValue({ SecretId: SECRET_ARN, VersionStage: "AWSCURRENT" });

    expect(res.SecretString).toBe('{"username":"admin"}');
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=secretsmanager.GetSecretValue`);
    expect(call.headers.get("X-Amz-Target")).toBe("secretsmanager.GetSecretValue");
    expect(call.headers.get("Content-Type")).toBe(JSON_CONTENT_TYPE);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      SecretId: SECRET_ARN,
      VersionStage: "AWSCURRENT",
    });
  });

  test("createSecret returns the ARN and version id of the new secret", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ARN: SECRET_ARN, Name: "db-creds", VersionId: VERSION_TOKEN })
    );
    const client = new SecretsManagerClient({ fetch });

    const res = await client.createSecret({
      Name: "db-creds",
      SecretString: "hunter2",
      Tags: [{ Key: "env", Value: "prod" }],
    });

    expect(res.VersionId).toBe(VERSION_TOKEN);
    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe("secretsmanager.CreateSecret");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      Name: "db-creds",
      SecretString: "hunter2",
      Tags: [{ Key: "env", Value: "prod" }],
    });
  });

  test("listSecrets paginates through the next token", async () => {
    let page = 0;
    const { fetch, calls } = mockFetch(() => {
      page += 1;
      if (page === 1) {
        return json({ SecretList: [{ Name: "one" }], NextToken: "tok-2" });
      }
      return json({ SecretList: [{ Name: "two" }] });
    });
    const client = new SecretsManagerClient({ fetch });

    const first = await client.listSecrets({ MaxResults: 1 });
    const second = await client.listSecrets({ MaxResults: 1, NextToken: first.NextToken });

    expect(first.NextToken).toBe("tok-2");
    expect(second.SecretList?.[0]?.Name).toBe("two");
    expect(JSON.parse(callAt(calls, 1).body ?? "{}")).toEqual({
      MaxResults: 1,
      NextToken: "tok-2",
    });
  });

  test("describeSecret returns rotation metadata", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Name: "db-creds", RotationEnabled: true, PrimaryRegion: "us-east-2" })
    );
    const client = new SecretsManagerClient({ fetch });

    const res = await client.describeSecret({ SecretId: "db-creds" });

    expect(res.RotationEnabled).toBe(true);
    expect(res.PrimaryRegion).toBe("us-east-2");
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe("secretsmanager.DescribeSecret");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ RandomPassword: "s3cr3t" });
    });
    const client = new SecretsManagerClient({ fetch, maxRetries: 2 });

    const res = await client.getRandomPassword({ PasswordLength: 16 });

    expect(res.RandomPassword).toBe("s3cr3t");
    expect(calls).toHaveLength(2);
  });

  test("throws SecretsManagerApiError with the parsed body on a 480 response", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ResourceNotFoundException", Message: "secret not found" }, 480)
    );
    const client = new SecretsManagerClient({ fetch });

    let caught: unknown;
    try {
      await client.describeSecret({ SecretId: "missing" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SecretsManagerApiError);
    const apiError = caught as SecretsManagerApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).Message).toBe("secret not found");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SecretsManagerClient({ fetch, maxRetries: 1 });

    await expect(client.restoreSecret({ SecretId: "db-creds" })).rejects.toBeInstanceOf(
      SecretsManagerApiError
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
    const client = new SecretsManagerClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getSecretValue({ SecretId: SECRET_ARN })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SecretsManagerClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.describeSecret({ SecretId: SECRET_ARN })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, targetPath("ListSecrets"))).toBe(
      `${BASE}/#X-Amz-Target=secretsmanager.ListSecrets`
    );
  });
});

describe("url helpers", () => {
  test("expandPath encodes values and rejects traversal", () => {
    expect(expandPath("/secrets/{secretId}/versions", { secretId: "a b" })).toBe(
      "/secrets/a%20b/versions"
    );
    expect(() => expandPath("/secrets/{secretId}", {})).toThrow(/Missing path parameter/);
    expect(() => expandPath("/secrets/{secretId}", { secretId: ".." })).toThrow(
      /Invalid path parameter/
    );
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/secrets", { nextToken: undefined })).toBe("/secrets");
    expect(appendQuery("/secrets", { maxResults: 5 })).toBe("/secrets?maxResults=5");
    expect(appendQuery("/p?x=0#f", { nextToken: "t" })).toBe("/p?x=0&nextToken=t#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation as a unique POST path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_IDS.length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("POST /#X-Amz-Target=secretsmanager.GetSecretValue")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=secretsmanager.ValidateResourcePolicy")).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.method === "POST")).toBe(true);
  });

  test("covers the documented twenty-two Secrets Manager operations", () => {
    expect(OPERATION_IDS).toHaveLength(22);
    expect(new Set(OPERATION_IDS).size).toBe(22);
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
    expect(findTool("GetSecretValue")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("GetSecretValue")?.inputSchema.safeParse({ secretId: SECRET_ARN }).success).toBe(
      true
    );
    expect(
      findTool("GetSecretValue")?.inputSchema.safeParse({ secretId: SECRET_ARN, unexpected: 1 })
        .success
    ).toBe(false);
    expect(
      findTool("DeleteSecret")?.inputSchema.safeParse({ secretId: SECRET_ARN, recoveryWindowInDays: 3 })
        .success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ARN: SECRET_ARN, Name: "db-creds", VersionId: VERSION_TOKEN })
    );
    const client = new SecretsManagerClient({ fetch });

    const res = await callTool("CreateSecret", { name: "db-creds", secretString: "s3cr3t" }, client);

    expect((res as { VersionId?: string }).VersionId).toBe(VERSION_TOKEN);
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=secretsmanager.CreateSecret`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ Name: "db-creds", SecretString: "s3cr3t" });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SecretsManagerClient({ fetch });

    await expect(callTool("DescribeSecret", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });

  test("toRequestBody converts camelCase input to PascalCase JSON", () => {
    expect(toRequestBody({ secretId: "s", recoveryWindowInDays: 7, missing: undefined })).toEqual({
      SecretId: "s",
      RecoveryWindowInDays: 7,
    });
  });
});
