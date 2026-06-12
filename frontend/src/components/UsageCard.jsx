import { Link } from "react-router-dom";
import { Crown, Star } from "lucide-react";

function UsageCard({ used, limit, isLoggedIn, plan, planExpiresAt }) {
  const percentage = Math.min((used / limit) * 100, 100);
  const isPremium = plan === "premium";

  const formatExpiry = (dateStr) => {
    if (!dateStr) return "";
    return new Date(dateStr).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="max-w-3xl mx-auto mt-6 bg-white border border-gray-200 rounded-xl p-5">

      {/* Plan Badge */}
      {isLoggedIn && (
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            {isPremium ? (
              <span className="inline-flex items-center gap-1.5 bg-orange-50 border border-orange-200 text-orange-600 text-xs font-bold px-3 py-1.5 rounded-full">
                <Crown className="w-3.5 h-3.5" />
                PREMIUM
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-200 text-blue-900 text-xs font-bold px-3 py-1.5 rounded-full">
                <Star className="w-3.5 h-3.5" />
                FREE
              </span>
            )}
            {isPremium && planExpiresAt && (
              <span className="text-[11px] text-gray-500 font-semibold">
                Expires: {formatExpiry(planExpiresAt)}
              </span>
            )}
          </div>
          {!isPremium && (
            <Link
              to="/upgrade"
              className="text-xs font-bold text-orange-500 hover:text-orange-600 hover:underline transition-colors"
            >
              Upgrade to Premium →
            </Link>
          )}
        </div>
      )}

      <div className="flex justify-between items-center mb-3">
        <div>
          <h3 className="font-semibold text-blue-900">
            {isPremium ? "Premium Usage" : "Free Usage"}
          </h3>
          <p className="text-sm text-gray-500">
            {used} of {limit} links used
          </p>
        </div>
        <span className="font-bold text-orange-500">
          {limit - used} left
        </span>
      </div>

      <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
        <div
          className={`h-full transition-all duration-500 ${isPremium ? "bg-orange-500" : "bg-orange-500"}`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      {!isLoggedIn && (
        <p className="text-sm text-gray-500 mt-3">
          Create an account to save your links and get{" "}
          <Link
            to="/signup"
            className="text-orange-500 font-semibold"
          >
            10 free URLs
          </Link>.
        </p>
      )}

      {isLoggedIn && !isPremium && (
        <p className="text-sm text-gray-500 mt-3">
          Free plan includes up to {limit} URLs.{" "}
          <Link
            to="/upgrade"
            className="text-orange-500 font-semibold hover:underline"
          >
            Upgrade for {limit < 100 ? "100" : "more"} URLs
          </Link>.
        </p>
      )}

      {isLoggedIn && isPremium && (
        <p className="text-sm text-gray-500 mt-3">
          Premium plan includes up to {limit} URLs with advanced features.
        </p>
      )}
    </div>
  );
}

export default UsageCard;