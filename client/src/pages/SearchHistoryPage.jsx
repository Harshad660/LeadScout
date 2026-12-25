import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, History, RotateCw } from 'lucide-react';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import Badge from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import Pagination from '../components/common/Pagination';
import { TableSkeleton } from '../components/common/Skeleton';
import { searchService } from '../services/searchService';
import { extractErrorMessage } from '../services/api';
import { formatDateTime, formatDuration, formatSourceLabel } from '../utils/formatters';

const STATUS_TONE = {
  completed: 'success',
  partial: 'warning',
  failed: 'danger',
  cancelled: 'neutral'
};

export default function SearchHistoryPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await searchService.getHistory({ page, limit: 20 });
      setItems(data.items || []);
      setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load search history'));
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
          <h1 className="text-xl font-semibold text-slate-900">Search History</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Audit log of executed lead generation queries, deduplication counts, and run durations.
          </p>
        </div>
        <Link
          to="/generate"
          className="inline-flex items-center justify-center h-9 px-3.5 text-sm font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700"
        >
          New Search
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
          <TableSkeleton rows={6} cols={6} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={History}
            title="No search history yet"
            description="Completed, partial, failed, and cancelled search jobs will be logged here."
            action={
              <Link
                to="/generate"
                className="inline-flex items-center h-9 px-3.5 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
              >
                Generate Leads
              </Link>
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                    <th className="py-2.5 px-4">Query</th>
                    <th className="py-2.5 px-3">Provider</th>
                    <th className="py-2.5 px-3">Results</th>
                    <th className="py-2.5 px-3">Enriched</th>
                    <th className="py-2.5 px-3">Duplicates Skipped</th>
                    <th className="py-2.5 px-3">Duration</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Executed</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {items.map((item) => (
                    <tr key={item._id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4">
                        <p className="font-medium text-slate-900">
                          {item.keyword} in {item.location}
                        </p>
                        {item.areaOrPincode && (
                          <p className="text-xs text-slate-500">
                            Area/Pincode: {item.areaOrPincode}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge tone="info">{formatSourceLabel(item.provider)}</Badge>
                      </td>
                      <td className="py-2.5 px-3 text-xs tabular-nums font-medium text-slate-900">
                        {item.resultsCount}
                      </td>
                      <td className="py-2.5 px-3 text-xs tabular-nums text-slate-600">
                        {item.enrichedCount}
                      </td>
                      <td className="py-2.5 px-3 text-xs tabular-nums text-slate-600">
                        {item.duplicatesSkipped}
                      </td>
                      <td className="py-2.5 px-3 text-xs tabular-nums text-slate-600">
                        {formatDuration(item.durationMs)}
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge tone={STATUS_TONE[item.status] || 'neutral'}>
                          {item.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {formatDateTime(item.createdAt)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/leads?searchJobId=${item.searchJobId}`}
                            className="text-xs font-medium text-blue-600 hover:text-blue-700"
                          >
                            View leads
                          </Link>
                          <button
                            type="button"
                            onClick={() =>
                              navigate('/generate', {
                                state: {
                                  keyword: item.keyword,
                                  location: item.location,
                                  areaOrPincode: item.areaOrPincode || ''
                                }
                              })
                            }
                            title="Re-run search"
                            className="p-1 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                          >
                            <RotateCw className="h-3.5 w-3.5" />
                          </button>
                        </div>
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

