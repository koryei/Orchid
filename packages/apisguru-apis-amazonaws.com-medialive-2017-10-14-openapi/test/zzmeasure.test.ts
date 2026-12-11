import { describe, expect, test } from "bun:test";
import { MediaLiveClient, SDK_ENDPOINTS, createClient } from "../src/client";

function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

describe("generated route table", () => {
  test("every SDK endpoint is backed by a generated client method", () => {
    const client = createClient();
    expect(SDK_ENDPOINTS).toHaveLength(62);
    for (const endpoint of SDK_ENDPOINTS) {
      const method = (client as unknown as Record<string, unknown>)[methodName(endpoint.operationId)];
      expect(typeof method).toBe("function");
    }
  });

  test("operation methods resolve path placeholders and fragment query keys", async () => {
    const calls: Array<{ url: string; method: string }> = [];
    const fetchImpl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      calls.push({
        url: typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url,
        method: init?.method ?? "GET",
      });
      return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
    };
    const client = new MediaLiveClient({ fetch: fetchImpl as typeof globalThis.fetch });

    await client.describeThumbnails({ channelId: "42", pipelineId: "1", thumbnailType: "CURRENT_ACTIVE" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/prod/channels/42/thumbnails");
    expect(url.searchParams.get("pipelineId")).toBe("1");
    expect(url.searchParams.get("thumbnailType")).toBe("CURRENT_ACTIVE");

    expect(() => client.describeInputDeviceThumbnail({ inputDeviceId: "hd-1" } as never)).toThrow(
      /Missing required query parameter: accept/
    );
  });

  test("dashed path parameters map to camelCase input keys", async () => {
    const urls: string[] = [];
    const fetchImpl = async (input: string | URL | Request): Promise<Response> => {
      urls.push(typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url);
      return new Response("", { status: 204 });
    };
    const client = new MediaLiveClient({ fetch: fetchImpl as typeof globalThis.fetch });

    await client.listTagsForResource({ resourceArn: "arn:aws:medialive:us-east-1:1:channel:2" });

    expect(new URL(urls[0] ?? "").pathname).toBe("/prod/tags/arn%3Aaws%3Amedialive%3Aus-east-1%3A1%3Achannel%3A2");
  });
});
