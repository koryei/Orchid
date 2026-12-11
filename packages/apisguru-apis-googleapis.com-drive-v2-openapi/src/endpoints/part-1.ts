import type { EndpointTuple } from "../types";

/** Operations of the `about`, `apps`, `changes` and `channels` resources. */
export const PART_1: readonly EndpointTuple[] = [
  ["GET", "/about", "drive.about.get"],
  ["GET", "/apps", "drive.apps.list"],
  ["GET", "/apps/{appId}", "drive.apps.get"],
  ["GET", "/changes", "drive.changes.list"],
  ["GET", "/changes/startPageToken", "drive.changes.getStartPageToken"],
  ["POST", "/changes/watch", "drive.changes.watch"],
  ["GET", "/changes/{changeId}", "drive.changes.get"],
  ["POST", "/channels/stop", "drive.channels.stop"],
];
