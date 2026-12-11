import { describe, expect, test } from "bun:test";
import { createClient, resolveSameOrigin } from "../src/client";
import { findTool } from "../src/mcp";

const BASE = "https://comprehend.us-east-1.amazonaws.com";

describe("package export surface", () => {
  test("findTool resolves a registered tool and rejects an unknown name", () => {
    expect(findTool("DetectSentiment")?.name).toBe("DetectSentiment");
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("the default client is pinned to the us-east-1 service origin", () => {
    const client = createClient();
    expect(client.buildUrl("/")).toBe(`${BASE}/`);
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=Comprehend_20171127.DetectSentiment")).toBe(
      `${BASE}/#X-Amz-Target=Comprehend_20171127.DetectSentiment`
    );
  });
});
