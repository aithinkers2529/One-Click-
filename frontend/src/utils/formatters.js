export function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getScoreColor(score) {
  if (score === null || score === undefined) return 'text-slate-500';
  if (score >= 80) return 'text-emerald-600';
  if (score >= 55) return 'text-amber-600';
  return 'text-red-600';
}

export function extractErrorMessage(err, fallback = 'An unexpected error occurred.') {
  if (err?.response?.status === 413) {
    return 'Cloud serverless proxy limits single HTTP uploads to 4.5 MB. Exclude node_modules/ & .git/ or use the local server for up to 100 MB ZIPs.';
  }
  return err?.response?.data?.error?.message || err?.message || fallback;
}

export async function triggerPdfDownload(scansAPI, scanId) {
  const response = await scansAPI.downloadReport(scanId);
  const blob = new Blob([response.data], { type: 'application/pdf' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `security-assessment-${scanId}.pdf`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
