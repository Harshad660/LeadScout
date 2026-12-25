import { Building2, Database, Globe, Mail, Phone } from 'lucide-react';

export default function KpiGrid({ kpis }) {
  const items = [
    {
      label: 'Total Leads Collected',
      value: kpis?.totalLeads ?? 0,
      sub: `Avg completeness: ${kpis?.avgCompleteness ?? 0}%`,
      icon: Database
    },
    {
      label: 'Unique Businesses',
      value: kpis?.uniqueBusinesses ?? 0,
      sub: `${kpis?.savedLeadsCount ?? 0} bookmarked`,
      icon: Building2
    },
    {
      label: 'Leads with Emails',
      value: kpis?.leadsWithEmail ?? 0,
      sub: kpis?.totalLeads
        ? `${Math.round((kpis.leadsWithEmail / kpis.totalLeads) * 100)}% coverage`
        : '0% coverage',
      icon: Mail
    },
    {
      label: 'Leads with Phone',
      value: kpis?.leadsWithPhone ?? 0,
      sub: kpis?.totalLeads
        ? `${Math.round((kpis.leadsWithPhone / kpis.totalLeads) * 100)}% coverage`
        : '0% coverage',
      icon: Phone
    },
    {
      label: 'Leads with Website',
      value: kpis?.leadsWithWebsite ?? 0,
      sub: kpis?.totalLeads
        ? `${Math.round((kpis.leadsWithWebsite / kpis.totalLeads) * 100)}% coverage`
        : '0% coverage',
      icon: Globe
    }
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <div
            key={item.label}
            className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                {item.label}
              </span>
              <Icon className="h-4 w-4 text-slate-400" />
            </div>
            <div className="mt-2 text-2xl font-semibold text-slate-900 tabular-nums">
              {item.value.toLocaleString()}
            </div>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">{item.sub}</p>
          </div>
        );
      })}
    </div>
  );
}

