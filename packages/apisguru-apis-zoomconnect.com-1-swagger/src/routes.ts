/**
 * Compact route table for the ZoomConnect SMS API.
 *
 * One line per OpenAPI operation: `name <METHOD letter><argument kind><path>`.
 * The path is relative to `/api/rest/v1`. Deriving everything (endpoint
 * manifest, MCP tools, client methods) from this table keeps the SDK tiny and
 * makes 100% endpoint parity a structural property rather than a checklist.
 */
import type { EndpointSpec } from "./types";

const API = "/api/rest/v1";
const METHODS: Record<string, string> = { G: "GET", P: "POST", U: "PUT", D: "DELETE" };

/** One row of the route table. */
export interface Route {
  readonly name: string;
  readonly method: string;
  readonly path: string;
  /** Argument shape of the generated method (see {@link ROUTE_TEXT}). */
  readonly kind: number;
}

/**
 * Argument kinds:
 * 0 none, 1 query, 2 body, 3 one path parameter, 4 path parameter + body,
 * 5 two path parameters, 6 token path + query, 7 multipart audio,
 * 8 single string query parameter.
 */
const ROUTE_TEXT = `getBalance G0/account/balance
getStatistics G1/account/statistics
transfer P2/account/transfer
searchUser G8/account/user
createUser U2/account/user
getUser G3/account/user/{userId}
updateUser P4/account/user/{userId}
listContacts G0/contacts/all
createContact P2/contacts/create
deleteContact D3/contacts/{contactId}
getContact G3/contacts/{contactId}
updateContact P4/contacts/{contactId}
removeContactFromGroupGet G5/contacts/{contactId}/addFromGroup/{groupId}
removeContactFromGroupPost P5/contacts/{contactId}/addFromGroup/{groupId}
addContactToGroupGet G5/contacts/{contactId}/addToGroup/{groupId}
addContactToGroupPost P5/contacts/{contactId}/addToGroup/{groupId}
listGroups G0/groups/all
createGroup P2/groups/create
deleteGroup D3/groups/{groupId}
getGroup G3/groups/{groupId}
updateGroup P4/groups/{groupId}
addGroupContactGet G5/groups/{groupId}/addContact/{contactId}
addGroupContactPost P5/groups/{groupId}/addContact/{contactId}
removeGroupContactGet G5/groups/{groupId}/removeContact/{contactId}
removeGroupContactPost P5/groups/{groupId}/removeContact/{contactId}
listMessages G1/messages/all
analyseFull P2/messages/analyse/full
analyseMessageCreditCost P2/messages/analyse/message-credit-cost
analyseMessageEncoding P2/messages/analyse/message-encoding
analyseMessageLength P2/messages/analyse/message-length
analyseMessageLengthWithinMaxAllowed P2/messages/analyse/message-length-within-max-allowed
analyseNumberOfMessages P2/messages/analyse/number-of-messages
deleteMessage D3/messages/{messageId}
getMessage G3/messages/{messageId}
markMessageReadPost P3/messages/{messageId}/markRead
markMessageReadPut U3/messages/{messageId}/markRead
markMessageUnreadPost P3/messages/{messageId}/markUnread
markMessageUnreadPut U3/messages/{messageId}/markUnread
getSendExample G0/sms/send
sendSms P2/sms/send
getSendBulkExample G0/sms/send-bulk
sendSmsBulk P2/sms/send-bulk
sendUrlParametersGet G1/sms/send-url-parameters
sendUrlParametersPost P1/sms/send-url-parameters
sendUrlGet G6/sms/send-url/{token}
sendUrlPost P6/sms/send-url/{token}
listTemplates G0/templates/all
deleteTemplate D3/templates/{templateId}
getTemplate G3/templates/{templateId}
listVoiceMessages G1/voice/all
sendSingleAudio P7/voice/single-audio
sendSingleText P2/voice/single-text
deleteVoiceMessage D3/voice/{messageId}
getVoiceMessage G3/voice/{messageId}`;

/** Every route of the OpenAPI document, in spec order. */
export const ROUTES: readonly Route[] = ROUTE_TEXT.split("\n").map((line) => {
  const gap = line.indexOf(" ");
  const head = line.slice(gap + 1);
  return {
    name: line.slice(0, gap),
    method: METHODS[head.charAt(0)] ?? "GET",
    kind: Number(head.charAt(1)),
    path: API + head.slice(2),
  };
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((route) => ({
  method: route.method,
  path: route.path,
  operationId: route.name,
}));
