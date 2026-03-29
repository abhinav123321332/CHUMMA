import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { 
  Users, 
  Settings, 
  Activity, 
  Coins,
  Recycle,
  TrendingUp,
  Wifi,
  WifiOff,
  RefreshCw,
  Camera
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import MainLayout from "@/components/layout/MainLayout";
import { useUserStore } from "@/stores/userStore";
import { useAdminStore } from "@/stores/adminStore";
import { fetchAdminStats } from "@/services/adminService";
import { useRealtimeProfiles } from "@/hooks/useRealtimeProfiles";
import { toast } from "sonner";

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { user } = useUserStore();
  const { mqttStatus } = useAdminStore();
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalDeposits: 0,
    totalPoints: 0,
    todayDeposits: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  const loadStats = useCallback(async () => {
    const data = await fetchAdminStats();
    setStats(data);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  // Real-time subscription for profile changes
  useRealtimeProfiles({
    onChange: () => {
      loadStats();
      toast.info("Stats updated", { duration: 2000 });
    },
  });

  const statCards = [
    {
      title: "Total Users",
      value: stats.totalUsers,
      icon: Users,
      color: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      title: "Total Deposits",
      value: stats.totalDeposits,
      icon: Recycle,
      color: "text-secondary",
      bgColor: "bg-secondary/10",
    },
    {
      title: "Total Points Issued",
      value: stats.totalPoints.toLocaleString(),
      icon: Coins,
      color: "text-accent",
      bgColor: "bg-accent/10",
    },
    {
      title: "Today's Deposits",
      value: stats.todayDeposits,
      icon: TrendingUp,
      color: "text-success",
      bgColor: "bg-success/10",
    },
  ];

  const adminSections = [
    {
      title: "User Management",
      description: "View users, manage status, edit points",
      icon: Users,
      href: "/admin/users",
      color: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      title: "MQTT Configuration",
      description: "View broker settings and connection status",
      icon: Settings,
      href: "/admin/mqtt",
      color: "text-secondary",
      bgColor: "bg-secondary/10",
    },
    {
      title: "Machine Sessions",
      description: "Monitor and control active sessions",
      icon: Activity,
      href: "/admin/sessions",
      color: "text-accent",
      bgColor: "bg-accent/10",
    },
    {
      title: "Deposit Settings",
      description: "Configure ESP32 capture and image upload",
      icon: Camera,
      href: "/admin/deposit-settings",
      color: "text-success",
      bgColor: "bg-success/10",
    },
  ];

  return (
    <MainLayout>
      <div className="container px-4 py-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-display font-bold text-foreground">
              Admin Dashboard
            </h1>
            <p className="text-muted-foreground">
              Welcome, {user?.name}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {mqttStatus.isConnected ? (
              <div className="flex items-center gap-1.5 text-success text-sm">
                <Wifi className="h-4 w-4" />
                <span>MQTT Connected</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-muted-foreground text-sm">
                <WifiOff className="h-4 w-4" />
                <span>MQTT Disconnected</span>
              </div>
            )}
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((stat) => (
            <Card key={stat.title} className="hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className={`h-10 w-10 rounded-xl ${stat.bgColor} flex items-center justify-center`}>
                    <stat.icon className={`h-5 w-5 ${stat.color}`} />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">{stat.title}</p>
                    <p className="text-xl font-bold text-foreground">
                      {isLoading ? "..." : stat.value}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Admin Sections */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-foreground">Administration</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {adminSections.map((section) => (
              <Card 
                key={section.title}
                className="cursor-pointer hover:shadow-md transition-all hover:border-primary/50"
                onClick={() => navigate(section.href)}
              >
                <CardContent className="p-5">
                  <div className="flex items-start gap-4">
                    <div className={`h-12 w-12 rounded-xl ${section.bgColor} flex items-center justify-center`}>
                      <section.icon className={`h-6 w-6 ${section.color}`} />
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-foreground">{section.title}</p>
                      <p className="text-sm text-muted-foreground mt-1">
                        {section.description}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button 
              variant="outline" 
              onClick={() => navigate("/admin/users")}
            >
              <Users className="h-4 w-4 mr-2" />
              View All Users
            </Button>
            <Button 
              variant="outline" 
              onClick={() => navigate("/admin/mqtt")}
            >
              <Settings className="h-4 w-4 mr-2" />
              MQTT Settings
            </Button>
            <Button 
              variant="outline" 
              onClick={() => navigate("/dashboard")}
            >
              Back to Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
};

export default AdminDashboard;
