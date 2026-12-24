export const DashboardSkeleton = () => (
  <div className="space-y-6">
    <div className="flex items-center justify-between">
      <div className="space-y-2">
        <div className="saas-skeleton h-6 w-48" />
        <div className="saas-skeleton h-4 w-72" />
      </div>
      <div className="saas-skeleton h-9 w-28 rounded-xl" />
    </div>

    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {[1, 2, 3, 4, 5].map((item) => (
        <div key={item} className="saas-card p-5">
          <div className="flex items-center justify-between">
            <div className="saas-skeleton h-3.5 w-24" />
            <div className="saas-skeleton h-9 w-9 rounded-xl" />
          </div>
          <div className="saas-skeleton mt-4 h-7 w-16" />
        </div>
      ))}
    </div>

    <div className="grid gap-6 lg:grid-cols-3">
      <div className="saas-card p-6 lg:col-span-2">
        <div className="saas-skeleton mb-4 h-4 w-44" />
        <div className="saas-skeleton h-64 w-full" />
      </div>
      <div className="saas-card p-6">
        <div className="saas-skeleton mb-4 h-4 w-44" />
        <div className="saas-skeleton h-64 w-full" />
      </div>
    </div>
  </div>
);

export const TableSkeleton = ({ rows = 5 }) => (
  <div className="space-y-3 p-5">
    {Array.from({ length: rows }).map((_, index) => (
      <div
        key={index}
        className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 p-3.5"
      >
        <div className="flex-1 space-y-2">
          <div className="saas-skeleton h-4 w-1/3" />
          <div className="saas-skeleton h-3 w-1/2" />
        </div>
        <div className="saas-skeleton h-6 w-20 rounded-full" />
        <div className="saas-skeleton h-6 w-16 rounded-full" />
      </div>
    ))}
  </div>
);

export const ServiceCardsSkeleton = ({ cards = 6 }) => (
  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {Array.from({ length: cards }).map((_, index) => (
      <div key={index} className="saas-card p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="saas-skeleton h-10 w-10 rounded-xl" />
          <div className="saas-skeleton h-6 w-20 rounded-full" />
        </div>
        <div className="saas-skeleton mt-4 h-5 w-40" />
        <div className="saas-skeleton mt-2 h-3.5 w-full" />
        <div className="saas-skeleton mt-5 h-8 w-full" />
      </div>
    ))}
  </div>
);

export const ProfileSkeleton = () => (
  <div className="space-y-6">
    <div className="saas-card overflow-hidden">
      <div className="saas-skeleton h-28 w-full rounded-none" />
      <div className="p-6">
        <div className="saas-skeleton h-6 w-48" />
        <div className="saas-skeleton mt-2 h-4 w-64" />
      </div>
    </div>
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="saas-card p-6 lg:col-span-2">
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="saas-skeleton h-20 w-full" />
          ))}
        </div>
      </div>
      <div className="saas-card p-6">
        <div className="saas-skeleton h-32 w-full" />
      </div>
    </div>
  </div>
);
