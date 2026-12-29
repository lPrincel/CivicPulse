import { ArrowRight } from 'lucide-react';
import { formatRelativeTime } from '../constants/issues';
import { ErrorBanner, StatusBadge, UrgencyDot } from './Feedback';

const HOW_IT_WORKS = [
  {
    step: '01 · Pin & Document',
    desc: 'Drop an exact coordinate pin on the map, attach photo evidence, and check automatically for nearby duplicate reports within 250 m.'
  },
  {
    step: '02 · Triage & Prioritize',
    desc: 'Reports are categorized immediately with automated urgency scoring, and community upvotes escalate high-impact hazards automatically.'
  },
  {
    step: '03 · Dispatch & Audit',
    desc: 'Municipal teams move issues through a strict lifecycle (Open → In Progress → Resolved / Rejected) with timestamped notes visible to residents.'
  }
];

const RESIDENT_ITEMS = [
  'Submit geo-tagged reports with JPEG, PNG, or WebP photos',
  'Check for active same-category duplicates before filing',
  'Upvote nearby hazards and follow timestamped status updates'
];

const DISPATCH_ITEMS = [
  'Triage incoming reports in a split queue and live inspector',
  'Filter by status, category, urgency, or keyword with pagination',
  'Enforce valid transitions with required notes on rejections'
];

export default function LandingPage({
  issues = [],
  totalCount = 0,
  isLoading = false,
  error = '',
  onRetry,
  onBrowseIssues,
  onOpenMap,
  onReportIssue,
  onOpenIssue,
  onSignIn
}) {
  const recentIssues = issues.slice(0, 3);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6">
      {/* Section 1: Hero */}
      <section className="py-14 sm:py-20">
        <span className="inline-block px-2.5 py-1 rounded-full border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-xs font-medium text-neutral-600 dark:text-neutral-400">
          Civic Issue Tracking &amp; Dispatch
        </span>

        <h1 className="mt-5 text-3xl sm:text-5xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100 max-w-2xl leading-[1.12]">
          Report neighborhood hazards. Track every fix to resolution.
        </h1>

        <p className="mt-4 text-base text-neutral-600 dark:text-neutral-400 max-w-xl leading-relaxed">
          CivicPulse connects residents and municipal dispatch teams through location-pinned
          reports, community priority upvoting, and a transparent status audit trail.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBrowseIssues}
            className="px-4 py-2 rounded-md bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-100 text-white dark:text-neutral-900 text-sm font-medium cursor-pointer"
          >
            Browse Live Issues
          </button>

          <button
            type="button"
            onClick={onReportIssue}
            className="px-4 py-2 rounded-md bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 text-sm font-medium cursor-pointer"
          >
            Report an Issue
          </button>

          <button
            type="button"
            onClick={onOpenMap}
            className="px-2 py-2 text-sm font-medium text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Open Live Map</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Section 2: Live Public Feed Snapshot */}
      <section className="py-14 sm:py-20 border-t border-neutral-200 dark:border-neutral-800 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-lg font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
              Recent Public Reports
            </h2>
            <span className="text-xs text-neutral-500 tabular-nums">
              {totalCount} total
            </span>
          </div>

          <button
            type="button"
            onClick={onBrowseIssues}
            className="text-xs font-medium text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 inline-flex items-center gap-1 cursor-pointer"
          >
            <span>View all</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {error && (
          <ErrorBanner title="Could not load recent reports" message={error} onRetry={onRetry} />
        )}

        {isLoading && recentIssues.length === 0 ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="rounded-lg border border-neutral-200/90 dark:border-neutral-800/80 bg-white dark:bg-neutral-900/40 animate-pulse"
              >
                <div className="p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="h-5 w-16 rounded-full bg-neutral-200 dark:bg-neutral-800" />
                    <div className="h-3.5 w-14 rounded bg-neutral-100 dark:bg-neutral-800/70" />
                    <div className="h-3.5 w-12 rounded bg-neutral-100 dark:bg-neutral-800/70" />
                  </div>
                  <div className="h-4 w-2/3 rounded bg-neutral-200 dark:bg-neutral-800" />
                </div>
                <div className="px-4 py-2.5 border-t border-neutral-100 dark:border-neutral-800/70 bg-neutral-50/50 dark:bg-neutral-950/30 rounded-b-lg flex items-center justify-between gap-3">
                  <div className="h-3 w-48 rounded bg-neutral-100 dark:bg-neutral-800/70" />
                  <div className="h-3 w-10 rounded bg-neutral-200 dark:bg-neutral-800" />
                </div>
              </div>
            ))}
          </div>
        ) : recentIssues.length > 0 ? (
          <div className="space-y-2.5">
            {recentIssues.map((issue) => (
              <article
                key={issue._id}
                onClick={() => onOpenIssue(issue._id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenIssue(issue._id);
                  }
                }}
                tabIndex={0}
                role="button"
                className="group rounded-lg border border-neutral-200/90 dark:border-neutral-800/80 bg-white dark:bg-neutral-900/40 transition-colors cursor-pointer hover:border-neutral-300 dark:hover:border-neutral-700 focus:outline-none focus-visible:ring-1 focus-visible:ring-neutral-400 dark:focus-visible:ring-neutral-600"
              >
                <div className="p-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <StatusBadge status={issue.status} />
                    <span className="inline-flex items-center gap-1 text-neutral-600 dark:text-neutral-300">
                      <UrgencyDot urgency={issue.urgency} />
                      {issue.urgency}
                    </span>
                    <span className="text-neutral-500">{issue.category}</span>
                  </div>

                  <p className="mt-2 text-[15px] font-semibold leading-snug text-neutral-900 dark:text-neutral-100 group-hover:text-black dark:group-hover:text-white transition-colors truncate">
                    {issue.title}
                  </p>
                </div>

                <div className="px-4 py-2.5 border-t border-neutral-100 dark:border-neutral-800/70 bg-neutral-50/50 dark:bg-neutral-950/30 rounded-b-lg flex items-center justify-between gap-3">
                  <div className="min-w-0 flex items-center gap-1.5 text-xs text-neutral-500 tabular-nums">
                    <span className="truncate">{issue.address}</span>
                    <span aria-hidden="true" className="shrink-0">·</span>
                    <span className="shrink-0">{formatRelativeTime(issue.createdAt)}</span>
                  </div>

                  <span className="shrink-0 text-xs font-medium text-neutral-500 dark:text-neutral-400 tabular-nums">
                    ▲ {issue.upvotes ?? 0}
                  </span>
                </div>
              </article>
            ))}
          </div>
        ) : !error ? (
          <div className="py-10 px-4 text-center bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm text-neutral-500">
            No public issues have been reported yet.
          </div>
        ) : null}
      </section>

      {/* Section 3: How It Works */}
      <section className="py-14 sm:py-20 border-t border-neutral-200 dark:border-neutral-800 space-y-6">
        <h2 className="text-lg font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
          How It Works
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {HOW_IT_WORKS.map((item) => (
            <div
              key={item.step}
              className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg p-5 space-y-2"
            >
              <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 tabular-nums">
                {item.step}
              </p>
              <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 4: Two Workspaces */}
      <section className="py-14 sm:py-20 border-t border-neutral-200 dark:border-neutral-800 space-y-6">
        <h2 className="text-lg font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
          Two Workspaces
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y md:divide-y-0 md:divide-x divide-neutral-200 dark:divide-neutral-800 overflow-hidden">
          <div className="p-6 space-y-3">
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              For Residents
            </h3>
            <ul className="space-y-2 text-sm text-neutral-600 dark:text-neutral-400 list-disc list-inside leading-relaxed">
              {RESIDENT_ITEMS.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>

          <div className="p-6 space-y-3">
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              For Dispatch Teams
            </h3>
            <ul className="space-y-2 text-sm text-neutral-600 dark:text-neutral-400 list-disc list-inside leading-relaxed">
              {DISPATCH_ITEMS.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="border-t border-neutral-200 dark:border-neutral-800 py-8 text-xs text-neutral-500 flex flex-wrap items-center justify-between gap-4">
        <span>CivicPulse · Public Civic Operations Portal</span>
        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={onBrowseIssues}
            className="hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
          >
            Issues
          </button>
          <button
            type="button"
            onClick={onOpenMap}
            className="hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
          >
            Live Map
          </button>
          <button
            type="button"
            onClick={onSignIn}
            className="hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
          >
            Sign in
          </button>
        </div>
      </footer>
    </div>
  );
}
