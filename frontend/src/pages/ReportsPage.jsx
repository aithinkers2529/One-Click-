import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Download, ArrowUpRight } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { scansAPI } from '../services/api';
import { formatDate, getScoreColor, extractErrorMessage, triggerPdfDownload } from '../utils/formatters';

export default function ReportsPage() {
  const [scans, setScans] = useState([]);
  const [downloadingId, setDownloadingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await scansAPI.list();
        if (active) {
          setScans(
            (res.data.data || []).filter((s) =>
              ['COMPLETED', 'COMPLETED_WITH_WARNINGS'].includes(s.status)
            )
          );
        }
      } catch (err) {
        if (active) setError(extractErrorMessage(err, 'Failed to load reports.'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleDownload = async (scanId) => {
    setDownloadingId(scanId);
    try {
      await triggerPdfDownload(scansAPI, scanId);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to generate PDF report.'));
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <DashboardLayout
      title="Security Assessment Reports"
      subtitle="Downloadable PDF reports for completed pre-deployment scans"
    >
      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-40 rounded-xl bg-white border border-slate-200 animate-pulse" />
      ) : scans.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
          <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <div className="text-sm font-medium text-slate-900">No completed reports available</div>
          <p className="text-xs text-slate-500 mt-1">
            Complete a URL or ZIP scan to generate a downloadable PDF security assessment.
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {scans.map((scan) => (
            <div key={scan.id} className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-slate-900 truncate">{scan.project?.projectName}</div>
                  <StatusBadge status={scan.status} />
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {scan.scanType} Scan · {formatDate(scan.completedAt || scan.startedAt)}
                </div>
                <div className="mt-4 flex items-baseline justify-between border-t border-slate-100 pt-3">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">Score</div>
                    <div className={`text-xl font-bold ${getScoreColor(scan.securityScore)}`}>
                      {scan.securityScore}/100
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">Findings</div>
                    <div className="text-xl font-bold text-slate-800">
                      {scan._count?.vulnerabilities ?? 0}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2">
                <button
                  onClick={() => handleDownload(scan.id)}
                  disabled={downloadingId === scan.id}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{downloadingId === scan.id ? 'Generating...' : 'Download PDF'}</span>
                </button>
                <Link
                  to={`/scans/${scan.id}/results`}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <span>View</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
