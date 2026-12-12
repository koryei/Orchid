import { describe, expect, test } from "bun:test";
import { TrainingApiClient, TrainingApiError, createClient } from "../src/client";
import { findTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

function mockFetch(
  responder: (call: RecordedCall) => Response | Promise<Response>
): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const BASE = "https://southcentralus.api.cognitive.microsoft.com/customvision/v2.1/Training";
const PROJECT_ID = "64b822c5-8082-4b36-a426-27225f4aa18c";

describe("transport edges", () => {
  test("per-call headers override the client defaults", async () => {
    const { fetch, calls } = mockFetch(() => new Response("[]", { status: 200 }));
    const client = new TrainingApiClient({ fetch, headers: { "X-Trace": "default" } });

    await client.getDomains({ headers: { "X-Trace": "call" } });

    expect((calls[0] as RecordedCall).headers.get("X-Trace")).toBe("call");
  });

  test("a trailing slash on the base URL does not double the separator", () => {
    const client = createClient({ baseUrl: `${BASE}/` });
    expect(client.buildUrl("/domains")).toBe(`${BASE}/domains`);
  });

  test("a timeout aborts a hung request and surfaces the failure", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("timed out")), 10);
        })
    );
    const client = new TrainingApiClient({ fetch, maxRetries: 0, timeoutMs: 5 });

    await expect(client.getDomains()).rejects.toThrow();
  });

  test("a missing path parameter fails before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => new Response("{}", { status: 200 }));
    const client = new TrainingApiClient({ fetch });

    await expect(client.getProject({} as { projectId: string })).rejects.toThrow(
      /Missing required path parameter/
    );
    expect(calls).toHaveLength(0);
  });

  test("an empty 200 body resolves to undefined and a text body stays text", async () => {
    const empty = mockFetch(() => new Response("", { status: 200 }));
    const client = new TrainingApiClient({ fetch: empty.fetch });
    expect(await client.getDomains()).toBeUndefined();

    const text = mockFetch(() => new Response("plain text", { status: 200 }));
    const textClient = new TrainingApiClient({ fetch: text.fetch });
    const value: unknown = await textClient.invoke("GetDomains");
    expect(value).toBe("plain text");
  });

  test("a retryable status is retried up to maxRetries and then thrown", async () => {
    const { fetch, calls } = mockFetch(() => new Response("busy", { status: 502 }));
    const client = new TrainingApiClient({ fetch, maxRetries: 1 });

    await expect(client.getDomains()).rejects.toBeInstanceOf(TrainingApiError);
    expect(calls).toHaveLength(2);
  });

  test("every tool name is the camelCase form of its operation id", () => {
    expect(findTool("getImageRegionProposals")?.path).toBe(
      "/{projectId}/images/{imageId}/regionproposals"
    );
    expect(findTool("createImagesFromData")).toBeDefined();
    expect(findTool("CreateImagesFromData")).toBeUndefined();
  });

  test("multipart operations require the image payload in their schema", () => {
    const schema = findTool("createImagesFromData")?.inputSchema;
    expect(schema?.safeParse({ projectId: PROJECT_ID }).success).toBe(false);
    expect(schema?.safeParse({ projectId: PROJECT_ID, imageData: "" }).success).toBe(false);
    expect(schema?.safeParse({ projectId: PROJECT_ID, imageData: "aGVsbG8=" }).success).toBe(true);
  });
});
