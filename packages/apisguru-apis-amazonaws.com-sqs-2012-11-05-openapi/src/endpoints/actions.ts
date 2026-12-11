/**
 * Amazon SQS 2012-11-05 action table.
 *
 * SQS is a query-protocol API: every action is addressed either by the
 * queue-scoped resource path (`/{AccountNumber}/{QueueName}/#Action=X`) or by
 * the account-root path (`/#Action=X`), and each action accepts GET and POST.
 * The mask letters below record which combination each action exposes:
 *   g = queue-scoped GET   p = queue-scoped POST
 *   G = root GET           P = root POST
 */
export const ACTION_TABLE: readonly string[] = [
  "AddPermission:gP",
  "CancelMessageMoveTask:GP",
  "ChangeMessageVisibility:gP",
  "ChangeMessageVisibilityBatch:gP",
  "CreateQueue:gpGP",
  "DeleteMessage:gP",
  "DeleteMessageBatch:gP",
  "DeleteQueue:gP",
  "GetQueueAttributes:gP",
  "GetQueueUrl:GP",
  "ListDeadLetterSourceQueues:gP",
  "ListMessageMoveTasks:GP",
  "ListQueueTags:gP",
  "ListQueues:GP",
  "PurgeQueue:gP",
  "ReceiveMessage:gP",
  "RemovePermission:gP",
  "SendMessage:gP",
  "SendMessageBatch:gP",
  "SetQueueAttributes:gP",
  "StartMessageMoveTask:GP",
  "TagQueue:gP",
  "UntagQueue:gP",
];
