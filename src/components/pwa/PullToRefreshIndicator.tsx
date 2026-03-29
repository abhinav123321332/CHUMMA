import { RefreshCw } from "lucide-react";

interface PullToRefreshIndicatorProps {
  progress: number;
  isRefreshing: boolean;
  pullDistance: number;
}

const PullToRefreshIndicator = ({
  progress,
  isRefreshing,
  pullDistance,
}: PullToRefreshIndicatorProps) => {
  if (pullDistance === 0 && !isRefreshing) return null;

  return (
    <div
      className="fixed top-16 left-1/2 -translate-x-1/2 z-50 transition-transform duration-200"
      style={{
        transform: `translate(-50%, ${Math.min(pullDistance, 60)}px)`,
      }}
    >
      <div
        className={`flex items-center justify-center w-10 h-10 rounded-full bg-background shadow-lg border border-border ${
          isRefreshing ? "animate-spin" : ""
        }`}
        style={{
          opacity: isRefreshing ? 1 : progress,
          transform: `rotate(${progress * 180}deg)`,
        }}
      >
        <RefreshCw className="h-5 w-5 text-primary" />
      </div>
    </div>
  );
};

export default PullToRefreshIndicator;
