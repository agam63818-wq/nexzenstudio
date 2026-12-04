'use server';

import { revalidatePath } from 'next/cache';
import { requireStoreAdmin, errorMessage, formString } from '@/lib/store/admin';
import { createRazorpayRefund, revokeEntitlementsForRefund } from '@/lib/store/commerce';

export type RefundActionResult = { ok: boolean; message: string };

function providerRefundStatus(status: string): 'created' | 'processed' | 'failed' {
  if (status === 'processed') return 'processed';
  if (status === 'failed') return 'failed';
  return 'created';
}

export async function createStoreRefund(formData: FormData): Promise<RefundActionResult> {
  try {
    const { adminClient: admin } = await requireStoreAdmin();
    const orderId = formString(formData, 'order_id');
    const paymentId = formString(formData, 'payment_id');
    const amountPaise = Number(formString(formData, 'amount_paise'));
    if (!orderId || !paymentId || !Number.isInteger(amountPaise) || amountPaise <= 0) {
      throw new Error('Choose a payment and enter a valid refund amount in paise.');
    }

    const [{ data: order, error: orderError }, { data: payment, error: paymentError }] = await Promise.all([
      admin.from('store_orders').select('id,status').eq('id', orderId).maybeSingle(),
      admin.from('store_payments').select('id,order_id,provider_payment_id,amount_paise,currency,status').eq('id', paymentId).eq('order_id', orderId).maybeSingle(),
    ]);
    if (orderError) throw orderError;
    if (paymentError) throw paymentError;
    if (!order || !payment) throw new Error('The order or payment was not found.');
    if (!['paid', 'partially_refunded'].includes(order.status)) throw new Error('Only paid orders can be refunded.');
    if (!['verified', 'partially_refunded'].includes(payment.status)) throw new Error('This payment is not eligible for a refund.');

    const { data: refunds, error: refundsError } = await admin
      .from('store_refunds')
      .select('amount_paise,status')
      .eq('payment_id', payment.id);
    if (refundsError) throw refundsError;
    const reservedAmount = (refunds ?? [])
      .filter((refund) => refund.status === 'created' || refund.status === 'processed')
      .reduce((total, refund) => total + Number(refund.amount_paise), 0);
    const remainingPaise = Number(payment.amount_paise) - reservedAmount;
    if (amountPaise > remainingPaise) throw new Error(`Refund exceeds the remaining refundable amount of ${remainingPaise} paise.`);

    const providerRefund = await createRazorpayRefund(payment.provider_payment_id, amountPaise);
    if (providerRefund.payment_id !== payment.provider_payment_id || Number(providerRefund.amount) !== amountPaise || providerRefund.currency !== payment.currency) {
      throw new Error('Razorpay returned a refund that does not match the requested payment, amount or currency.');
    }

    const result = await revokeEntitlementsForRefund({
      providerPaymentId: payment.provider_payment_id,
      refundReference: providerRefund.id,
      refundAmountPaise: amountPaise,
      status: providerRefundStatus(providerRefund.status),
    });

    revalidatePath('/admin/store/orders');
    revalidatePath('/my-purchases');
    return {
      ok: true,
      message: result.status === 'processed'
        ? `Refund processed. ${result.revoked} entitlement${result.revoked === 1 ? '' : 's'} revoked.`
        : `Refund ${result.status}; access will update when Razorpay confirms the refund.`,
    };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}
