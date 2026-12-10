import { NAMESPACE_PATH, QUEUE_PATH, QUEUE_RULE_PATH } from "./fixtures";

/**
 * Expected request paths for the queue CRUD + authorization-rule workflow.
 *
 * The workflow issues, in order: listQueues, getQueue, createOrUpdateQueue,
 * listQueueAuthorizationRules, getQueueAuthorizationRule,
 * postQueueAuthorizationRule, listQueueKeys, regenerateQueueKeys,
 * deleteQueueAuthorizationRule, deleteQueue.
 */
export const QUEUE_WORKFLOW = {
  listQueues: `${NAMESPACE_PATH}/queues`,
  listKeys: `${QUEUE_RULE_PATH}/ListKeys`,
  regenerateKeys: `${QUEUE_RULE_PATH}/regenerateKeys`,
  deleteQueue: QUEUE_PATH,
} as const;

/** Index of the `ListKeys` call within the queue workflow. */
export const QUEUE_WORKFLOW_LIST_KEYS_INDEX = 6;

/** Index of the `regenerateKeys` call within the queue workflow. */
export const QUEUE_WORKFLOW_REGENERATE_KEYS_INDEX = 7;

/** Index of the authorization-rule delete call within the queue workflow. */
export const QUEUE_WORKFLOW_DELETE_RULE_INDEX = 8;

/** Index of the queue delete call within the queue workflow. */
export const QUEUE_WORKFLOW_DELETE_QUEUE_INDEX = 9;
