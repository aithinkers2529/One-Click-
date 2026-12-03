import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { CheckCircle2, Loader2, XCircle, AlertTriangle, ArrowRight } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import StatusBadge from '../components/StatusBadge';
import { scansAPI } from '../services/api';
import { formatDate, extractErrorMessage } from '../utils/formatters';

export default function ScanProgressPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [scan, setScan] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let timer;

    async function poll() {
      try {
        const res = await scansAPI.status(id);
        if (!active) return;
        const data = res.data.data;
        setScan(data);

        if (['PENDING', 'RUNNING'].includes(data.status)) {
          timer = setTimeout(poll, 1500);
        }
      } catch (err) {
        if (active) setError(extractErrorMessage(err, 'Failed to fetch scan progress.'));
      }
    }

    poll();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [id]);

  const isTerminal = scan && !['PENDING', 'RUNNING'].includes(scan.status);

  return (
    <DashboardLayout
      title="Scan Progress"
      subtitle={scan ? `Project: ${scan.project?.projectName}` : 'Monitoring security analysis...'}
    >
      <div className="max-w-3xl mx-auto space-y-6">
        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        {scan && (
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div className="flex items-center gap-3">
                {scan.status === 'FAILED' ? (
                  <XCircle className="w-7 h-7 text-red-600" />
                ) : scan.status === 'COMPLETED_WITH_WARNINGS' ? (
                  <AlertTriangle className="w-7 h-7 text-amber-500" />
                ) : scan.status === 'COMPLETED' ? (
                  <CheckCircle2 className="w-7 h-7 text-emerald-600" />
                ) : (
                  <Loader2 className="w-7 h-7 text-blue-600 animate-spin" />
                )}
                <div>
                  <div className="font-semibold text-slate-900">
                    {scan.scanType === 'URL' ? 'Website URL Security Scan' : 'Source Code ZIP Scan'}
                  </div>
                  <div className="text-xs text-slate-500">Started {formatDate(scan.startedAt)}</div>
                </div>
              </div>
              <StatusBadge status={scan.status} />
            </div>

            <div className="mt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Execution Log
              </h3>
              <div className="bg-slate-900 rounded-lg p-4 text-xs font-mono text-slate-200 space-y-2 max-h-80 overflow-y-auto">
                {(scan.logs || []).length === 0 ? (
                  <div className="text-slate-400">Initializing scanner pipeline...</div>
                ) : (
                  scan.logs.map((log) => (
                    <div key={log.id} className="flex items-start gap-2.5">
                      <span className="text-slate-500 shrink-0">
                        {new Date(log.createdAt).toLocaleTimeString()}
                      </span>
                      <span
                        className={`shrink-0 font-semibold ${
                          log.status === 'FAILED'
                            ? 'text-red-400'
                            : log.status === 'WARNING' || log.status === 'COMPLETED_WITH_WARNINGS'
                            ? 'text-amber-400'
                            : log.status === 'COMPLETED'
                            ? 'text-emerald-400'
                            : 'text-blue-400'
                        }`}
                      >
                        [{log.status}]
                      </span>
                      <span className="text-slate-100">{log.message}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {isTerminal && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-slate-100">
                <div className="text-sm text-slate-600">
                  {scan.status === 'FAILED'
                    ? 'The scan could not be completed. Review the execution log above.'
                    : `Found ${scan._count?.vulnerabilities ?? 0} issue(s). Security Score: ${scan.securityScore ?? '—'}/100.`}
                </div>
                <div className="flex items-center gap-3">
                  <Link
                    to="/scans/new"
                    className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    New Scan
                  </Link>
                  <button
                    onClick={() => navigate(`/scans/${scan.id}/results`)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
                  >
                    <span>View Scan Results</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
