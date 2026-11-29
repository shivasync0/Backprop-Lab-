import { Skeleton } from '@/components/ui'

/**
 * Full neo-brutalist hazard-stripe skeleton loader mirroring `/dashboard`.
 */
export function DashboardSkeleton() {
  return (
    <main id="main" data-testid="dashboard-skeleton" className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-7xl border-x-0 border-border bg-paper xl:border-x-3">
        {/* Band 0: Giant Mastery Counter + Cards Skeleton */}
        <section className="grid grid-cols-12 border-b-3 border-border">
          <div className="col-span-12 space-y-5 border-b-3 border-border p-4 sm:p-8 lg:col-span-6 lg:border-b-0 lg:border-r-3">
            <Skeleton label="Loading mastery headline" className="h-32 w-full max-w-md" />
            <Skeleton label="Loading mastery explanation" className="h-6 w-3/4" />
          </div>

          <div className="col-span-12 grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-6 lg:col-span-6">
            <Skeleton label="Loading Continue where you left off slab" className="h-52 w-full" />
            <Skeleton label="Loading Next best formula slab" className="h-52 w-full" />
          </div>
        </section>

        {/* Band 1: 20 Section ProgressBlocks Skeleton */}
        <section className="border-b-3 border-border p-4 sm:p-6 lg:p-8">
          <Skeleton label="Loading section legend" className="mb-6 h-10 w-80 max-w-full" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <Skeleton
                key={idx}
                label={`Loading section progress card ${idx + 1}`}
                className="h-52 w-full"
              />
            ))}
          </div>
        </section>

        {/* Band 2: 52-Week Heatmap & Streak Counter Skeleton */}
        <section className="grid grid-cols-12 border-b-3 border-border">
          <div className="col-span-12 border-b-3 border-border p-4 sm:p-6 lg:col-span-9 lg:border-b-0 lg:border-r-3">
            <Skeleton label="Loading 52-week activity heatmap" className="h-44 w-full" />
          </div>
          <div className="col-span-12 p-4 sm:p-6 lg:col-span-3">
            <Skeleton label="Loading daily streak counter" className="h-44 w-full" />
          </div>
        </section>

        {/* Band 3: Due Reviews & Earned Badges Skeleton */}
        <section className="grid grid-cols-12">
          <div className="col-span-12 border-b-3 border-border p-4 sm:p-6 lg:col-span-8 lg:border-b-0 lg:border-r-3">
            <Skeleton label="Loading due for review queue" className="h-48 w-full" />
          </div>
          <div className="col-span-12 p-4 sm:p-6 lg:col-span-4">
            <Skeleton label="Loading earned badges" className="h-48 w-full" />
          </div>
        </section>
      </div>
    </main>
  )
}
