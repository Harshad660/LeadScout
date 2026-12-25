import { Link } from 'react-router-dom';
import { Clock, Database, Search } from 'lucide-react';
import Card from '../common/Card';
import Badge from '../common/Badge';
import EmptyState from '../common/EmptyState';
import {
  formatDuration,
  formatShortDate,
  formatSourceLabel,
  getCompletenessTone
} from '../../utils/formatters';

const STATUS_TONE = {
  completed: 'success',
  partial: 'warning',
  failed: 'danger',
  cancelled: 'neutral'
};

export default function RecentActivity({ recentSearches = [], recentLeads = [] }) {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <Card
        title="Recent Search Activity"
        subtitle="Latest automated collection runs"
        action={
          <Link to="/history" className="text-xs font-medium text-blue-600 hover:text-blue-700">
            View all
          </Link>
        }
        className="xl:col-span-5"
      >
        {recentSearches.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No searches executed yet"
            description="Start a lead search to track collection runs here."
            action={
              <Link
                to="/generate"
                className="inline-flex items-center h-8 px-3 rounded-md bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
              >
                Generate Leads
              </Link>
            }
          />
        ) : (
          <div className="divide-y divide-slate-200">
            {recentSearches.map((item) => (
              <div key={item._id} className="px-5 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {item.keyword} in {item.location}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 tabular-nums">
                    <span>{item.resultsCount} leads</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDuration(item.durationMs)}
                    </span>
                    <span>•</span>
                    <span>{formatShortDate(item.createdAt)}</span>
                  </div>
                </div>
                <Badge tone={STATUS_TONE[item.status] || 'neutral'}>
                  {item.status}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card
        title="Recent Leads"
        subtitle="Most recently collected business records"
        action={
          <Link to="/leads" className="text-xs font-medium text-blue-600 hover:text-blue-700">
            View all leads
          </Link>
        }
        className="xl:col-span-7"
      >
        {recentLeads.length === 0 ? (
          <EmptyState
            icon={Database}
            title="No leads stored yet"
            description="Collected business leads will appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Business</th>
                  <th className="py-2.5 px-3">City</th>
                  <th className="py-2.5 px-3">Phone</th>
                  <th className="py-2.5 px-3">Email</th>
                  <th className="py-2.5 px-3">Source</th>
                  <th className="py-2.5 px-4 text-right">Quality</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {recentLeads.map((lead) => (
                  <tr key={lead._id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4">
                      <p className="font-medium text-slate-900 truncate max-w-[180px]">
                        {lead.businessName}
                      </p>
                      <p className="text-xs text-slate-500 truncate max-w-[180px]">
                        {lead.category}
                      </p>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 text-xs">
                      {lead.city || 'Not Available'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 text-xs tabular-nums">
                      {lead.phone || 'Not Available'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 text-xs truncate max-w-[160px]">
                      {lead.primaryEmail || 'Not Available'}
                    </td>
                    <td className="py-2.5 px-3">
                      <Badge tone="info">{formatSourceLabel(lead.dataSource)}</Badge>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <Badge tone={getCompletenessTone(lead.completenessScore)}>
                        {lead.completenessScore}%
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

