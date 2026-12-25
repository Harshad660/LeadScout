import { RotateCcw, Search } from 'lucide-react';
import Button from '../common/Button';

export default function LeadFilters({
  filters,
  facets,
  onChange,
  onReset
}) {
  const handleField = (key, value) => {
    onChange({ ...filters, [key]: value });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-xs space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={filters.search || ''}
            onChange={(e) => handleField('search', e.target.value)}
            placeholder="Filter by name, address, email..."
            className="w-full h-9 pl-9 pr-3 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <select
          value={filters.category || ''}
          onChange={(e) => handleField('category', e.target.value)}
          aria-label="Filter by category"
          className="h-9 px-3 text-sm border border-slate-200 rounded-md bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Categories</option>
          {(facets?.categories || []).map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          value={filters.city || ''}
          onChange={(e) => handleField('city', e.target.value)}
          aria-label="Filter by city"
          className="h-9 px-3 text-sm border border-slate-200 rounded-md bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Cities</option>
          {(facets?.cities || []).map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>

        <select
          value={filters.minRating || ''}
          onChange={(e) => handleField('minRating', e.target.value)}
          aria-label="Filter by minimum rating"
          className="h-9 px-3 text-sm border border-slate-200 rounded-md bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Any Rating (when available)</option>
          <option value="3">3.0+ Stars</option>
          <option value="4">4.0+ Stars</option>
          <option value="4.5">4.5+ Stars</option>
        </select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filters.hasEmail || ''}
            onChange={(e) => handleField('hasEmail', e.target.value)}
            aria-label="Email availability filter"
            className="h-8 px-2.5 text-xs border border-slate-200 rounded-md bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Email: Any</option>
            <option value="true">Has Email</option>
            <option value="false">No Email</option>
          </select>

          <select
            value={filters.hasPhone || ''}
            onChange={(e) => handleField('hasPhone', e.target.value)}
            aria-label="Phone availability filter"
            className="h-8 px-2.5 text-xs border border-slate-200 rounded-md bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Phone: Any</option>
            <option value="true">Has Phone</option>
            <option value="false">No Phone</option>
          </select>

          <select
            value={filters.hasWebsite || ''}
            onChange={(e) => handleField('hasWebsite', e.target.value)}
            aria-label="Website availability filter"
            className="h-8 px-2.5 text-xs border border-slate-200 rounded-md bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Website: Any</option>
            <option value="true">Has Website</option>
            <option value="false">No Website</option>
          </select>
        </div>

        <Button variant="ghost" size="sm" onClick={onReset}>
          <RotateCcw className="h-3.5 w-3.5" />
          Reset filters
        </Button>
      </div>
    </div>
  );
}

