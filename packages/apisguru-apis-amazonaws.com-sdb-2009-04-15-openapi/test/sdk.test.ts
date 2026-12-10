import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SDB_ACTIONS,
  SimpleDbClient,
  SimpleDbError,
  createClient,
} from "../src/client";
import { appendQuery, escapeXml, resolveSameOrigin, sanitizeHeaderValue, unescapeXml } from "../src/url";
import { findAll, parseXml, renderDocument, textOf } from "../src/xml";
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

function xml(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/xml" } });
}

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://sdb.us-east-1.amazonaws.com";
const AUTH = { AWSAccessKeyId: "AKIDEXAMPLE", Timestamp: "2024-01-01T00:00:00Z", Signature: "sig" };

describe("SimpleDbClient", () => {
  test("defaults to the us-east-1 endpoint and honours region overrides", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/")).toBe(`${BASE}/`);
    expect(new SimpleDbClient({ region: "eu-west-1" }).endpoint).toBe(
      "https://sdb.eu-west-1.amazonaws.com"
    );
  });

  test("listDomains sends a signed GET and parses domain names plus NextToken", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml(
        "<ListDomainsResponse><ListDomainsResult><DomainName>alpha</DomainName>" +
          "<DomainName>beta</DomainName><NextToken>t2</NextToken></ListDomainsResult>" +
          "<ResponseMetadata><RequestId>req-1</RequestId><BoxUsage>0.0001</BoxUsage>" +
          "</ResponseMetadata></ListDomainsResponse>"
      )
    );
    const client = new SimpleDbClient({ fetch, authParams: AUTH });

    const res = await client.listDomains({ MaxNumberOfDomains: 5, NextToken: "t1" });

    expect(res.DomainNames).toEqual(["alpha", "beta"]);
    expect(res.NextToken).toBe("t2");
    expect(res.RequestId).toBe("req-1");
    expect(res.BoxUsage).toBe("0.0001");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.searchParams.get("Action")).toBe("ListDomains");
    expect(url.searchParams.get("Version")).toBe("2009-04-15");
    expect(url.searchParams.get("MaxNumberOfDomains")).toBe("5");
    expect(url.searchParams.get("NextToken")).toBe("t1");
    expect(url.searchParams.get("Signature")).toBe("sig");
    expect(call.body).toBeUndefined();
  });

  test("getAttributes flattens repeated AttributeName parameters and parses attributes", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml(
        "<GetAttributesResponse><GetAttributesResult>" +
          "<Attribute><Name>color</Name><Value>red</Value></Attribute>" +
          "<Attribute><Name>size</Name><Value>XL</Value></Attribute>" +
          "</GetAttributesResult></GetAttributesResponse>"
      )
    );
    const client = new SimpleDbClient({ fetch });

    const res = await client.getAttributes({
      DomainName: "mydomain",
      ItemName: "item-1",
      AttributeNames: ["color", "size"],
      ConsistentRead: true,
    });

    expect(res.Attributes).toEqual([
      { Name: "color", Value: "red" },
      { Name: "size", Value: "XL" },
    ]);
    const url = new URL(callAt(calls, 0).url);
    expect(url.searchParams.getAll("AttributeName.0")).toEqual(["color"]);
    expect(url.searchParams.getAll("AttributeName.1")).toEqual(["size"]);
    expect(url.searchParams.get("ConsistentRead")).toBe("true");
  });

  test("select parses items with nested attributes", async () => {
    const { fetch } = mockFetch(() =>
      xml(
        "<SelectResponse><SelectResult><Item><Name>book</Name>" +
          "<Attribute><Name>author</Name><Value>Ada</Value></Attribute>" +
          "</Item><NextToken>page2</NextToken></SelectResult></SelectResponse>"
      )
    );
    const client = new SimpleDbClient({ fetch });

    const res = await client.select({ SelectExpression: "select * from book" });

    expect(res.Items).toHaveLength(1);
    expect(res.Items[0]?.Name).toBe("book");
    expect(res.Items[0]?.Attributes[0]).toEqual({ Name: "author", Value: "Ada" });
    expect(res.NextToken).toBe("page2");
  });

  test("putAttributes escapes values into Item.X.Attribute.Y query keys", async () => {
    const { fetch, calls } = mockFetch(() => xml(""));
    const client = new SimpleDbClient({ fetch });

    await client.putAttributes({
      DomainName: "mydomain",
      ItemName: "item-1",
      Attributes: [{ Name: "color", Value: "red & blue", Replace: true }],
      Expected: { Name: "color", Value: "green", Exists: true },
    });

    const params = new URL(callAt(calls, 0).url).searchParams;
    expect(params.get("Attribute.0.Name")).toBe("color");
    expect(params.get("Attribute.0.Value")).toBe("red & blue");
    expect(params.get("Attribute.0.Replace")).toBe("true");
    expect(params.get("Expected.Name")).toBe("color");
    expect(params.get("Expected.Value")).toBe("green");
    expect(params.get("Expected.Exists")).toBe("true");
  });

  test("selectPost sends an XML body and sets the XML content type", async () => {
    const { fetch, calls } = mockFetch(() => xml("<SelectResponse/>"));
    const client = new SimpleDbClient({ fetch });

    await client.selectPost({ SelectExpression: "select * from d where a = '1 < 2'" });

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(call.headers.get("Content-Type")).toBe("text/xml; charset=utf-8");
    expect(call.body).toContain("<SelectRequest>");
    expect(call.body).toContain("<SelectExpression>select * from d where a = &apos;1 &lt; 2&apos;</SelectExpression>");
    const url = new URL(call.url);
    expect(url.searchParams.get("Action")).toBe("Select");
    expect(url.searchParams.get("Version")).toBe("2009-04-15");
  });

  test("batchPutAttributesPost renders nested Item and Attribute elements", async () => {
    const { fetch, calls } = mockFetch(() => xml(""));
    const client = new SimpleDbClient({ fetch });

    await client.batchPutAttributesPost({
      DomainName: "mydomain",
      Items: [{ Name: "i1", Attributes: [{ Name: "a", Value: "1" }, { Name: "b", Value: "2" }] }],
    });

    const body = callAt(calls, 0).body ?? "";
    expect(body.startsWith("<BatchPutAttributesRequest>")).toBe(true);
    expect(body).toContain("<DomainName>mydomain</DomainName>");
    expect(body).toContain("<Item><ItemName>i1</ItemName>");
    expect((body.match(/<Attribute>/g) ?? []).length).toBe(2);
  });

  test("domainMetadata coerces numeric fields", async () => {
    const { fetch } = mockFetch(() =>
      xml(
        "<DomainMetadataResponse><DomainMetadataResult><ItemCount>7</ItemCount>" +
          "<Timestamp>1700000000</Timestamp></DomainMetadataResult></DomainMetadataResponse>"
      )
    );
    const client = new SimpleDbClient({ fetch });

    const res = await client.domainMetadata({ DomainName: "mydomain" });

    expect(res.ItemCount).toBe(7);
    expect(res.Timestamp).toBe(1700000000);
  });

  test("retries on 429 honouring Retry-After, then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      }
      return xml("<CreateDomainResponse/>");
    });
    const client = new SimpleDbClient({ fetch, maxRetries: 2 });

    await client.createDomain({ DomainName: "mydomain" });

    expect(calls).toHaveLength(2);
  });

  test("gives up after maxRetries on repeated 503", async () => {
    const { fetch, calls } = mockFetch(() => new Response("unavailable", { status: 503 }));
    const client = new SimpleDbClient({ fetch, maxRetries: 1 });

    await expect(client.deleteDomain({ DomainName: "mydomain" })).rejects.toBeInstanceOf(
      SimpleDbError
    );
    expect(calls).toHaveLength(2);
  });

  test("throws SimpleDbError carrying the parsed error code on 400", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml(
        "<ErrorResponse><Error><Type>Sender</Type><Code>NoSuchDomain</Code>" +
          "<Message>The specified domain does not exist.</Message></Error></ErrorResponse>",
        400
      )
    );
    const client = new SimpleDbClient({ fetch });

    let caught: unknown;
    try {
      await client.createDomain({ DomainName: "missing" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(SimpleDbError);
    const apiError = caught as SimpleDbError;
    expect(apiError.status).toBe(400);
    expect(apiError.code).toBe("NoSuchDomain");
    expect(apiError.message).toContain("NoSuchDomain");
    expect(calls).toHaveLength(1);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new SimpleDbClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.deleteDomain({ DomainName: "mydomain" })).rejects.toThrow();
  });

  test("refuses to build a URL that escapes the configured origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
  });

  test("rejects CRLF sequences in header values", () => {
    expect(sanitizeHeaderValue("ok")).toBe("ok");
    expect(() => sanitizeHeaderValue("a\r\nX-Injected: 1")).toThrow(/CRLF/);
  });

  test("every declared endpoint path is dispatchable and origin-locked", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = new URL(client.buildUrl(endpoint.path));
      expect(url.origin).toBe(BASE);
    }
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares a GET and a POST for each of the 10 SimpleDB actions", () => {
    expect(SDB_ACTIONS).toHaveLength(10);
    expect(SDK_ENDPOINTS).toHaveLength(20);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(20);
    for (const action of SDB_ACTIONS) {
      expect(keys.has(`GET /#Action=${action}`)).toBe(true);
      expect(keys.has(`POST /#Action=${action}`)).toBe(true);
    }
  });
});

describe("url helpers", () => {
  test("appendQuery drops empty values and preserves fragments", () => {
    expect(appendQuery("/", { a: undefined })).toBe("/");
    expect(appendQuery("/", { a: "1", b: "x y" })).toBe("/?a=1&b=x+y");
    expect(appendQuery("/p?x=0#f", { a: "1" })).toBe("/p?x=0&a=1#f");
  });

  test("escapeXml round-trips with unescapeXml", () => {
    const raw = `<a href="x">&'</a>`;
    expect(escapeXml(raw)).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&apos;&lt;/a&gt;");
    expect(unescapeXml(escapeXml(raw))).toBe(raw);
  });
});

describe("xml helpers", () => {
  test("parseXml handles attributes, self-closing tags and CDATA", () => {
    const root = parseXml(
      '<?xml version="1.0"?><!-- comment --><r a="1"><empty/><t><![CDATA[<raw>]]></t></r>'
    );
    expect(root?.name).toBe("r");
    expect(root?.attributes.a).toBe("1");
    expect(findAll(root, "empty")).toHaveLength(1);
    expect(textOf(root, "t")).toBe("<raw>");
  });

  test("renderDocument repeats array elements and self-closes empty objects", () => {
    expect(renderDocument("R", { A: ["1", "2"], B: { C: "3" }, D: [] })).toBe(
      "<R><A>1</A><A>2</A><B><C>3</C></B></R>"
    );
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
    expect(findTool("CreateDomain")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("CreateDomain")?.inputSchema.safeParse({ DomainName: "ab" }).success).toBe(false);
    expect(findTool("CreateDomain")?.inputSchema.safeParse({ DomainName: "abc" }).success).toBe(true);
    expect(findTool("ListDomains")?.inputSchema.safeParse({ MaxNumberOfDomains: 500 }).success).toBe(
      false
    );
    expect(findTool("Select")?.inputSchema.safeParse({ SelectExpression: "" }).success).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() =>
      xml(
        "<SelectResponse><SelectResult><Item><Name>i1</Name></Item></SelectResult></SelectResponse>"
      )
    );
    const client = new SimpleDbClient({ fetch });

    const res = await callTool("Select", { SelectExpression: "select * from d" }, client);

    const items = (res as { Items?: Array<{ Name?: string }> }).Items;
    expect(items?.[0]?.Name).toBe("i1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(new URL(call.url).searchParams.get("SelectExpression")).toBe("select * from d");
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => xml(""));
    const client = new SimpleDbClient({ fetch });

    await expect(callTool("CreateDomain", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
