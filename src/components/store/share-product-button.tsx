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
      } else {
        await navigator.clipboard.writeText(url);
        setMessage('Link copied');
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
      className="tap-target inline-flex items-center gap-2 rounded-full border border-white/10 px-3 text-xs font-medium text-slate-400 transition hover:bg-white/10 hover:text-white"
    >
      <Share2 size={13} /> {message || 'Share product'}
    </button>
  );
}
