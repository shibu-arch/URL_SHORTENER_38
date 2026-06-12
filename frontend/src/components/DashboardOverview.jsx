import { Users, Link2, MousePointerClick, CheckCircle, AlertTriangle, Clock, ExternalLink, UserPlus, Crown, IndianRupee } from "lucide-react";

function DashboardOverview({ analytics }) {
  const recentUsers = analytics.recentUsers || [];
  const recentUrls = analytics.recentUrls || [];

  const statCards = [
    {
      label: "Total Users",
      value: analytics.users,
      icon: Users,
      iconColor: "text-blue-900",
      iconBg: "bg-blue-50",
      iconBorder: "border-blue-100"
    },
    {
      label: "Total URLs",
      value: analytics.urls,
      icon: Link2,
      iconColor: "text-orange-500",
      iconBg: "bg-orange-50",
      iconBorder: "border-orange-100"
    },
    {
      label: "Total Clicks",
      value: analytics.clicks,
      icon: MousePointerClick,
      iconColor: "text-orange-500",
      iconBg: "bg-orange-50",
      iconBorder: "border-orange-100"
    },
    {
      label: "Active URLs",
      value: analytics.activeUrls,
      icon: CheckCircle,
      iconColor: "text-emerald-500",
      iconBg: "bg-emerald-50",
      iconBorder: "border-emerald-100"
    },
    {
      label: "Expired URLs",
      value: analytics.expiredUrls,
      icon: AlertTriangle,
      iconColor: "text-red-500",
      iconBg: "bg-red-50",
      iconBorder: "border-red-100"
    },
    {
      label: "Premium Users",
      value: analytics.premiumUsers || 0,
      icon: Crown,
      iconColor: "text-amber-500",
      iconBg: "bg-amber-50",
      iconBorder: "border-amber-100"
    },
    {
      label: "Free Users",
      value: analytics.freeUsers || 0,
      icon: Users,
      iconColor: "text-slate-500",
      iconBg: "bg-slate-50",
      iconBorder: "border-slate-200"
    },
    {
      label: "Revenue",
      value: `₹${parseFloat(analytics.revenue || 0).toFixed(0)}`,
      icon: IndianRupee,
      iconColor: "text-emerald-600",
      iconBg: "bg-emerald-50",
      iconBorder: "border-emerald-100"
    },
    {
      label: "Pending Payments",
      value: analytics.pendingPayments || 0,
      icon: Clock,
      iconColor: "text-amber-500",
      iconBg: "bg-amber-50",
      iconBorder: "border-amber-100"
    }
  ];

  return (
    <div>
      <div className="border-b border-gray-200 pb-6 mb-8 text-left">
        <h1 className="text-3xl font-extrabold text-blue-900">
          Dashboard Overview
        </h1>
        <p className="text-sm text-gray-500 mt-1">Platform-wide statistics and key performance metrics.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-10 text-left">
        {statCards.map((card) => {
          const IconComponent = card.icon;
          return (
            <div
              key={card.label}
              className="border border-gray-200 rounded-xl p-5 bg-white flex items-center justify-between hover:border-orange-300 hover:shadow-md transition-all duration-300"
            >
              <div>
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  {card.label}
                </span>
                <p
                  className={`text-3xl font-extrabold mt-2 ${card.label === "Active URLs"
                    ? "text-emerald-500"
                    : card.label === "Expired URLs"
                      ? "text-red-500"
                      : "text-blue-900"
                    }`}
                >
                  {card.value}
                </p>
              </div>
              <div className={`p-3 rounded-lg border ${card.iconBg} ${card.iconBorder}`}>
                <IconComponent className={`w-6 h-6 ${card.iconColor}`} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 text-left">
        <div className="border border-gray-200 rounded-xl bg-white shadow-sm flex flex-col overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 bg-gray-50 flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-blue-900" />
            <h2 className="text-lg font-extrabold text-blue-900">
              New Users
            </h2>

          </div>
          <div className="p-4 flex-1 flex flex-col justify-start divide-y divide-gray-100">
            {recentUsers.length === 0 ? (
              <div className="py-12 text-center text-gray-400 font-semibold text-sm">
                No new users found.
              </div>
            ) : (
              recentUsers.map((user) => (
                <div
                  key={user.id}
                  className="flex items-center justify-between py-3.5 first:pt-0 last:pb-0 hover:bg-slate-55/40 px-2 rounded-lg transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-900 to-indigo-900 text-white flex items-center justify-center font-bold text-sm shadow-sm shrink-0">
                      {user.full_name ? user.full_name.charAt(0).toUpperCase() : "?"}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 text-sm truncate">{user.full_name}</p>
                      <p className="text-xs text-slate-500 truncate">{user.email}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 ml-3">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-full font-mono">
                      {new Date(user.created_at).toLocaleDateString(undefined, {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="border border-gray-200 rounded-xl bg-white shadow-sm flex flex-col overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 bg-gray-50 flex items-center gap-2">
            <Link2 className="w-5 h-5 text-blue-900" />
            <h2 className="text-lg font-extrabold text-blue-900">
              Recent URLs
            </h2>

          </div>
          <div className="p-4 flex-1 flex flex-col justify-start divide-y divide-gray-100">
            {recentUrls.length === 0 ? (
              <div className="py-12 text-center text-gray-400 font-semibold text-sm">
                No recent URLs found.
              </div>
            ) : (
              recentUrls.map((url) => {
                const isExpired =
                  url.expiry !== "No Expiry" &&
                  url.expiry < new Date().toISOString().split("T")[0];

                return (
                  <div
                    key={url.id}
                    className="flex items-center justify-between py-3.5 first:pt-0 last:pb-0 hover:bg-slate-55/40 px-2 rounded-lg transition-colors min-w-0"
                  >
                    <div className="flex-1 min-w-0 pr-4">
                      <div className="flex items-center gap-2 flex-wrap">
                        <a
                          href={url.short}
                          target="_blank"
                          rel="noreferrer"
                          className="font-extrabold text-blue-900 hover:text-orange-500 text-sm hover:underline flex items-center gap-1 font-mono truncate"
                        >
                          {url.alias}
                          <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                        </a>
                        {isExpired ? (
                          <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-red-50 text-red-500 border border-red-150 shrink-0 font-mono">
                            Expired
                          </span>
                        ) : (
                          <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-150 shrink-0 font-mono">
                            Active
                          </span>
                        )}
                      </div>
                      <p
                        className="text-xs text-slate-400 truncate mt-1 max-w-xs sm:max-w-md md:max-w-lg"
                        title={url.original}
                      >
                        {url.original}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-1 font-semibold">
                        Created by{" "}
                        <span className="text-slate-700 font-bold">
                          {url.owner_name || "Guest"}
                        </span>
                      </p>
                    </div>
                    <div className="text-right shrink-0 ml-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 bg-orange-50 border border-orange-200 px-2.5 py-1 rounded-lg font-mono">

                        {url.clicks} Clicks
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default DashboardOverview;
