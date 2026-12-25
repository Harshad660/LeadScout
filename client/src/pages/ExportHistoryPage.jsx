import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, FileDown } from 'lucide-react';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import Badge from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import Pagination from '../components/common/Pagination';
import { TableSkeleton } from '../components/common/Skeleton';
import { exportService } from '../services/exportService';
import { extractErrorMessage } from '../services/api';
import { formatDateTime } from '../utils/formatters';

export default function ExportHistoryPage() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await exportService.getHistory({ page, limit: 20 });
      setItems(data.items || []);
      setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load export history'));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Export History</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Record of all CSV and Excel XLSX exports generated from your workspace.
          </p>
        </div>
        <Link
          to="/leads"
          className="inline-flex items-center justify-center h-9 px-3.5 text-sm font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700"
        >
          Export from All Leads
        </Link>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={loadHistory}>
            Retry
          </Button>
        </div>
      )}

      <Card>
        {loading ? (
          <TableSkeleton rows={6} cols={5} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={FileDown}
            title="No exports generated yet"
            description="Export leads as CSV or Excel XLSX from the All Leads or Saved Leads pages."
            action={
              <Link
                to="/leads"
                className="inline-flex items-center h-9 px-3.5 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
              >
                Go to All Leads
              </Link>
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                    <th className="py-2.5 px-4">File Name</th>
                    <th className="py-2.5 px-3">Format</th>
                    <th className="py-2.5 px-3">Scope</th>
                    <th className="py-2.5 px-3">Records</th>
                    <th className="py-2.5 px-3">Columns</th>
                    <th className="py-2.5 px-4">Export Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {items.map((item) => (
                    <tr key={item._id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-medium text-slate-900">
                        {item.fileName}
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge tone={item.format === 'xlsx' ? 'info' : 'neutral'}>
                          {item.format.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600 capitalize">
                        {item.scope.replace('_', ' ')}
                      </td>
                      <td className="py-2.5 px-3 text-xs font-medium text-slate-900 tabular-nums">
                        {item.recordCount}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-500 max-w-[280px] truncate">
                        {item.columns?.join(', ') || 'Default'}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {formatDateTime(item.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              limit={pagination.limit}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>
    </div>
  );
}

