import { useState, useEffect, useCallback } from "react";
import { Trophy, Medal, Award, RefreshCw, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import MainLayout from "@/components/layout/MainLayout";
import { useUserStore } from "@/stores/userStore";
import { fetchLeaderboard } from "@/services/depositService";
import { POINTS_CONFIG } from "@/utils/points";

interface LeaderboardEntry {
  id: string;
  name: string;
  points: number;
  plasticDeposits: number;
  metalDeposits: number;
  rank: number;
}

const Leaderboard = () => {
  const { user } = useUserStore();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  const loadLeaderboard = useCallback(async () => {
    const data = await fetchLeaderboard(50); // Fetch more users for global ranking
    setLeaderboard(data);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard]);

  // Find current user's rank from the global leaderboard
  const userEntry = leaderboard.find((entry) => entry.id === user?.id);
  const userRank = userEntry?.rank || leaderboard.length + 1;
  const isUserInTop = !!userEntry;

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadLeaderboard();
    setIsRefreshing(false);
  };

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Trophy className="h-5 w-5 text-yellow-500" />;
      case 2:
        return <Medal className="h-5 w-5 text-gray-400" />;
      case 3:
        return <Award className="h-5 w-5 text-amber-600" />;
      default:
        return null;
    }
  };

  const getRankStyle = (rank: number) => {
    switch (rank) {
      case 1:
        return "bg-yellow-50 border-yellow-200";
      case 2:
        return "bg-gray-50 border-gray-200";
      case 3:
        return "bg-amber-50 border-amber-200";
      default:
        return "bg-surface";
    }
  };

  if (isLoading) {
    return (
      <MainLayout>
        <div className="container px-4 py-6 flex items-center justify-center min-h-[50vh]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="container px-4 py-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-display font-bold text-foreground">
              Leaderboard
            </h1>
            <p className="text-muted-foreground text-sm">
              Top recyclers • {POINTS_CONFIG.plastic} pts/plastic • {POINTS_CONFIG.metal} pts/metal
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        {/* User's Current Rank */}
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-primary/20 flex items-center justify-center">
                  <span className="font-bold text-primary">#{userRank}</span>
                </div>
                <div>
                  <p className="font-medium text-foreground">Your Rank</p>
                  <p className="text-sm text-muted-foreground">
                    {user?.totalPoints || 0} points
                  </p>
                </div>
              </div>
              {userRank <= 3 && (
                <div className="h-12 w-12 rounded-full bg-accent/20 flex items-center justify-center">
                  {getRankIcon(userRank)}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Top 3 Podium */}
        <div className="grid grid-cols-3 gap-3">
          {/* 2nd Place */}
          <div className="order-1 pt-4">
            <Card className={`${getRankStyle(2)} border text-center`}>
              <CardContent className="p-4">
                <div className="h-12 w-12 rounded-full bg-gray-200 flex items-center justify-center mx-auto mb-2">
                  <Medal className="h-6 w-6 text-gray-500" />
                </div>
                <p className="font-semibold text-foreground text-sm truncate">
                  {leaderboard[1]?.name}
                </p>
                <p className="text-lg font-bold text-secondary">
                  {leaderboard[1]?.points}
                </p>
                <p className="text-xs text-muted-foreground">points</p>
              </CardContent>
            </Card>
          </div>

          {/* 1st Place */}
          <div className="order-2">
            <Card className={`${getRankStyle(1)} border text-center`}>
              <CardContent className="p-4">
                <div className="h-14 w-14 rounded-full bg-yellow-200 flex items-center justify-center mx-auto mb-2">
                  <Trophy className="h-7 w-7 text-yellow-600" />
                </div>
                <p className="font-semibold text-foreground text-sm truncate">
                  {leaderboard[0]?.name}
                </p>
                <p className="text-xl font-bold text-primary">
                  {leaderboard[0]?.points}
                </p>
                <p className="text-xs text-muted-foreground">points</p>
              </CardContent>
            </Card>
          </div>

          {/* 3rd Place */}
          <div className="order-3 pt-6">
            <Card className={`${getRankStyle(3)} border text-center`}>
              <CardContent className="p-4">
                <div className="h-10 w-10 rounded-full bg-amber-200 flex items-center justify-center mx-auto mb-2">
                  <Award className="h-5 w-5 text-amber-700" />
                </div>
                <p className="font-semibold text-foreground text-sm truncate">
                  {leaderboard[2]?.name}
                </p>
                <p className="text-lg font-bold text-accent">
                  {leaderboard[2]?.points}
                </p>
                <p className="text-xs text-muted-foreground">points</p>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Full Rankings List */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Full Rankings</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {leaderboard.map((entry) => {
                const isCurrentUser = entry.id === user?.id;
                return (
                  <div
                    key={entry.id}
                    className={`flex items-center justify-between p-3 rounded-lg transition-colors ${
                      isCurrentUser
                        ? "bg-primary/10 border border-primary/30"
                        : "bg-surface hover:bg-muted/50"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${
                        entry.rank <= 3 
                          ? "bg-accent/20" 
                          : "bg-muted"
                      }`}>
                        {getRankIcon(entry.rank) || (
                          <span className="text-sm font-medium text-muted-foreground">
                            {entry.rank}
                          </span>
                        )}
                      </div>
                      <div>
                        <p className={`font-medium ${isCurrentUser ? "text-primary" : "text-foreground"}`}>
                          {entry.name}
                          {isCurrentUser && <span className="text-xs ml-1">(You)</span>}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-foreground">{entry.points}</p>
                      <p className="text-xs text-muted-foreground">points</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Show user's position if not in top list */}
            {!isUserInTop && user && (
              <>
                <div className="flex items-center justify-center gap-2 py-4 text-muted-foreground">
                  <span className="h-px w-8 bg-border" />
                  <span className="text-sm">•••</span>
                  <span className="h-px w-8 bg-border" />
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-primary/10 border border-primary/30">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-lg bg-primary/20 flex items-center justify-center">
                      <span className="text-sm font-medium text-primary">
                        {userRank}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-primary">
                        {user.name} <span className="text-xs">(You)</span>
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-foreground">{user.totalPoints}</p>
                    <p className="text-xs text-muted-foreground">points</p>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
};

export default Leaderboard;
