import { useState } from 'react';
import { Download, X } from 'lucide-react';
import Button from '../common/Button';
import { EXPORT_COLUMN_OPTIONS } from '../../utils/formatters';

export default function ExportModal({
  open,
  selectedCount = 0,
  totalCount = 0,
  hasActiveFilters = false,
  onClose,
  onExport
}) {
  const [format, setFormat] = useState('csv');
  const [scope, setScope] = useState(selectedCount > 0 ? 'selected' : hasActiveFilters ? 'filtered' : 'all');
  const [columns, setColumns] = useState(() =>
    EXPORT_COLUMN_OPTIONS.filter((c) => c.defaultSelected).map((c) => c.key)
  );
  const [exporting, setExporting] = useState(false);

  if (!open) return null;

  const toggleColumn = (key) => {
    setColumns((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (columns.length === 0) return;
    setExporting(true);
    try {
      await onExport({ format, scope, columns });
      onClose();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-2xl bg-white rounded-lg border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Export Leads</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Choose export format, record scope, and CRM-ready columns.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                File Format
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'csv', label: 'CSV (.csv)' },
                  { id: 'xlsx', label: 'Excel (.xlsx)' }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFormat(opt.id)}
                    className={`h-9 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                      format === opt.id
                        ? 'bg-blue-50 border-blue-600 text-blue-700'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Export Scope
              </label>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {selectedCount > 0 && (
                  <option value="selected">Selected leads ({selectedCount})</option>
                )}
                {hasActiveFilters && (
                  <option value="filtered">Filtered leads ({totalCount})</option>
                )}
                <option value="all">All workspace leads</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-700">
                Columns ({columns.length} selected)
              </label>
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => setColumns(EXPORT_COLUMN_OPTIONS.map((c) => c.key))}
                  className="text-blue-600 hover:text-blue-700 cursor-pointer"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setColumns(
                      EXPORT_COLUMN_OPTIONS.filter((c) => c.defaultSelected).map((c) => c.key)
                    )
                  }
                  className="text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Defaults
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 border border-slate-200 rounded-md p-3 max-h-60 overflow-y-auto bg-slate-50">
              {EXPORT_COLUMN_OPTIONS.map((col) => (
                <label
                  key={col.key}
                  className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    checked={columns.includes(col.key)}
                    onChange={() => toggleColumn(col.key)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="truncate">{col.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={columns.length === 0}
              loading={exporting}
            >
              <Download className="h-4 w-4" />
              Download {format.toUpperCase()}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

