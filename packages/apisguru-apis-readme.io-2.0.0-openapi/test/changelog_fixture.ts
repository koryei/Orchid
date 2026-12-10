import type { ChangelogInput } from "../src/client";

/** Changelog payload shared by the SDK and MCP tests. */
export const changelog: ChangelogInput = {
  title: "Launch",
  body: "First release",
  hidden: true,
  type: "added",
};
