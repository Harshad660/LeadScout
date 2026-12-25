import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Plus, RefreshCw } from 'lucide-react';
import Button from '../components/common/Button';
import { Skeleton } from '../components/common/Skeleton';
import KpiGrid from '../components/dashboard/KpiGrid';
import AnalyticsCharts from '../components/dashboard/AnalyticsCharts';
import RecentActivity from '../components/dashboard/RecentActivity';
import { dashboardService } from '../services/dashboardService';
import { extractErrorMessage } from '../services/api';

export default function OverviewPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await dashboardService.getStats();
      setStats(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load dashboard statistics'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Workspace Overview</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Live database metrics across collected businesses, contact enrichment, and search runs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={loadStats} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Link
            to="/generate"
            className="inline-flex items-center justify-center gap-2 h-9 px-3.5 text-sm font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Generate Leads
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-sm text-red-700">
            <AlertCircle className="h-4.5 w-4.5 shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={loadStats}>
            Retry
          </Button>
        </div>
      )}

      {loading && !stats ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-lg p-4 space-y-3"
              >
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-7 w-16" />
                <Skeleton className="h-3 w-28" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-lg p-5 h-72 space-y-4"
              >
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-52 w-full" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          <KpiGrid kpis={stats?.kpis} />
          <AnalyticsCharts
            leadsByCity={stats?.leadsByCity}
            leadsByIndustry={stats?.leadsByIndustry}
            completenessBreakdown={stats?.completenessBreakdown}
          />
          <RecentActivity
            recentSearches={stats?.recentSearches}
            recentLeads={stats?.recentLeads}
          />
        </>
      )}
    </div>
  );
}

