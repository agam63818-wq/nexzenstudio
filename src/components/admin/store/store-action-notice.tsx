export function StoreActionNotice({ error, status }: { error?: string; status?: string }) {
  if (!error && !status) return null;
  const statusCopy: Record<string, string> = {
    published: 'Published successfully.',
    draft: 'Product returned to draft.',
    archived: 'Archived safely.',
    deleted: 'Deleted successfully.',
    saved: 'Saved successfully.',
  };
  const message = error || statusCopy[status ?? ''] || 'The store action completed.';
  const isError = Boolean(error);
  return <div role={isError ? 'alert' : 'status'} className={`mt-6 flex items-start gap-3 rounded-2xl border p-4 text-sm leading-relaxed ${isError ? 'border-red-400/20 bg-red-400/5 text-red-100' : 'border-emerald-400/20 bg-emerald-400/5 text-emerald-100'}`}><span className="font-semibold">{isError ? 'Action could not be completed:' : 'Store updated:'}</span><span>{message}</span></div>;
}
