export default function Card({ title, subtitle, action, children, className = '' }) {
  return (
    <div
      className={`bg-white border border-slate-200 rounded-lg shadow-xs ${className}`}
    >
      {(title || action) && (
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            {title && (
              <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
            )}
            {subtitle && (
              <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

