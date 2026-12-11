/**
 * Operation rows of the resource-move endpoints.
 *
 * Kept in its own module so the main table stays one short line per operation.
 */

const MOVE = "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}";

/** One operation inside a path group: HTTP method, operation id, body flag. */
type Op = readonly [string, string, (1 | undefined)?];

/** A path template followed by every operation served on it. */
export type Group = readonly [string, readonly Op[]];

/** The resource-move operations, which all take a request body. */
export const MOVE_GROUPS: readonly Group[] = [
  [`${MOVE}/moveResources`, [["POST", "Resources_MoveResources", 1]]],
  [`${MOVE}/validateMoveResources`, [["POST", "Resources_ValidateMoveResources", 1]]],
];
