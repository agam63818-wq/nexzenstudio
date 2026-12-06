export const PROPOSED_REFUND_POLICY_REVIEW_TITLE = 'Pending merchant/account-holder and legal review';

export const PROPOSED_REFUND_POLICY = {
  window: 'The proposed framework would allow a customer to request review within 7 calendar days of purchase through the verified support channel published on the Contact page. This is not a live refund promise until the owner approves the final policy.',
  requestDetails: 'A request should include the order ID, purchase email, product title, purchase date and amount, and a short description of the issue. Do not send card numbers, passwords, one-time codes or Razorpay secrets.',
  eligibleCases: [
    'A duplicate payment was taken for the same intended purchase.',
    'The payment was debited but checkout failed or no verified product access was created.',
    'A verified purchase has a missing, inaccessible or materially failed delivery.',
    'The delivered file is materially different from the published product description or cannot be opened after reasonable troubleshooting.',
  ],
  conditions: 'Each request is reviewed against the order, payment, entitlement and delivery records. This is a conditional review process, not an automatic promise that every request will be approved. The owner must apply any non-waivable consumer rights and may need to request limited additional information to reconcile the transaction.',
  outcome: 'If approved, the refund is initiated through Razorpay to the original payment method where possible. Provider and bank processing times apply. A full verified refund may revoke the related entitlement and buyer-only access; partial refunds and exceptions require case-by-case review.',
  approval: 'This proposed wording is not final. The merchant/account holder must approve the eligibility conditions, exceptions, merchant identity and jurisdiction, and obtain legal review before relying on it for live checkout.',
};

export const PROPOSED_REFUND_POLICY_TEXT = [
  PROPOSED_REFUND_POLICY.window,
  PROPOSED_REFUND_POLICY.requestDetails,
  'Potentially reviewable cases:',
  ...PROPOSED_REFUND_POLICY.eligibleCases.map((item) => `- ${item}`),
  PROPOSED_REFUND_POLICY.conditions,
  PROPOSED_REFUND_POLICY.outcome,
  PROPOSED_REFUND_POLICY.approval,
].join('\n\n');
