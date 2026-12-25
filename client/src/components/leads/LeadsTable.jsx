import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bookmark,
  ExternalLink,
  Eye,
  RefreshCw,
  Trash2
} from 'lucide-react';
import Badge from '../common/Badge';
import {
  formatShortDate,
  formatSourceLabel,
  getCompletenessTone
} from '../../utils/formatters';

function SortHeader({ label, field, sortBy, sortOrder, onSort }) {
  const active = sortBy === field;
  return (
    <button
      type="button"
      onClick={() => onSort(field)}
      className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
    >
      <span>{label}</span>
      {!active ? (
        <ArrowUpDown className="h-3 w-3 text-slate-400" />
      ) : sortOrder === 'asc' ? (
        <ArrowUp className="h-3 w-3 text-blue-600" />
      ) : (
        <ArrowDown className="h-3 w-3 text-blue-600" />
      )}
    </button>
  );
}

export default function LeadsTable({
  leads = [],
  selectedIds = [],
  sortBy,
  sortOrder,
  enrichingId,
  onSort,
  onToggleSelect,
  onToggleSelectAll,
  onSelectLead,
  onToggleSave,
  onEnrich,
  onDelete
}) {
  const allSelected =
    leads.length > 0 && leads.every((lead) => selectedIds.includes(lead._id));

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
            <th className="py-2.5 pl-4 pr-2 w-10">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={onToggleSelectAll}
                aria-label="Select all visible leads"
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
            </th>
            <th className="py-2.5 px-3">
              <SortHeader
                label="Business Name"
                field="businessName"
                sortBy={sortBy}
                sortOrder={sortOrder}
                onSort={onSort}
              />
            </th>
            <th className="py-2.5 px-3">
              <SortHeader
                label="Industry"
                field="category"
                sortBy={sortBy}
                sortOrder={sortOrder}
                onSort={onSort}
              />
            </th>
            <th className="py-2.5 px-3">
              <SortHeader
                label="City"
                field="city"
                sortBy={sortBy}
                sortOrder={sortOrder}
                onSort={onSort}
              />
            </th>
            <th className="py-2.5 px-3 font-medium">Phone</th>
            <th className="py-2.5 px-3 font-medium">Email</th>
            <th className="py-2.5 px-3 font-medium">Website</th>
            <th className="py-2.5 px-3">
              <SortHeader
                label="Completeness"
                field="completenessScore"
                sortBy={sortBy}
                sortOrder={sortOrder}
                onSort={onSort}
              />
            </th>
            <th className="py-2.5 px-3 font-medium">Source</th>
            <th className="py-2.5 px-3">
              <SortHeader
                label="Last Updated"
                field="updatedAt"
                sortBy={sortBy}
                sortOrder={sortOrder}
                onSort={onSort}
              />
            </th>
            <th className="py-2.5 pl-3 pr-4 text-right font-medium">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 bg-white">
          {leads.map((lead) => {
            const isSelected = selectedIds.includes(lead._id);
            const isEnriching = enrichingId === lead._id;

            return (
              <tr
                key={lead._id}
                className={`hover:bg-slate-50 transition-colors ${
                  isSelected ? 'bg-blue-50/40' : ''
                }`}
              >
                <td className="py-2.5 pl-4 pr-2">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleSelect(lead._id)}
                    aria-label={`Select ${lead.businessName}`}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                </td>
                <td className="py-2.5 px-3">
                  <button
                    type="button"
                    onClick={() => onSelectLead(lead)}
                    className="text-left font-medium text-slate-900 hover:text-blue-600 truncate max-w-[210px] block cursor-pointer"
                  >
                    {lead.businessName}
                  </button>
                </td>
                <td className="py-2.5 px-3 text-xs text-slate-600 max-w-[140px] truncate">
                  {lead.category}
                </td>
                <td className="py-2.5 px-3 text-xs text-slate-600">
                  {lead.city || 'Not Available'}
                </td>
                <td className="py-2.5 px-3 text-xs text-slate-700 tabular-nums whitespace-nowrap">
                  {lead.phone || (
                    <span className="text-slate-400">Not Available</span>
                  )}
                </td>
                <td className="py-2.5 px-3 text-xs text-slate-700 max-w-[180px] truncate">
                  {lead.primaryEmail || (
                    <span className="text-slate-400">Not Available</span>
                  )}
                </td>
                <td className="py-2.5 px-3 text-xs">
                  {lead.website ? (
                    <a
                      href={lead.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-700 max-w-[140px] truncate"
                    >
                      <span className="truncate">{lead.websiteDomain || lead.website}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  ) : (
                    <span className="text-slate-400">Not Available</span>
                  )}
                </td>
                <td className="py-2.5 px-3">
                  <Badge tone={getCompletenessTone(lead.completenessScore)}>
                    {lead.completenessScore}%
                  </Badge>
                </td>
                <td className="py-2.5 px-3">
                  <Badge tone="info">{formatSourceLabel(lead.dataSource)}</Badge>
                </td>
                <td className="py-2.5 px-3 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                  {formatShortDate(lead.updatedAt)}
                </td>
                <td className="py-2.5 pl-3 pr-4">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => onSelectLead(lead)}
                      title="View lead details"
                      className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSave(lead)}
                      title={lead.isSaved ? 'Remove bookmark' : 'Save lead'}
                      className={`p-1.5 rounded hover:bg-slate-100 cursor-pointer ${
                        lead.isSaved ? 'text-blue-600' : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      <Bookmark
                        className="h-3.5 w-3.5"
                        fill={lead.isSaved ? 'currentColor' : 'none'}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEnrich(lead)}
                      disabled={!lead.website || isEnriching}
                      title={
                        lead.website
                          ? 'Refresh website enrichment'
                          : 'No website available to refresh'
                      }
                      className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${isEnriching ? 'animate-spin text-blue-600' : ''}`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(lead)}
                      title="Delete lead"
                      className="p-1.5 rounded text-slate-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

