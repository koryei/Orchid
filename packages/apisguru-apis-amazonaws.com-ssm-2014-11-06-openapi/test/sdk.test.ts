import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  JSON_CONTENT_TYPE,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SsmApiError,
  SsmClient,
  createClient,
  regionEndpoint,
  targetPath,
  type JsonObject,
} from "../src/client";
import { appendQuery, expandPath, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, callTool, findTool, listTools, operationForToolName } from "../src/mcp";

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

const BASE = "https://ssm.us-east-1.amazonaws.com";
const NODE_ID = "mi-0123456789abcdef0";

describe("SsmClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(regionEndpoint("eu-west-1")).toBe("https://ssm.eu-west-1.amazonaws.com");
    expect(createClient().buildUrl(targetPath("SendCommand"))).toBe(
      `${BASE}/#X-Amz-Target=AmazonSSM.SendCommand`
    );
    expect(new SsmClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://ssm.eu-west-1.amazonaws.com/"
    );
  });

  test("sendCommand POSTs the JSON body with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Command: { CommandId: "cmd-1", Status: "Pending" } })
    );
    const client = new SsmClient({ fetch, headers: { "X-Amz-Security-Token": "session" } });

    const res = await client.sendCommand({
      DocumentName: "AWS-RunShellScript",
      InstanceIds: [NODE_ID],
      Parameters: { commands: ["echo hi"] },
    });

    expect((res.Command as JsonObject).CommandId).toBe("cmd-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AmazonSSM.SendCommand`);
    expect(call.headers.get("X-Amz-Target")).toBe("AmazonSSM.SendCommand");
    expect(call.headers.get("Content-Type")).toBe(JSON_CONTENT_TYPE);
    expect(call.headers.get("X-Amz-Security-Token")).toBe("session");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      DocumentName: "AWS-RunShellScript",
      InstanceIds: [NODE_ID],
      Parameters: { commands: ["echo hi"] },
    });
  });

  test("getParameter returns the parameter value", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        Parameter: { Name: "/app/db/password", Type: "SecureString", Value: "s3cr3t", Version: 4 },
      })
    );
    const client = new SsmClient({ fetch });

    const res = await client.getParameter({ Name: "/app/db/password", WithDecryption: true });

    expect((res.Parameter as JsonObject).Value).toBe("s3cr3t");
    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe("AmazonSSM.GetParameter");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      Name: "/app/db/password",
      WithDecryption: true,
    });
  });

  test("describeInstanceInformation paginates through the NextToken", async () => {
    let page = 0;
    const { fetch, calls } = mockFetch(() => {
      page += 1;
      if (page === 1) {
        return json({ InstanceInformationList: [{ InstanceId: NODE_ID }], NextToken: "t-2" });
      }
      return json({ InstanceInformationList: [{ InstanceId: "mi-2" }] });
    });
    const client = new SsmClient({ fetch });

    const first = await client.describeInstanceInformation({ MaxResults: 1 });
    const second = await client.describeInstanceInformation({
      NextToken: first.NextToken as string,
    });

    expect(first.NextToken).toBe("t-2");
    expect((second.InstanceInformationList as JsonObject[])[0]?.InstanceId).toBe("mi-2");
    expect(JSON.parse(callAt(calls, 1).body ?? "{}")).toEqual({ NextToken: "t-2" });
  });

  test("putParameter returns the new version", async () => {
    const { fetch, calls } = mockFetch(() => json({ Version: 7, Tier: "Standard" }));
    const client = new SsmClient({ fetch });

    const res = await client.putParameter({ Name: "/app/flag", Value: "on", Type: "String" });

    expect(res.Version).toBe(7);
    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe("AmazonSSM.PutParameter");
  });

  test("retries on 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Parameters: [{ Name: "/app/flag" }] });
    });
    const client = new SsmClient({ fetch, maxRetries: 2 });

    const res = await client.describeParameters({});

    expect((res.Parameters as JsonObject[]).length).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("throws SsmApiError with the parsed body on a non-retryable 480", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "ParameterNotFound", message: "missing" }, 480)
    );
    const client = new SsmClient({ fetch });

    let caught: unknown;
    try {
      await client.getParameter({ Name: "/nope" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SsmApiError);
    const apiError = caught as SsmApiError;
    expect(apiError.status).toBe(480);
    expect((apiError.body as JsonObject).message).toBe("missing");
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 503 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SsmClient({ fetch, maxRetries: 1 });

    await expect(client.listDocuments({})).rejects.toBeInstanceOf(SsmApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SsmClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.sendCommand({ DocumentName: "AWS-RunShellScript" })).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SsmClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getDocument({ Name: "AWS-RunShellScript" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, targetPath("ListDocuments"))).toBe(
      `${BASE}/#X-Amz-Target=AmazonSSM.ListDocuments`
    );
  });

  test("invoke accepts any operation id with an explicit body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SsmClient({ fetch });

    await client.invoke("GetServiceSetting", {
      SettingId: "/ssm/parameter-store/default-parameter-tier",
    });

    expect(callAt(calls, 0).headers.get("X-Amz-Target")).toBe("AmazonSSM.GetServiceSetting");
  });
});

describe("url helpers", () => {
  test("expandPath encodes values and rejects traversal", () => {
    expect(expandPath("/documents/{name}/versions", { name: "My Doc" })).toBe(
      "/documents/My%20Doc/versions"
    );
    expect(() => expandPath("/documents/{name}", {})).toThrow(/Missing path parameter/);
    expect(() => expandPath("/documents/{name}", { name: ".." })).toThrow(/Invalid path parameter/);
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/documents", { MaxResults: undefined })).toBe("/documents");
    expect(appendQuery("/documents", { MaxResults: 5 })).toBe("/documents?MaxResults=5");
    expect(appendQuery("/p?x=0#f", { NextToken: "t" })).toBe("/p?x=0&NextToken=t#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation as a unique POST path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATION_IDS.length);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    expect(keys.has("POST /#X-Amz-Target=AmazonSSM.SendCommand")).toBe(true);
    expect(keys.has("POST /#X-Amz-Target=AmazonSSM.UpdateServiceSetting")).toBe(true);
    expect(SDK_ENDPOINTS.every((e) => e.method === "POST")).toBe(true);
  });

  test("covers every SSM operation exactly once", () => {
    expect(OPERATION_IDS.length).toBeGreaterThan(100);
    expect(new Set(OPERATION_IDS).size).toBe(OPERATION_IDS.length);
    expect(OPERATION_IDS[0]).toBe("AddTagsToResource");
    expect(OPERATION_IDS[OPERATION_IDS.length - 1]).toBe("UpdateServiceSetting");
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
    expect(findTool("SendCommand")?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      findTool("SendCommand")?.inputSchema.safeParse({ DocumentName: "AWS-RunShellScript" }).success
    ).toBe(true);
    expect(
      findTool("SendCommand")?.inputSchema.safeParse({
        DocumentName: "AWS-RunShellScript",
        unexpected: 1,
      }).success
    ).toBe(false);
    expect(findTool("CancelCommand")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
    expect(operationForToolName("SendCommand")).toBe("SendCommand");
    expect(operationForToolName("SendCommandTypo")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Parameter: { Name: "/app/flag", Value: "on", Version: 2 } })
    );
    const client = new SsmClient({ fetch });

    const res = (await callTool("PutParameter", { Name: "/app/flag", Value: "on" }, client)) as {
      Parameter?: JsonObject;
    };

    expect(res.Parameter?.Value).toBe("on");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AmazonSSM.PutParameter`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ Name: "/app/flag", Value: "on" });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SsmClient({ fetch });

    await expect(callTool("GetParameter", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
