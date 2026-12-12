import { describe, expect, test } from "bun:test";
import {
  BackupApiError,
  DEFAULT_BASE_URL,
  OPERATIONS,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  fillPath,
  pathParamNames,
  resolveSameOrigin,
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

const BASE = "https://backup.us-east-1.amazonaws.com";

describe("BackupClient", () => {
  test("defaults to the documented us-east-1 base URL and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/backup-vaults/")).toBe(`${BASE}/backup-vaults/`);
    expect(createClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://backup.eu-west-1.amazonaws.com/"
    );
  });

  test("CreateBackupVault sends PUT with the encoded vault path and JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ BackupVaultName: "my vault" }));
    const client = createClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.CreateBackupVault({
      backupVaultName: "my vault",
      body: { EncryptionKeyArn: "arn:aws:kms:us-east-1:1:key/2" },
    });

    expect(res.BackupVaultName).toBe("my vault");
    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(call.url).toBe(`${BASE}/backup-vaults/my%20vault`);
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      EncryptionKeyArn: "arn:aws:kms:us-east-1:1:key/2",
    });
  });

  test("ListBackupPlans serializes scalar inputs as query parameters in order", async () => {
    const { fetch, calls } = mockFetch(() => json({ BackupPlansList: [], NextToken: "t2" }));
    const client = createClient({ fetch });

    const res = await client.ListBackupPlans({
      maxResults: 5,
      nextToken: "t1",
      includeDeleted: true,
    });

    expect(res.NextToken).toBe("t2");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.url).toBe(`${BASE}/backup/plans/?maxResults=5&nextToken=t1&includeDeleted=true`);
    expect(call.body).toBeUndefined();
  });

  test("CancelLegalHold keeps the selector fragment after the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ LegalHoldId: "lh-1" }));
    const client = createClient({ fetch });

    const res = await client.CancelLegalHold({
      legalHoldId: "lh-1",
      cancelDescription: "no longer needed",
      retainRecordInDays: 30,
    });

    expect(res.LegalHoldId).toBe("lh-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    expect(call.url).toBe(
      `${BASE}/legal-holds/lh-1?cancelDescription=no+longer+needed&retainRecordInDays=30#cancelDescription`
    );
  });

  test("ListRecoveryPointsByBackupVault fills both a vault path parameter and filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ RecoveryPoints: [] }));
    const client = createClient({ fetch });

    await client.ListRecoveryPointsByBackupVault({
      backupVaultName: "vault-1",
      resourceType: "EBS",
      maxResults: 10,
    });

    const call = callAt(calls, 0);
    expect(call.url).toBe(
      `${BASE}/backup-vaults/vault-1/recovery-points/?resourceType=EBS&maxResults=10`
    );
  });

  test("retries a 503 response and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ BackupVaultName: "vault-1" });
    });
    const client = createClient({ fetch, maxRetries: 2 });

    const res = await client.DescribeBackupVault({ backupVaultName: "vault-1" });

    expect(res.BackupVaultName).toBe("vault-1");
    expect(calls).toHaveLength(2);
  });

  test("throws BackupApiError with the parsed body on a 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Code: "InvalidParameterValueException", Message: "bad input" }, 400)
    );
    const client = createClient({ fetch });

    let caught: unknown;
    try {
      await client.GetBackupPlan({ backupPlanId: "plan-1" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(BackupApiError);
    const apiError = caught as BackupApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as JsonObject).Message).toBe("bad input");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = createClient({ fetch, maxRetries: 1 });

    await expect(client.ListBackupVaults()).rejects.toBeInstanceOf(BackupApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = createClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.GetSupportedResourceTypes()).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/backup-vaults/")).toBe(`${BASE}/backup-vaults/`);
  });

  test("rejects an unknown operation id and missing path parameters", async () => {
    const client = createClient();
    await expect(
      client.call("NoSuchOperation" as (typeof OPERATIONS)[number][0])
    ).rejects.toThrow(/Unknown operation/);
    await expect(client.DescribeBackupVault({})).rejects.toThrow(/Missing required path parameter/);
    expect(() => fillPath("/a/{x}", { x: "" })).toThrow(/Empty path parameter/);
    expect(pathParamNames("/a/{x}/b/{y}")).toEqual(["x", "y"]);
  });

  test("appendQuery drops empty values and keeps fragments last", () => {
    expect(appendQuery("/p#f", { a: undefined })).toBe("/p#f");
    expect(appendQuery("/p#f", { a: "1" })).toBe("/p?a=1#f");
    expect(appendQuery("/p?x=0#f", { a: 1 })).toBe("/p?x=0&a=1#f");
    expect(appendQuery("/plain", { a: true })).toBe("/plain?a=true");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATIONS.length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(OPERATIONS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST", "PUT", "DELETE"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("every endpoint path is dispatchable and locked to the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const params: Record<string, string> = {};
      for (const name of pathParamNames(endpoint.path)) {
        params[name] = `value-${name}`;
      }
      const url = new URL(client.buildUrl(fillPath(endpoint.path, params)));
      expect(url.origin).toBe(BASE);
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

  test("input schemas are strict and require every path parameter", () => {
    expect(findTool("DescribeBackupVault")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("DescribeBackupVault")?.inputSchema.safeParse({ backupVaultName: "v" }).success
    ).toBe(true);
    expect(
      findTool("DescribeBackupVault")?.inputSchema.safeParse({
        backupVaultName: "v",
        unexpected: true,
      }).success
    ).toBe(false);
    expect(findTool("ListTags")?.inputSchema.safeParse({ resourceArn: "" }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ BackupVaultList: [{ BackupVaultName: "vault-1" }], NextToken: "n" })
    );
    const client = createClient({ fetch });

    const res = await callTool("ListBackupVaults", { query: { maxResults: 2 } }, client);

    const out = res as { BackupVaultList: Array<{ BackupVaultName: string }> };
    expect(out.BackupVaultList[0]?.BackupVaultName).toBe("vault-1");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/backup-vaults/?maxResults=2`);
    expect(call.method).toBe("GET");
  });

  test("handler forwards the body document to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ BackupVaultName: "vault-1" }));
    const client = createClient({ fetch });

    await callTool(
      "CreateBackupVault",
      { backupVaultName: "vault-1", body: { CreatorRequestId: "req-1" } },
      client
    );

    const call = callAt(calls, 0);
    expect(call.method).toBe("PUT");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ CreatorRequestId: "req-1" });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch });

    await expect(callTool("DescribeBackupVault", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
