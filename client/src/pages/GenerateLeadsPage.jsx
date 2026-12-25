import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Search,
  Square,
  XCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import Badge from '../components/common/Badge';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { useSearchJobStream } from '../hooks/useSearchJobStream';
import { searchService } from '../services/searchService';
import { leadService } from '../services/leadService';
import { extractErrorMessage } from '../services/api';
import { formatDuration } from '../utils/formatters';

const PIPELINE_STEPS = [
  { step: 1, label: 'Searching businesses' },
  { step: 2, label: 'Collecting available records' },
  { step: 3, label: 'Extracting website contacts' },
  { step: 4, label: 'Cleaning data' },
  { step: 5, label: 'Removing duplicates' },
  { step: 6, label: 'Saving results' },
  { step: 7, label: 'Search completed' }
];

const EXAMPLE_SEARCHES = [
  { keyword: 'Dentists', location: 'Pune' },
  { keyword: 'Chartered Accountants', location: 'Mumbai' },
  { keyword: 'Software Companies', location: 'Bengaluru' },
  { keyword: 'Manufacturers', location: 'Solapur' },
  { keyword: 'Real Estate Agents', location: 'Hyderabad' }
];

const TERMINAL_STATUSES = new Set(['completed', 'partial', 'failed', 'cancelled']);

export default function GenerateLeadsPage() {
  const { user } = useAuth();
  const { addNotification } = useNotifications();
  const routeLocation = useLocation();

  const [keyword, setKeyword] = useState('');
  const [location, setLocation] = useState('');
  const [areaOrPincode, setAreaOrPincode] = useState('');
  const [maxLeads, setMaxLeads] = useState(user?.preferences?.defaultMaxLeads || 25);
  const [enableEnrichment, setEnableEnrichment] = useState(
    user?.preferences?.defaultEnableEnrichment ?? true
  );

  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [formError, setFormError] = useState('');
  const [activeJobId, setActiveJobId] = useState(null);
  const [initialJob, setInitialJob] = useState(null);
  const [collectedPreview, setCollectedPreview] = useState([]);
  const [liveElapsedMs, setLiveElapsedMs] = useState(0);

  const { job, error: streamError } = useSearchJobStream(activeJobId, initialJob);

  useEffect(() => {
    if (routeLocation.state?.keyword) {
      setKeyword(routeLocation.state.keyword);
      setLocation(routeLocation.state.location || '');
      setAreaOrPincode(routeLocation.state.areaOrPincode || '');
    }
  }, [routeLocation.state]);

  const isRunning = Boolean(job && !TERMINAL_STATUSES.has(job.status));

  // Track live elapsed time while job is running
  useEffect(() => {
    if (!job || TERMINAL_STATUSES.has(job.status)) {
      if (job?.metrics?.elapsedMs != null) {
        setLiveElapsedMs(job.metrics.elapsedMs);
      }
      return undefined;
    }

    const startMs = new Date(job.startedAt || Date.now()).getTime();
    const timer = setInterval(() => {
      setLiveElapsedMs(Date.now() - startMs);
    }, 500);

    return () => clearInterval(timer);
  }, [job]);

  // Fetch collected leads preview and push system notification on terminal state
  useEffect(() => {
    if (!job || !TERMINAL_STATUSES.has(job.status)) return;

    if (job.status === 'completed' || job.status === 'partial') {
      leadService
        .listLeads({ searchJobId: job._id, limit: 10 })
        .then((res) => setCollectedPreview(res.leads || []))
        .catch(() => {});

      addNotification({
        title: `Search ${job.status}: ${job.keyword} in ${job.location}`,
        message: `Saved ${job.progress?.saved || 0} new and updated ${
          job.progress?.updated || 0
        } existing leads.`,
        type: 'success'
      });
    } else if (job.status === 'failed') {
      addNotification({
        title: `Search failed: ${job.keyword} in ${job.location}`,
        message: job.errorMessage || 'External provider unavailable.',
        type: 'error'
      });
    }
  }, [job?.status, job?._id]);

  const handleStartSearch = async (e) => {
    e.preventDefault();
    setFormError('');

    if (keyword.trim().length < 2) {
      setFormError('Please enter a business keyword (at least 2 characters).');
      return;
    }
    if (location.trim().length < 2) {
      setFormError('Please enter a city or location (at least 2 characters).');
      return;
    }

    setSubmitting(true);
    setCollectedPreview([]);
    try {
      const created = await searchService.startSearch({
        keyword: keyword.trim(),
        location: location.trim(),
        areaOrPincode: areaOrPincode.trim() || null,
        maxLeads: Number(maxLeads),
        enableEnrichment,
        provider: 'openstreetmap'
      });
      setInitialJob(created);
      setActiveJobId(created._id);
      toast.success('Lead generation job started');
    } catch (err) {
      const msg = extractErrorMessage(err, 'Unable to start lead search');
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    if (!job?._id) return;
    setCancelling(true);
    try {
      await searchService.cancelSearch(job._id);
      toast('Cancellation requested');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to cancel search'));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Generate Leads</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Search public OpenStreetMap business records by industry and location, then enrich contacts from public company websites.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card
          title="Search Parameters"
          subtitle="Powered by OpenStreetMap (Nominatim & Overpass API)"
          className="lg:col-span-5"
        >
          <form onSubmit={handleStartSearch} className="p-5 space-y-4">
            {formError && (
              <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="search-keyword"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Business Keyword *
              </label>
              <input
                id="search-keyword"
                type="text"
                required
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="e.g., Dentists, Chartered Accountants, Software Companies"
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="search-location"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  City or Location *
                </label>
                <input
                  id="search-location"
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Pune, Mumbai, Bengaluru"
                  className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="search-area"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Area or Pincode (optional)
                </label>
                <input
                  id="search-area"
                  type="text"
                  value={areaOrPincode}
                  onChange={(e) => setAreaOrPincode(e.target.value)}
                  placeholder="e.g., Baner or 411045"
                  className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="search-max-leads"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Maximum Leads (5 – 200)
              </label>
              <input
                id="search-max-leads"
                type="number"
                min={5}
                max={200}
                value={maxLeads}
                onChange={(e) => setMaxLeads(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-md bg-slate-50 border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={enableEnrichment}
                onChange={(e) => setEnableEnrichment(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <div>
                <span className="block text-xs font-medium text-slate-900">
                  Enable public website contact enrichment
                </span>
                <span className="block text-[11px] text-slate-500 mt-0.5">
                  Visits public homepage & Contact/About pages (respecting robots.txt & SSRF rules) to extract emails, phones, and social links.
                </span>
              </div>
            </label>

            <div className="pt-1 flex items-center gap-2">
              <Button
                type="submit"
                className="flex-1"
                loading={submitting}
                disabled={isRunning}
              >
                <Search className="h-4 w-4" />
                Generate Leads
              </Button>
              {isRunning && (
                <Button
                  type="button"
                  variant="danger"
                  onClick={handleCancel}
                  loading={cancelling}
                >
                  <Square className="h-3.5 w-3.5" />
                  Cancel
                </Button>
              )}
            </div>

            <div className="pt-3 border-t border-slate-200">
              <p className="text-[11px] font-medium text-slate-500 mb-2">
                Quick Example Searches
              </p>
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLE_SEARCHES.map((ex) => (
                  <button
                    key={`${ex.keyword}-${ex.location}`}
                    type="button"
                    onClick={() => {
                      setKeyword(ex.keyword);
                      setLocation(ex.location);
                    }}
                    className="px-2.5 py-1 rounded text-xs bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    {ex.keyword} in {ex.location}
                  </button>
                ))}
              </div>
            </div>
          </form>
        </Card>

        <div className="lg:col-span-7 space-y-4">
          <Card
            title="Pipeline Execution Progress"
            subtitle={
              job
                ? `${job.keyword} in ${job.location}${
                    job.areaOrPincode ? ` (${job.areaOrPincode})` : ''
                  }`
                : 'Start a search to monitor real-time collection and enrichment stages'
            }
            action={
              job && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 inline-flex items-center gap-1 tabular-nums">
                    <Clock className="h-3.5 w-3.5" />
                    {formatDuration(liveElapsedMs)}
                  </span>
                  <Badge
                    tone={
                      job.status === 'completed'
                        ? 'success'
                        : job.status === 'failed'
                          ? 'danger'
                          : job.status === 'partial'
                            ? 'warning'
                            : job.status === 'cancelled'
                              ? 'neutral'
                              : 'info'
                    }
                  >
                    {job.status}
                  </Badge>
                </div>
              )
            }
          >
            {!job ? (
              <div className="p-6 text-sm text-slate-500 flex items-start gap-3">
                <Info className="h-4.5 w-4.5 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-slate-800">
                    Transparent Data Source Notice
                  </p>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    LeadScout collects open business records via OpenStreetMap Overpass API. Fields not published in OpenStreetMap or on the business website (including Google ratings, review counts, and Google Maps links) remain marked as <span className="font-medium">Not Available</span> and are never fabricated.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-5 space-y-5">
                {job.geocodedLocation?.displayName && (
                  <div className="px-3 py-2 rounded bg-slate-50 border border-slate-200 text-xs text-slate-600">
                    <span className="font-medium text-slate-800">Resolved area: </span>
                    {job.geocodedLocation.displayName}
                  </div>
                )}

                {(job.errorMessage || streamError) && (
                  <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                    <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{job.errorMessage || streamError}</span>
                  </div>
                )}

                <ol className="space-y-2.5">
                  {PIPELINE_STEPS.map((item) => {
                    const isDone =
                      job.status === 'completed' ||
                      job.status === 'partial' ||
                      item.step < job.currentStage;
                    const isCurrent =
                      !TERMINAL_STATUSES.has(job.status) &&
                      item.step === job.currentStage;

                    return (
                      <li key={item.step} className="flex items-center gap-3 text-xs">
                        {isDone ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        ) : isCurrent ? (
                          <Loader2 className="h-4 w-4 text-blue-600 animate-spin shrink-0" />
                        ) : (
                          <span className="h-4 w-4 rounded-full border border-slate-300 shrink-0" />
                        )}
                        <span
                          className={
                            isDone || isCurrent
                              ? 'font-medium text-slate-900'
                              : 'text-slate-400'
                          }
                        >
                          {item.step}. {item.label}
                        </span>
                      </li>
                    );
                  })}
                </ol>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200">
                  {[
                    { label: 'Found', value: job.progress?.totalFound ?? 0 },
                    { label: 'Processed', value: job.progress?.processed ?? 0 },
                    { label: 'Enriched', value: job.progress?.enriched ?? 0 },
                    { label: 'Duplicates Removed', value: job.progress?.duplicatesRemoved ?? 0 },
                    {
                      label: 'Saved / Updated',
                      value: (job.progress?.saved ?? 0) + (job.progress?.updated ?? 0)
                    },
                    {
                      label: 'Failed / Skipped',
                      value:
                        (job.progress?.enrichmentFailed ?? 0) +
                        (job.progress?.failed ?? 0)
                    }
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="p-2.5 rounded bg-slate-50 border border-slate-200"
                    >
                      <span className="block text-[11px] text-slate-500">
                        {stat.label}
                      </span>
                      <span className="text-base font-semibold text-slate-900 tabular-nums">
                        {stat.value}
                      </span>
                    </div>
                  ))}
                </div>

                {TERMINAL_STATUSES.has(job.status) &&
                  (job.status === 'completed' || job.status === 'partial') && (
                    <div className="p-3 rounded-md bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="space-y-0.5">
                        <p className="font-medium text-slate-800">
                          Measured Data Completeness (this batch)
                        </p>
                        <p className="text-slate-600 tabular-nums">
                          Name + Address + Phone: {job.metrics?.coreCompletePct ?? 0}% • Email or Website: {job.metrics?.contactCompletePct ?? 0}%
                        </p>
                      </div>
                      <Link
                        to={`/leads?searchJobId=${job._id}`}
                        className="inline-flex items-center justify-center h-8 px-3 rounded-md bg-blue-600 text-white font-medium hover:bg-blue-700 shrink-0"
                      >
                        View Collected Leads
                      </Link>
                    </div>
                  )}
              </div>
            )}
          </Card>

          {collectedPreview.length > 0 && (
            <Card
              title="Collected Leads Preview"
              subtitle={`Showing up to ${collectedPreview.length} leads from this job`}
              action={
                <Link
                  to={`/leads?searchJobId=${job._id}`}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700"
                >
                  Manage all
                </Link>
              }
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                      <th className="py-2 px-4">Business Name</th>
                      <th className="py-2 px-3">Phone</th>
                      <th className="py-2 px-3">Email</th>
                      <th className="py-2 px-3">Website</th>
                      <th className="py-2 px-4 text-right">Quality</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {collectedPreview.map((lead) => (
                      <tr key={lead._id} className="hover:bg-slate-50">
                        <td className="py-2 px-4 font-medium text-slate-900">
                          {lead.businessName}
                        </td>
                        <td className="py-2 px-3 text-slate-600 tabular-nums">
                          {lead.phone || 'Not Available'}
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {lead.primaryEmail || 'Not Available'}
                        </td>
                        <td className="py-2 px-3 text-slate-600 truncate max-w-[160px]">
                          {lead.websiteDomain || lead.website || 'Not Available'}
                        </td>
                        <td className="py-2 px-4 text-right tabular-nums">
                          {lead.completenessScore}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

