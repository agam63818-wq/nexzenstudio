import { NextResponse } from 'next/server';
import { createCheckoutOrder } from '@/lib/store/commerce';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      items?: Array<{ slug?: string; quantity?: number }>;
      email?: string;
    };

    const result = await createCheckoutOrder({
      items: (body.items ?? []).map((item) => ({ slug: String(item.slug ?? ''), quantity: item.quantity })),
      email: body.email,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error('Store order creation failed:', error);
    return NextResponse.json({ error: 'Unable to create a secure checkout order right now.' }, { status: 400 });
  }
}
