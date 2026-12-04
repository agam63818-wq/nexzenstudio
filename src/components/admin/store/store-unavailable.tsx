export function StoreAdminUnavailable({ subject = 'Store data' }: { subject?: string }) {
  return <div role="status" className="mt-6 rounded-2xl border border-amber-400/20 bg-amber-400/5 p-6 text-sm leading-relaxed text-slate-400"><p className="font-semibold text-amber-200">{subject} is not available.</p><p className="mt-2">The Store schema or server connection could not be verified. No preview records are being shown and no Store mutation is available from this environment.</p></div>;
}
