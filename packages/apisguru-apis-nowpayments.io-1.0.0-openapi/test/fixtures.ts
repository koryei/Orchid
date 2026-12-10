// Shared sample payloads captured from the NOWPayments OpenAPI examples.
// Imported by the SDK, subscription and MCP test suites.

/** One payment row as returned by `GET /v1/payment/`. */
export const samplePayment = {
  payment_id: 5524759814,
  payment_status: "finished",
  pay_address: "TNDFkiSmBQorNFacb3735q8MnT29sn8BLn",
  price_amount: 5,
  price_currency: "usd",
  pay_amount: 165.652609,
  actually_paid: 180,
  pay_currency: "trx",
  order_id: "RGDBP-21314",
  order_description: "Apple Macbook Pro 2019 x 1",
  purchase_id: "4944856743",
  outcome_amount: 178.9005,
  outcome_currency: "trx",
  created_at: "2020-12-16T14:30:43.306Z",
  updated_at: "2020-12-16T14:40:46.523Z",
};

/** One transfer record as returned by `GET /v1/sub-partner/transfers`. */
export const sampleTransfer = {
  amount: "1",
  created_at: "2022-10-09T18:53:21.975Z",
  currency: "usdtbsc",
  from_sub_id: "5209391548",
  id: "111394288",
  status: "FINISHED",
  to_sub_id: "111394288",
  updated_at: "2022-10-09T18:55:00.696Z",
};

/** One recurring payment plan as returned by `GET /v1/subscriptions/plans`. */
export const samplePlan = {
  amount: 0.1,
  cancel_url: null,
  created_at: "2022-10-04T16:10:06.214Z",
  currency: "USD",
  id: "76215585",
  interval_day: "3",
  ipn_callback_url: null,
  partially_paid_url: null,
  success_url: null,
  title: "second sub plan",
  updated_at: "2022-10-04T16:10:06.214Z",
};

/** One recurring payment as returned by `GET /v1/subscriptions`. */
export const sampleRecurringPayment = {
  created_at: "2022-10-09T22:15:50.808Z",
  expire_date: "2022-10-11T00:02:00.025Z",
  id: "1515573197",
  is_active: true,
  status: "PAID",
  subscriber: { sub_partner_id: "111394288" },
  subscription_plan_id: "111394288",
  updated_at: "2022-10-09T22:15:50.808Z",
};
