export const SUB_ID = "00000000-0000-0000-0000-000000000000";
export const RESOURCE_GROUP = "rg-orchid";
export const SERVICE_NAME = "apim-orchid";

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const NOTIFICATIONS_PATH = `${SERVICE_PATH}/notifications`;
export const NOTIFICATION_NAME = "RequestPublisherNotificationMessage";
export const NOTIFICATION_PATH = `${NOTIFICATIONS_PATH}/${NOTIFICATION_NAME}`;

export const EMAIL = "dev@orchid.test";
export const USER_ID = "user-1";

export const RECIPIENT_EMAILS_PATH = `${NOTIFICATION_PATH}/recipientEmails`;
export const RECIPIENT_EMAIL_PATH = `${RECIPIENT_EMAILS_PATH}/${EMAIL}`;
export const RECIPIENT_USERS_PATH = `${NOTIFICATION_PATH}/recipientUsers`;
export const RECIPIENT_USER_PATH = `${RECIPIENT_USERS_PATH}/${USER_ID}`;

export const NOTIFICATION = {
  id: `/notifications/${NOTIFICATION_NAME}`,
  name: NOTIFICATION_NAME,
  type: "Microsoft.ApiManagement/service/notifications",
  properties: {
    title: "Subscription request",
    description: "Someone requested a subscription",
    recipients: { emails: [EMAIL], users: [USER_ID] },
  },
} as const;

export const NOTIFICATION_PAGE = {
  value: [NOTIFICATION],
  nextLink: "https://management.azure.com/next",
} as const;

export const RECIPIENT_EMAIL = {
  id: `/notifications/${NOTIFICATION_NAME}/recipientEmails/${EMAIL}`,
  name: EMAIL,
  type: "Microsoft.ApiManagement/service/notifications/recipientEmails",
  properties: { email: EMAIL },
} as const;

export const RECIPIENT_EMAIL_PAGE = {
  value: [RECIPIENT_EMAIL],
  nextLink: "https://management.azure.com/next",
} as const;

export const RECIPIENT_USER = {
  id: `/notifications/${NOTIFICATION_NAME}/recipientUsers/${USER_ID}`,
  name: USER_ID,
  type: "Microsoft.ApiManagement/service/notifications/recipientUsers",
  properties: { userId: USER_ID },
} as const;

export const RECIPIENT_USER_PAGE = {
  value: [RECIPIENT_USER],
  nextLink: "https://management.azure.com/next",
} as const;

export const ERROR_BODY = {
  error: { code: "ServiceUnavailable", message: "The service is unavailable", details: [] },
} as const;
