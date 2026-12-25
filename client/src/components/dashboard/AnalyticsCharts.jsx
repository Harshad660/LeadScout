import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import Card from '../common/Card';
import EmptyState from '../common/EmptyState';

export default function AnalyticsCharts({
  leadsByCity = [],
  leadsByIndustry = [],
  completenessBreakdown = []
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <Card title="Leads by City" subtitle="Top locations in your workspace">
        <div className="p-4 h-64">
          {leadsByCity.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No city data yet"
              description="Run a lead search to view city distribution."
            />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={leadsByCity} margin={{ top: 8, right: 8, left: -18, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="city"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '6px',
                    border: '1px solid #e2e8f0'
                  }}
                />
                <Bar dataKey="count" name="Leads" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      <Card title="Leads by Industry" subtitle="Categorized from OSM & keywords">
        <div className="p-4 h-64">
          {leadsByIndustry.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No industry data yet"
              description="Collected leads will be grouped by category."
            />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={leadsByIndustry}
                layout="vertical"
                margin={{ top: 4, right: 12, left: 16, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  dataKey="industry"
                  type="category"
                  width={110}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '6px',
                    border: '1px solid #e2e8f0'
                  }}
                />
                <Bar dataKey="count" name="Leads" fill="#0f172a" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      <Card
        title="Contact Data Completeness"
        subtitle="Percentage of stored leads with each attribute"
      >
        <div className="p-4 h-64 flex flex-col justify-center">
          {completenessBreakdown.every((item) => item.count === 0) ? (
            <EmptyState
              icon={BarChart3}
              title="No completeness metrics"
              description="Metrics populate automatically from database leads."
            />
          ) : (
            <div className="space-y-3">
              {completenessBreakdown.map((item) => (
                <div key={item.metric}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700">{item.metric}</span>
                    <span className="text-slate-500 tabular-nums">
                      {item.count} ({item.percentage}%)
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full transition-all"
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

