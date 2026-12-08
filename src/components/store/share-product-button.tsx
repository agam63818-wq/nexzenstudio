'use client';

import { Share2 } from 'lucide-react';
import { useState } from 'react';

export function ShareProductButton({ title }: { title: string }) {
  const [message, setMessage] = useState('');

  async function share() {
    const url = window.location.href.split('#')[0];
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        setMessage('Shared');
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setMessage('Link copied');
      } else {
        setMessage('Copy the page URL to share');
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setMessage('Copy the page URL to share');
    }
    window.setTimeout(() => setMessage(''), 2200);
  }

  return (
    <button
      type="button"
      onClick={share}
      aria-label={message || `Share ${title}`}
      aria-live="polite"
      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-line px-3.5 text-[12px] font-medium text-muted transition hover:bg-white/[0.06] hover:text-fg"
    >
      <Share2 size={13} aria-hidden="true" /> {message || 'Share'}
    </button>
  );
}
