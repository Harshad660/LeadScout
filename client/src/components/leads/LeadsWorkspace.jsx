import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, Bookmark, Database, Download, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../common/Button';
import Card from '../common/Card';
import ConfirmDialog from '../common/ConfirmDialog';
import EmptyState from '../common/EmptyState';
import Pagination from '../common/Pagination';
import { TableSkeleton } from '../common/Skeleton';
import LeadFilters from './LeadFilters';
import LeadsTable from './LeadsTable';
import LeadDetailDrawer from './LeadDetailDrawer';
import ExportModal from './ExportModal';
import { useDebounce } from '../../hooks/useDebounce';
import { useNotifications } from '../../context/NotificationContext';
import { leadService } from '../../services/leadService';
import { exportService } from '../../services/exportService';
import { extractErrorMessage } from '../../services/api';

const INITIAL_FILTERS = {
  search: '',
  category: '',
  city: '',
  minRating: '',
  hasEmail: '',
  hasPhone: '',
  hasWebsite: ''
};

export default function LeadsWorkspace({ savedOnly = false, title, subtitle }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { addNotification } = useNotifications();

  const urlSearch = searchParams.get('search') || '';
  const urlJobId = searchParams.get('searchJobId') || '';

  const [filters, setFilters] = useState({
    ...INITIAL_FILTERS,
    search: urlSearch
  });
  const debouncedSearch = useDebounce(filters.search, 300);

  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');

  const [leads, setLeads] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [facets, setFacets] = useState({ categories: [], cities: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedIds, setSelectedIds] = useState([]);
  const [activeLead, setActiveLead] = useState(null);
  const [enrichingId, setEnrichingId] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null); // single lead or 'bulk'
  const [deleting, setDeleting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  // Sync URL global search param into local filter when changed from Topbar
  useEffect(() => {
    setFilters((prev) =>
      prev.search === urlSearch ? prev : { ...prev, search: urlSearch }
    );
    setPage(1);
  }, [urlSearch]);

  const buildQueryParams = useCallback(() => {
    const params = {
      page,
      limit: 20,
      sortBy,
      sortOrder
    };
    if (savedOnly) params.savedOnly = 'true';
    if (urlJobId) params.searchJobId = urlJobId;
    if (debouncedSearch) params.search = debouncedSearch;
    if (filters.category) params.category = filters.category;
    if (filters.city) params.city = filters.city;
    if (filters.minRating) params.minRating = filters.minRating;
    if (filters.hasEmail) params.hasEmail = filters.hasEmail;
    if (filters.hasPhone) params.hasPhone = filters.hasPhone;
    if (filters.hasWebsite) params.hasWebsite = filters.hasWebsite;
    return params;
  }, [page, sortBy, sortOrder, savedOnly, urlJobId, debouncedSearch, filters]);

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await leadService.listLeads(buildQueryParams());
      setLeads(data.leads || []);
      setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 });
      setFacets(data.facets || { categories: [], cities: [] });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load leads'));
    } finally {
      setLoading(false);
    }
  }, [buildQueryParams]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const hasActiveFilters = Boolean(
    debouncedSearch ||
      urlJobId ||
      savedOnly ||
      filters.category ||
      filters.city ||
      filters.minRating ||
      filters.hasEmail ||
      filters.hasPhone ||
      filters.hasWebsite
  );

  const handleFilterChange = (nextFilters) => {
    setFilters(nextFilters);
    setPage(1);
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
    if (urlSearch || urlJobId) {
      setSearchParams({});
    }
    setPage(1);
  };

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
    setPage(1);
  };

  const handleToggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    const visibleIds = leads.map((l) => l._id);
    const allSelected = visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleToggleSave = async (lead, notes) => {
    try {
      const res = await leadService.toggleSave(lead._id, notes);
      setLeads((prev) =>
        prev
          .map((item) =>
            item._id === lead._id
              ? { ...item, isSaved: res.isSaved, savedNotes: res.notes }
              : item
          )
          .filter((item) => (!savedOnly ? true : item.isSaved))
      );
      if (activeLead?._id === lead._id) {
        setActiveLead((prev) =>
          prev ? { ...prev, isSaved: res.isSaved, savedNotes: res.notes } : null
        );
      }
      toast.success(
        notes !== undefined
          ? 'Lead notes saved'
          : res.isSaved
            ? 'Lead bookmarked'
            : 'Removed from saved leads'
      );
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update bookmark'));
    }
  };

  const handleEnrich = async (lead) => {
    setEnrichingId(lead._id);
    try {
      const { lead: updatedLead, enrichmentSummary } = await leadService.enrichLead(
        lead._id
      );
      setLeads((prev) =>
        prev.map((item) => (item._id === updatedLead._id ? updatedLead : item))
      );
      if (activeLead?._id === updatedLead._id) {
        setActiveLead(updatedLead);
      }
      toast.success(
        enrichmentSummary?.pagesVisited?.length
          ? `Refreshed from ${enrichmentSummary.pagesVisited.length} public page(s)`
          : 'Website refresh completed'
      );
      addNotification({
        title: `Lead refreshed: ${updatedLead.businessName}`,
        message: updatedLead.enrichmentNotes || 'Website contact scan finished.',
        type: 'info'
      });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Website enrichment failed'));
    } finally {
      setEnrichingId(null);
    }
  };

  const handleUpdateLead = async (id, payload) => {
    try {
      const updated = await leadService.updateLead(id, payload);
      setLeads((prev) =>
        prev.map((item) => (item._id === id ? { ...item, ...updated } : item))
      );
      setActiveLead((prev) => (prev && prev._id === id ? { ...prev, ...updated } : prev));
      toast.success('Lead updated');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update lead'));
      throw err;
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget === 'bulk') {
        const res = await leadService.bulkDelete(selectedIds);
        toast.success(`Deleted ${res.deletedCount} lead(s)`);
        setSelectedIds([]);
        if (activeLead && selectedIds.includes(activeLead._id)) {
          setActiveLead(null);
        }
      } else {
        await leadService.deleteLead(deleteTarget._id);
        toast.success(`Deleted ${deleteTarget.businessName}`);
        setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget._id));
        if (activeLead?._id === deleteTarget._id) {
          setActiveLead(null);
        }
      }
      setDeleteTarget(null);
      fetchLeads();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete lead(s)'));
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async ({ format, scope, columns }) => {
    const payload = {
      scope,
      columns,
      ...(scope === 'selected' ? { selectedIds } : {}),
      ...(scope === 'filtered'
        ? {
            filters: {
              ...(savedOnly ? { savedOnly: 'true' } : {}),
              ...(debouncedSearch ? { search: debouncedSearch } : {}),
              ...(filters.category ? { category: filters.category } : {}),
              ...(filters.city ? { city: filters.city } : {}),
              ...(filters.minRating ? { minRating: Number(filters.minRating) } : {}),
              ...(filters.hasEmail ? { hasEmail: filters.hasEmail } : {}),
              ...(filters.hasPhone ? { hasPhone: filters.hasPhone } : {}),
              ...(filters.hasWebsite ? { hasWebsite: filters.hasWebsite } : {})
            }
          }
        : {})
    };

    try {
      const fileName =
        format === 'xlsx'
          ? await exportService.exportExcel(payload)
          : await exportService.exportCsv(payload);
      toast.success(`Downloaded ${fileName}`);
      addNotification({
        title: `Export ready (${format.toUpperCase()})`,
        message: `Generated ${fileName}`,
        type: 'success'
      });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to export leads'));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
          <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => setExportOpen(true)}
            disabled={pagination.total === 0}
          >
            <Download className="h-4 w-4" />
            Export
          </Button>
          <Link
            to="/generate"
            className="inline-flex items-center justify-center h-9 px-3.5 text-sm font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700"
          >
            Generate Leads
          </Link>
        </div>
      </div>

      {urlJobId && (
        <div className="px-4 py-2.5 bg-blue-50 border border-blue-200 rounded-md flex items-center justify-between text-xs text-blue-800">
          <span>Showing leads collected from search job #{urlJobId.slice(-6)}</span>
          <button
            type="button"
            onClick={() => setSearchParams({})}
            className="font-medium underline cursor-pointer"
          >
            Clear job filter
          </button>
        </div>
      )}

      <LeadFilters
        filters={filters}
        facets={facets}
        onChange={handleFilterChange}
        onReset={handleResetFilters}
      />

      {selectedIds.length > 0 && (
        <div className="px-4 py-2.5 bg-slate-900 text-white rounded-md flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="font-medium tabular-nums">
            {selectedIds.length} lead(s) selected
          </span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => setExportOpen(true)}>
              <Download className="h-3.5 w-3.5" />
              Export Selected
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => setDeleteTarget('bulk')}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Selected
            </Button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-2 py-1 text-slate-300 hover:text-white cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={fetchLeads}>
            Retry
          </Button>
        </div>
      )}

      <Card>
        {loading ? (
          <TableSkeleton rows={8} cols={7} />
        ) : leads.length === 0 ? (
          <EmptyState
            icon={savedOnly ? Bookmark : Database}
            title={
              hasActiveFilters
                ? 'No matching leads found'
                : savedOnly
                  ? 'No saved leads yet'
                  : 'No leads collected yet'
            }
            description={
              hasActiveFilters
                ? 'Try adjusting or resetting your search filters.'
                : savedOnly
                  ? 'Bookmark important leads from the All Leads table to track them here.'
                  : 'Start your first search on Generate Leads to collect business records.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="secondary" onClick={handleResetFilters}>
                  Reset filters
                </Button>
              ) : (
                <Link
                  to="/generate"
                  className="inline-flex items-center h-9 px-3.5 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
                >
                  Generate Leads
                </Link>
              )
            }
          />
        ) : (
          <>
            <LeadsTable
              leads={leads}
              selectedIds={selectedIds}
              sortBy={sortBy}
              sortOrder={sortOrder}
              enrichingId={enrichingId}
              onSort={handleSort}
              onToggleSelect={handleToggleSelect}
              onToggleSelectAll={handleToggleSelectAll}
              onSelectLead={setActiveLead}
              onToggleSave={handleToggleSave}
              onEnrich={handleEnrich}
              onDelete={setDeleteTarget}
            />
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

      <LeadDetailDrawer
        lead={activeLead}
        enriching={Boolean(activeLead && enrichingId === activeLead._id)}
        onClose={() => setActiveLead(null)}
        onUpdate={handleUpdateLead}
        onEnrich={handleEnrich}
        onToggleSave={handleToggleSave}
        onDelete={setDeleteTarget}
      />

      <ExportModal
        open={exportOpen}
        selectedCount={selectedIds.length}
        totalCount={pagination.total}
        hasActiveFilters={hasActiveFilters}
        onClose={() => setExportOpen(false)}
        onExport={handleExport}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={
          deleteTarget === 'bulk'
            ? `Delete ${selectedIds.length} selected lead(s)?`
            : `Delete "${deleteTarget?.businessName}"?`
        }
        message="This permanently removes the selected business record(s) from your workspace database. This action cannot be undone."
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

