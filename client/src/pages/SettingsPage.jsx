import { useEffect, useState } from 'react';
import { CheckCircle2, Database, Save, ShieldAlert, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import Badge from '../components/common/Badge';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { dashboardService } from '../services/dashboardService';
import { leadService } from '../services/leadService';
import { extractErrorMessage } from '../services/api';

export default function SettingsPage() {
  const { user, updatePreferences } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [defaultMaxLeads, setDefaultMaxLeads] = useState(
    user?.preferences?.defaultMaxLeads || 50
  );
  const [defaultEnableEnrichment, setDefaultEnableEnrichment] = useState(
    user?.preferences?.defaultEnableEnrichment ?? true
  );
  const [scheduledRefreshEnabled, setScheduledRefreshEnabled] = useState(
    user?.preferences?.scheduledRefreshEnabled ?? false
  );
  const [saving, setSaving] = useState(false);

  const [providers, setProviders] = useState([]);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    dashboardService
      .getProviders()
      .then(setProviders)
      .catch(() => {});
  }, []);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updatePreferences({
        name: name.trim(),
        preferences: {
          defaultMaxLeads: Number(defaultMaxLeads),
          defaultEnableEnrichment,
          scheduledRefreshEnabled
        }
      });
      toast.success('Workspace settings saved');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to save settings'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAllLeads = async () => {
    setClearing(true);
    try {
      const res = await leadService.deleteAll();
      toast.success(`Removed ${res.deletedCount} lead(s) from your workspace`);
      setConfirmClearOpen(false);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to clear workspace leads'));
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Manage your profile, search defaults, data source transparency, and stored data controls.
        </p>
      </div>

      <Card title="Profile & Default Search Preferences">
        <form onSubmit={handleSaveSettings} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Account Email
              </label>
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="w-full h-9 px-3 text-sm border border-slate-200 rounded-md bg-slate-50 text-slate-500"
              />
            </div>
          </div>

          <div className="max-w-xs">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Default Maximum Leads per Search
            </label>
            <input
              type="number"
              min={5}
              max={200}
              value={defaultMaxLeads}
              onChange={(e) => setDefaultMaxLeads(e.target.value)}
              className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={defaultEnableEnrichment}
                onChange={(e) => setDefaultEnableEnrichment(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <div>
                <span className="block text-xs font-medium text-slate-900">
                  Enable website enrichment by default
                </span>
                <span className="block text-[11px] text-slate-500">
                  Automatically scan permitted public website pages for emails, phones, and social URLs.
                </span>
              </div>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={scheduledRefreshEnabled}
                onChange={(e) => setScheduledRefreshEnabled(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <div>
                <span className="block text-xs font-medium text-slate-900">
                  Allow scheduled background refresh of stale website contacts
                </span>
                <span className="block text-[11px] text-slate-500">
                  When server cron refresh is enabled, re-check stale business websites older than 30 days.
                </span>
              </div>
            </label>
          </div>

          <div className="pt-2">
            <Button type="submit" loading={saving}>
              <Save className="h-4 w-4" />
              Save Preferences
            </Button>
          </div>
        </form>
      </Card>

      <Card
        title="Data Providers & Attribution"
        subtitle="Modular provider architecture and compliance status"
      >
        <div className="divide-y divide-slate-200">
          {providers.map((provider) => (
            <div
              key={provider.id}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <Database className="h-4.5 w-4.5 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-900">
                      {provider.name}
                    </span>
                    <Badge tone={provider.enabled ? 'success' : 'neutral'}>
                      {provider.enabled ? 'Active' : 'Disabled'}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Attribution: {provider.attribution}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Capabilities: Ratings ({provider.capabilities?.ratings ? 'Yes' : 'Unavailable'}),
                    Reviews ({provider.capabilities?.reviews ? 'Yes' : 'Unavailable'}),
                    Google Maps Links ({provider.capabilities?.googleMapsUrl ? 'Yes' : 'Unavailable'})
                  </p>
                </div>
              </div>
              {provider.enabled && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 shrink-0">
                  <CheckCircle2 className="h-4 w-4" />
                  Default Provider
                </span>
              )}
            </div>
          ))}
        </div>
      </Card>

      <Card title="Data Governance & Danger Zone">
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-slate-900">
                Delete All Stored Workspace Leads
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Permanently remove all collected and saved business records from your account.
              </p>
            </div>
          </div>
          <Button
            variant="danger"
            onClick={() => setConfirmClearOpen(true)}
            className="shrink-0"
          >
            <Trash2 className="h-4 w-4" />
            Delete All Leads
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Delete all stored leads?"
        message="This will permanently erase every collected lead and saved bookmark in your account. Search and export audit logs will remain intact."
        confirmLabel="Delete All Leads"
        loading={clearing}
        onConfirm={handleDeleteAllLeads}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}

