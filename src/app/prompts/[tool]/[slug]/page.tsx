import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

export const metadata: Metadata = { title: 'Archived page', robots: { index: false, follow: false } };

export default function PromptDetailPage() {
  notFound();
}
