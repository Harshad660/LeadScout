import { useEffect, useState } from 'react';
import {
  Bookmark,
  Clock,
  Edit3,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Save,
  Trash2,
  X
} from 'lucide-react';
import Button from '../common/Button';
import Badge from '../common/Badge';
import {
  formatDateTime,
  formatSourceLabel,
  getCompletenessTone
} from '../../utils/formatters';

function DetailRow({ label, value, href, mutedWhenMissing = true }) {
  const isMissing = value === null || value === undefined || value === '';
  return (
    <div className="py-2 border-b border-slate-100 last:border-b-0 flex flex-col sm:flex-row sm:justify-between gap-1 text-xs">
      <span className="text-slate-500 font-medium shrink-0">{label}</span>
      {isMissing ? (
        <span className={mutedWhenMissing ? 'text-slate-400' : 'text-slate-700'}>
          Not Available
        </span>
      ) : href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 break-all sm:text-right"
        >
          <span>{value}</span>
          <ExternalLink className="h-3 w-3 shrink-0" />
        </a>
      ) : (
        <span className="text-slate-900 break-words sm:text-right">{value}</span>
      )}
    </div>
  );
}

export default function LeadDetailDrawer({
  lead,
  enriching,
  onClose,
  onUpdate,
  onEnrich,
  onToggleSave,
  onDelete
}) {
  const [editing, setEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [notes, setNotes] = useState('');
  const [form, setForm] = useState({});

  useEffect(() => {
    if (lead) {
      setEditing(false);
      setNotes(lead.savedNotes || '');
      setForm({
        businessName: lead.businessName || '',
        category: lead.category || '',
        fullAddress: lead.fullAddress || '',
        city: lead.city || '',
        pincode: lead.pincode || '',
        phone: lead.phone || '',
        website: lead.website || '',
        primaryEmail: lead.primaryEmail || '',
        businessHours: lead.businessHours || ''
      });
    }
  }, [lead]);

  if (!lead) return null;

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSavingEdit(true);
    try {
      await onUpdate(lead._id, {
        businessName: form.businessName,
        category: form.category,
        fullAddress: form.fullAddress || null,
        city: form.city || null,
        pincode: form.pincode || null,
        phone: form.phone || null,
        website: form.website || null,
        primaryEmail: form.primaryEmail || null,
        businessHours: form.businessHours || null
      });
      setEditing(false);
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40" role="dialog" aria-modal="true">
      <div className="w-full max-w-xl bg-white h-full shadow-xl border-l border-slate-200 flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-semibold text-slate-900 truncate">
                {lead.businessName}
              </h2>
              <Badge tone={getCompletenessTone(lead.completenessScore)}>
                {lead.completenessScore}% complete
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {lead.category} • {formatSourceLabel(lead.dataSource)} ({lead.sourceBusinessId})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            aria-label="Close lead details"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onToggleSave(lead)}
          >
            <Bookmark
              className={`h-3.5 w-3.5 ${lead.isSaved ? 'text-blue-600' : ''}`}
              fill={lead.isSaved ? 'currentColor' : 'none'}
            />
            {lead.isSaved ? 'Saved' : 'Save Lead'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={!lead.website}
            loading={enriching}
            onClick={() => onEnrich(lead)}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Website
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setEditing((v) => !v)}
          >
            <Edit3 className="h-3.5 w-3.5" />
            {editing ? 'Cancel Edit' : 'Edit Lead'}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-red-600 hover:bg-red-50 hover:text-red-700 ml-auto"
            onClick={() => onDelete(lead)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {editing ? (
            <form onSubmit={handleSaveEdit} className="space-y-3">
              {[
                { key: 'businessName', label: 'Business Name', required: true },
                { key: 'category', label: 'Industry / Category', required: true },
                { key: 'fullAddress', label: 'Full Address' },
                { key: 'city', label: 'City' },
                { key: 'pincode', label: 'Pincode' },
                { key: 'phone', label: 'Phone Number' },
                { key: 'primaryEmail', label: 'Primary Email', type: 'email' },
                { key: 'website', label: 'Website URL' },
                { key: 'businessHours', label: 'Business Hours' }
              ].map((field) => (
                <div key={field.key}>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {field.label}
                  </label>
                  <input
                    type={field.type || 'text'}
                    required={field.required}
                    value={form[field.key] || ''}
                    onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                    className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              ))}
              <div className="pt-2 flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
                <Button type="submit" loading={savingEdit}>
                  <Save className="h-3.5 w-3.5" />
                  Save Changes
                </Button>
              </div>
            </form>
          ) : (
            <>
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5" />
                  Contact Information
                </h3>
                <div className="bg-white border border-slate-200 rounded-md px-4 py-1">
                  <DetailRow label="Phone" value={lead.phone} />
                  <DetailRow label="Primary Email" value={lead.primaryEmail} />
                  <DetailRow label="Website" value={lead.website} href={lead.website} />
                  <DetailRow label="Business Hours" value={lead.businessHours} />
                </div>
                {lead.primaryEmail && (
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    Note: Publicly extracted email addresses are not SMTP-verified for deliverability.
                  </p>
                )}
              </section>

              {Array.isArray(lead.emails) && lead.emails.length > 0 && (
                <section>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5" />
                    Extracted Public Emails ({lead.emails.length})
                  </h3>
                  <div className="bg-white border border-slate-200 rounded-md divide-y divide-slate-100">
                    {lead.emails.map((item) => (
                      <div key={item.address} className="px-4 py-2.5 text-xs">
                        <p className="font-medium text-slate-900">{item.address}</p>
                        {item.sourceUrl && (
                          <a
                            href={item.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-500 hover:text-blue-600 inline-flex items-center gap-1 mt-0.5 break-all"
                          >
                            Source: {item.sourceUrl}
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" />
                  Location & Address
                </h3>
                <div className="bg-white border border-slate-200 rounded-md px-4 py-1">
                  <DetailRow label="Full Address" value={lead.fullAddress} />
                  <DetailRow label="City" value={lead.city} />
                  <DetailRow label="Pincode" value={lead.pincode} />
                  <DetailRow
                    label="Coordinates"
                    value={
                      lead.location?.lat != null && lead.location?.lng != null
                        ? `${lead.location.lat.toFixed(5)}, ${lead.location.lng.toFixed(5)}`
                        : null
                    }
                  />
                </div>
              </section>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5" />
                  Social Profiles & External Listings
                </h3>
                <div className="bg-white border border-slate-200 rounded-md px-4 py-1">
                  <DetailRow
                    label="Facebook"
                    value={lead.socialLinks?.facebook}
                    href={lead.socialLinks?.facebook}
                  />
                  <DetailRow
                    label="Instagram"
                    value={lead.socialLinks?.instagram}
                    href={lead.socialLinks?.instagram}
                  />
                  <DetailRow
                    label="LinkedIn"
                    value={lead.socialLinks?.linkedin}
                    href={lead.socialLinks?.linkedin}
                  />
                  <DetailRow
                    label="Twitter / X"
                    value={lead.socialLinks?.twitter}
                    href={lead.socialLinks?.twitter}
                  />
                  <DetailRow
                    label="Rating (Authorized Provider)"
                    value={lead.rating != null ? String(lead.rating) : null}
                  />
                  <DetailRow
                    label="Review Count"
                    value={lead.reviewCount != null ? String(lead.reviewCount) : null}
                  />
                  <DetailRow
                    label="Google Maps Profile"
                    value={lead.googleMapsUrl}
                    href={lead.googleMapsUrl}
                  />
                </div>
              </section>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  Source Provenance & Metadata
                </h3>
                <div className="bg-white border border-slate-200 rounded-md px-4 py-1">
                  <DetailRow label="Data Source" value={formatSourceLabel(lead.dataSource)} />
                  <DetailRow label="Source Business ID" value={lead.sourceBusinessId} />
                  <DetailRow label="Source URL" value={lead.sourceUrl} href={lead.sourceUrl} />
                  <DetailRow label="Enrichment Status" value={lead.enrichmentStatus} />
                  <DetailRow label="Enrichment Notes" value={lead.enrichmentNotes} />
                  <DetailRow label="Date Collected" value={formatDateTime(lead.collectedAt)} />
                  <DetailRow label="Last Updated" value={formatDateTime(lead.updatedAt)} />
                </div>
              </section>

              {lead.isSaved && (
                <section>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Saved Lead Notes
                  </h3>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add internal notes about this business..."
                    className="w-full p-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <div className="mt-2 flex justify-end">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => onToggleSave(lead, notes)}
                    >
                      Save Notes
                    </Button>
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

