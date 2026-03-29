import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { 
  Recycle, 
  Trophy, 
  Coins, 
  Play,
  TrendingUp,
  User
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import MainLayout from "@/components/layout/MainLayout";
import { useUserStore } from "@/stores/userStore";
import { useSessionStore } from "@/stores/sessionStore";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import PullToRefreshIndicator from "@/components/pwa/PullToRefreshIndicator";
import { fetchUserRank } from "@/services/depositService";
import { formatPoints, formatRank } from "@/utils/points";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.05,
    },
  },
} as const;

const cardVariants = {
  hidden: { 
    opacity: 0, 
    y: 20,
    scale: 0.95,
  },
  visible: { 
    opacity: 1, 
    y: 0,
    scale: 1,
    transition: {
      type: "spring" as const,
      stiffness: 300,
      damping: 24,
    },
  },
};

const heroVariants = {
  hidden: { 
    opacity: 0, 
    y: 30,
    scale: 0.9,
  },
  visible: { 
    opacity: 1, 
    y: 0,
    scale: 1,
    transition: {
      type: "spring" as const,
      stiffness: 200,
      damping: 20,
    },
  },
};

const statsVariants = {
  hidden: { opacity: 0, x: -20 },
  visible: { 
    opacity: 1, 
    x: 0,
    transition: {
      type: "spring" as const,
      stiffness: 300,
      damping: 24,
    },
  },
};

const Dashboard = () => {
  const navigate = useNavigate();
  const { user } = useUserStore();
  const { machineStatus, currentSession } = useSessionStore();
  const [leaderboardRank, setLeaderboardRank] = useState<number | null>(null);

  const loadUserRank = useCallback(async () => {
    if (user?.id) {
      const rank = await fetchUserRank(user.id);
      setLeaderboardRank(rank);
    }
  }, [user?.id]);

  useEffect(() => {
    loadUserRank();
  }, [loadUserRank]);

  const { isRefreshing, pullDistance, progress } = usePullToRefresh({
    onRefresh: async () => {
      await loadUserRank();
    },
  });

  const totalDeposits = (user?.plasticDeposits || 0) + (user?.metalDeposits || 0);
  const canStartMachine = machineStatus === "available" && !currentSession;

  const handleStartMachine = () => {
    navigate("/machine");
  };

  return (
    <MainLayout showBottomNav>
      <PullToRefreshIndicator 
        progress={progress} 
        isRefreshing={isRefreshing} 
        pullDistance={pullDistance} 
      />
      <motion.div 
        className="container px-4 py-6 space-y-4"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* Hero Points Card */}
        <motion.div variants={heroVariants}>
          <Card className="overflow-hidden border-0 shadow-lg">
            <div className="gradient-primary p-6 text-primary-foreground">
              <motion.div 
                className="flex items-center gap-2 mb-2"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 }}
              >
                <Coins className="h-5 w-5" />
                <span className="text-sm font-medium opacity-90">Your Points</span>
              </motion.div>
              <motion.p 
                className="text-4xl font-bold mb-1"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3, type: "spring", stiffness: 200 }}
              >
                {formatPoints(user?.totalPoints || 0)}
              </motion.p>
              <p className="text-sm opacity-80 mb-4">Total points earned</p>
              
              {/* Deposit breakdown nested cards */}
              <div className="grid grid-cols-2 gap-3 mb-4">
                <motion.div 
                  className="bg-white/20 backdrop-blur-sm rounded-lg p-3"
                  variants={statsVariants}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <p className="text-2xl font-bold">{user?.plasticDeposits || 0}</p>
                  <p className="text-xs opacity-90">🧴 Plastic</p>
                </motion.div>
                <motion.div 
                  className="bg-white/20 backdrop-blur-sm rounded-lg p-3"
                  variants={statsVariants}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <p className="text-2xl font-bold">{user?.metalDeposits || 0}</p>
                  <p className="text-xs opacity-90">🥫 Metal</p>
                </motion.div>
              </div>
              
              {/* Rank display */}
              <motion.div 
                className="flex items-center gap-2 text-sm"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
              >
                <Trophy className="h-4 w-4" />
                <span>
                  {leaderboardRank 
                    ? `Ranked ${formatRank(leaderboardRank)} on leaderboard` 
                    : "Loading rank..."}
                </span>
              </motion.div>
            </div>
          </Card>
        </motion.div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 gap-3">
          <motion.div variants={cardVariants} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
            <Card className="h-full">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <motion.div 
                    className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center"
                    whileHover={{ rotate: 10 }}
                  >
                    <Recycle className="h-5 w-5 text-primary" />
                  </motion.div>
                  <div>
                    <p className="text-2xl font-bold">{totalDeposits}</p>
                    <p className="text-xs text-muted-foreground">Total Deposits</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
          
          <motion.div variants={cardVariants} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
            <Card className="h-full">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <motion.div 
                    className="h-10 w-10 rounded-lg bg-secondary/10 flex items-center justify-center"
                    whileHover={{ rotate: 10 }}
                  >
                    <Trophy className="h-5 w-5 text-secondary" />
                  </motion.div>
                  <div>
                    <p className="text-2xl font-bold">
                      {leaderboardRank ? `#${leaderboardRank}` : "-"}
                    </p>
                    <p className="text-xs text-muted-foreground">Your Rank</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Machine Status Card */}
        <motion.div variants={cardVariants} whileHover={{ y: -2 }}>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-foreground">Machine Status</h3>
                  <p className="text-sm text-muted-foreground">
                    {currentSession?.machineId || "Ready to recycle"}
                  </p>
                </div>
                <StatusBadge status={machineStatus} />
              </div>
              <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
                <Button 
                  onClick={handleStartMachine}
                  disabled={!canStartMachine}
                  className="w-full"
                  size="lg"
                >
                  <Play className="h-4 w-4 mr-2" />
                  Start Machine
                </Button>
              </motion.div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-3">
          <motion.div variants={cardVariants} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <Button 
              variant="outline" 
              className="h-12 w-full"
              onClick={() => navigate("/leaderboard")}
            >
              <TrendingUp className="h-4 w-4 mr-2" />
              View Leaderboard
            </Button>
          </motion.div>
          <motion.div variants={cardVariants} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
            <Button 
              variant="outline" 
              className="h-12 w-full"
              onClick={() => navigate("/profile")}
            >
              <User className="h-4 w-4 mr-2" />
              View Profile
            </Button>
          </motion.div>
        </div>
      </motion.div>
    </MainLayout>
  );
};

export default Dashboard;
