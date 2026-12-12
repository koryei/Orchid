import { describe, expect, test } from "bun:test";
import {
  OPERATION_IDS,
  SDK_ENDPOINTS,
  ThingsGraphClient,
  appendQuery,
  backoffMs,
  createClient,
  methodName,
  operationPath,
  parseBody,
  resolveSameOrigin,
} from "../src/client";
import type { JsonObject } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const BASE = "https://iotthingsgraph.us-east-1.amazonaws.com";

interface Recorded {
  url: string;
  body: string | undefined;
  target: string | null;
}

function mockFetch(status = 200): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url,
      body: typeof init?.body === "string" ? init.body : undefined,
      target: headers.get("X-Amz-Target"),
    });
    return new Response("{}", { status });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

/** Calls a generated method by name on the untyped view of a client. */
async function call(
  client: ThingsGraphClient,
  name: string,
  body: JsonObject = {}
): Promise<unknown> {
  const method = (client as unknown as Record<string, unknown>)[name];
  if (typeof method !== "function") {
    throw new Error(`missing generated method ${name}`);
  }
  return (method as (this: ThingsGraphClient, input: JsonObject) => Promise<unknown>).call(
    client,
    body
  );
}

describe("operation table", () => {
  test("every row decodes to a unique operation id and a dispatchable method", () => {
    expect(OPERATION_IDS).toHaveLength(35);
    expect(new Set(OPERATION_IDS).size).toBe(35);
    const client = createClient();
    for (const operationId of OPERATION_IDS) {
      expect(methodName(operationId)).toBe(
        operationId.charAt(0).toLowerCase() + operationId.slice(1)
      );
      const method = (client as unknown as Record<string, unknown>)[methodName(operationId)];
      expect(typeof method).toBe("function");
      expect(operationPath(operationId)).toBe(
        `/#X-Amz-Target=IotThingsGraphFrontEndService.${operationId}`
      );
    }
  });

  test("SDK_ENDPOINTS and MCP_TOOLS are built from the same rows", () => {
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([...OPERATION_IDS]);
    expect(MCP_TOOLS.map((t) => t.name)).toEqual([...OPERATION_IDS]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.method).toBe("POST");
    }
  });

  test("only paging rows send maxResults and nextToken as query parameters", async () => {
    const { fetch, calls } = mockFetch();
    const client = new ThingsGraphClient({ fetch });

    await client.getFlowTemplateRevisions({ id: "urn:tdm:x", maxResults: 5, nextToken: "t" });
    await call(client, "getFlowTemplate", { id: "urn:tdm:x", maxResults: 5 });

    expect(calls[0]?.url).toBe(
      `${BASE}/?maxResults=5&nextToken=t#X-Amz-Target=IotThingsGraphFrontEndService.GetFlowTemplateRevisions`
    );
    expect(calls[1]?.url).toBe(
      `${BASE}/#X-Amz-Target=IotThingsGraphFrontEndService.GetFlowTemplate`
    );
  });

  test("paging values of the wrong type are dropped instead of being stringified", async () => {
    const { fetch, calls } = mockFetch();
    const client = new ThingsGraphClient({ fetch });

    await call(client, "searchThings", { entityId: "urn:tdm:x", maxResults: "7", nextToken: 3 });

    expect(calls[0]?.url).toBe(`${BASE}/#X-Amz-Target=IotThingsGraphFrontEndService.SearchThings`);
    const sent = JSON.parse(calls[0]?.body ?? "{}") as JsonObject;
    expect(sent.maxResults).toBe("7");
  });

  test("every operation dispatches its own X-Amz-Target over the mock transport", async () => {
    const { fetch, calls } = mockFetch();
    const client = new ThingsGraphClient({ fetch });

    for (const operationId of OPERATION_IDS) {
      await call(client, methodName(operationId));
    }

    expect(calls).toHaveLength(35);
    expect(calls.map((c) => c.target)).toEqual(
      OPERATION_IDS.map((id) => `IotThingsGraphFrontEndService.${id}`)
    );
  });
});

describe("path and query helpers", () => {
  test("appendQuery keeps the fragment last and encodes values", () => {
    expect(appendQuery("/#T", {})).toBe("/#T");
    expect(appendQuery("/#T", { a: "", b: undefined })).toBe("/#T");
    expect(appendQuery("/#T", { a: "x y", b: 2 })).toBe("/?a=x+y&b=2#T");
    expect(appendQuery("/?k=v#T", { a: 1 })).toBe("/?k=v&a=1#T");
    expect(appendQuery("/plain", { a: 1 })).toBe("/plain?a=1");
  });

  test("appendQuery refuses hostile values", () => {
    expect(() => appendQuery("/#T", { nextToken: "a\r\nb" })).toThrow(/control/);
    expect(() => appendQuery("/#T", { nextToken: "a\\b" })).toThrow(/backslash/);
    expect(() => appendQuery("/#T", { nextToken: "%2f%2e" })).toThrow(/encoded/);
    expect(() => appendQuery("/#T", { nextToken: "x/../y" })).toThrow(/traversal/);
    expect(() => appendQuery("/#T", { nextToken: "__proto__" })).toThrow(/unsafe key/);
  });

  test("operationPath refuses ids that could inject headers", () => {
    expect(() => operationPath("Get\r\nHost")).toThrow(/malformed/);
    expect(() => operationPath("")).toThrow(/malformed/);
    expect(() => operationPath("Get Entities")).toThrow(/malformed/);
    expect(operationPath("GetEntities")).toBe(
      "/#X-Amz-Target=IotThingsGraphFrontEndService.GetEntities"
    );
  });

  test("resolveSameOrigin keeps the base origin and refuses escapes", () => {
    expect(resolveSameOrigin(BASE, "/#X")).toBe(`${BASE}/#X`);
    expect(resolveSameOrigin(BASE, "rel")).toBe(`${BASE}/rel`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com")).toThrow(/foreign/);
    expect(() => resolveSameOrigin(BASE, "https://evil.example.com")).toThrow(/foreign/);
    expect(() => resolveSameOrigin(BASE, "/a\\b")).toThrow(/foreign/);
  });
});

describe("backoff and body parsing edges", () => {
  test("backoffMs falls back to linear growth on unusable headers", () => {
    expect(backoffMs(0, 50, null)).toBe(50);
    expect(backoffMs(3, 10, "-5")).toBe(40);
    expect(backoffMs(1, 10, "not a date")).toBe(20);
    expect(backoffMs(0, 50, "2", 1500)).toBe(1500);
    expect(backoffMs(0, 50, "0.5")).toBe(500);
  });

  test("parseBody handles empty, JSON and text bodies", () => {
    expect(parseBody("")).toEqual({});
    expect(parseBody("\n\t ")).toEqual({});
    expect(parseBody('{"a":[1]}')).toEqual({ a: [1] });
    expect(parseBody("null")).toBeNull();
    expect(parseBody("oops")).toBe("oops");
  });
});
