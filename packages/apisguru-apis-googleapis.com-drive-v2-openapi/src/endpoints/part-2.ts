import type { EndpointTuple } from "../types";

/** Operations of the `drives` resource. */
export const PART_2: readonly EndpointTuple[] = [
  ["GET", "/drives", "drive.drives.list"],
  ["POST", "/drives", "drive.drives.insert"],
  ["DELETE", "/drives/{driveId}", "drive.drives.delete"],
  ["GET", "/drives/{driveId}", "drive.drives.get"],
  ["PUT", "/drives/{driveId}", "drive.drives.update"],
  ["POST", "/drives/{driveId}/hide", "drive.drives.hide"],
  ["POST", "/drives/{driveId}/unhide", "drive.drives.unhide"],
];
