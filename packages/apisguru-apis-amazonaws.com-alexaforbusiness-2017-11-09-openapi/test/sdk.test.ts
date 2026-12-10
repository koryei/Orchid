import { describe, expect, test } from "bun:test";
import {
  AlexaForBusinessClient,
  AlexaForBusinessError,
  DEFAULT_BASE_URL,
  OPERATIONS,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
import { MCP_TOOLS, assertFullCoverage, callTool, findTool, listTools } from "../src/mcp";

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

const BASE = "https://a4b.us-east-1.amazonaws.com";

describe("AlexaForBusinessClient", () => {
  test("defaults to the documented us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new AlexaForBusinessClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://a4b.eu-west-1.amazonaws.com/"
    );
  });

  test("invoke POSTs the JSON payload with the X-Amz-Target header", async () => {
    const { fetch, calls } = mockFetch(() => json({ AddressBookArn: "arn:aws:a4b:book" }));
    const client = new AlexaForBusinessClient({ fetch, headers: { "X-Amz-Security-Token": "s" } });

    const res = await client.invoke("CreateAddressBook", { Name: "Desks", ClientRequestToken: "t" });

    expect(res.AddressBookArn).toBe("arn:aws:a4b:book");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AlexaForBusiness.CreateAddressBook`);
    expect(call.method).toBe("POST");
    expect(call.headers.get("X-Amz-Target")).toBe("AlexaForBusiness.CreateAddressBook");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("X-Amz-Security-Token")).toBe("s");
    const sent = JSON.parse(call.body ?? "{}") as JsonObject;
    expect(sent.Name).toBe("Desks");
  });

  test("paginated operations mirror MaxResults and NextToken into the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ Tags: [], NextToken: "t2" }));
    const client = new AlexaForBusinessClient({ fetch });

    const res = await client.operations.ListTags({
      Arn: "arn:aws:a4b:room",
      MaxResults: 5,
      NextToken: "t1",
    });

    expect(res.NextToken).toBe("t2");
    expect(callAt(calls, 0).url).toBe(
      `${BASE}/?MaxResults=5&NextToken=t1#X-Amz-Target=AlexaForBusiness.ListTags`
    );
  });

  test("non-paginated operations keep the bare operation path", async () => {
    const { fetch, calls } = mockFetch(() => json({ Room: { RoomName: "Focus" } }));
    const client = new AlexaForBusinessClient({ fetch });

    await client.operations.GetRoom({ RoomArn: "arn:aws:a4b:room" });

    expect(callAt(calls, 0).url).toBe(`${BASE}/#X-Amz-Target=AlexaForBusiness.GetRoom`);
  });

  test("retries a 429 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return json({ Device: { DeviceName: "Kitchen" } });
    });
    const client = new AlexaForBusinessClient({ fetch, maxRetries: 2 });

    const res = await client.invoke("GetDevice", { DeviceArn: "arn:aws:a4b:device" });

    expect((res.Device as JsonObject).DeviceName).toBe("Kitchen");
    expect(calls).toHaveLength(2);
  });

  test("retries a 503 until maxRetries is exhausted", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new AlexaForBusinessClient({ fetch, maxRetries: 1 });

    await expect(client.invoke("GetProfile", {})).rejects.toBeInstanceOf(AlexaForBusinessError);
    expect(calls).toHaveLength(2);
  });

  test("throws AlexaForBusinessError with the parsed body on a 403", async () => {
    const { fetch } = mockFetch(() => json({ __type: "NotFoundException", message: "gone" }, 403));
    const client = new AlexaForBusinessClient({ fetch });

    let caught: unknown;
    try {
      await client.invoke("GetContact", { ContactArn: "arn:aws:a4b:contact" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AlexaForBusinessError);
    const apiError = caught as AlexaForBusinessError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).message).toBe("gone");
  });

  test("aborts when the request exceeds the configured timeout", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AlexaForBusinessClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.invoke("DeleteRoom", {})).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AlexaForBusinessClient({
      fetch,
      maxRetries: 0,
      signal: controller.signal,
    });
    controller.abort();

    await expect(client.operations.SendInvitation({ UserArn: "arn" })).rejects.toThrow();
  });

  test("rejects paths that would escape the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=AlexaForBusiness.GetRoom")).toBe(
      `${BASE}/#X-Amz-Target=AlexaForBusiness.GetRoom`
    );
  });

  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/p", { a: undefined })).toBe("/p");
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares a unique POST endpoint per operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(OPERATIONS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(OPERATIONS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
      expect(endpoint.path).toBe(`/#X-Amz-Target=AlexaForBusiness.${endpoint.operationId}`);
    }
  });

  test("every endpoint path stays on the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe(`#X-Amz-Target=AlexaForBusiness.${endpoint.operationId}`);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(assertFullCoverage()).toBe(true);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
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
    expect(findTool("ListTags")?.inputSchema.safeParse({ MaxResults: 500 }).success).toBe(false);
    expect(findTool("ListTags")?.inputSchema.safeParse({ Arn: "arn", MaxResults: 5 }).success).toBe(
      true
    );
    expect(findTool("GetRoom")?.inputSchema.safeParse({ RoomArn: "arn" }).success).toBe(true);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ Room: { RoomName: "Focus" } }));
    const client = new AlexaForBusinessClient({ fetch });

    const res = await callTool("GetRoom", { RoomArn: "arn:aws:a4b:room" }, client);

    expect((res as { Room?: { RoomName?: string } }).Room?.RoomName).toBe("Focus");
    const call = callAt(calls, 0);
    expect(call.url).toBe(`${BASE}/#X-Amz-Target=AlexaForBusiness.GetRoom`);
    expect(call.method).toBe("POST");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AlexaForBusinessClient({ fetch });

    await expect(callTool("ListSkills", { MaxResults: 0 }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
