import { useState, useEffect } from "react";
import { User, Mail, Coins, Recycle, Calendar, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MaterialBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import MainLayout from "@/components/layout/MainLayout";
import { useUserStore } from "@/stores/userStore";
import { formatDate, formatRelativeTime } from "@/utils/date";
import { fetchUserDeposits, clearUserDeposits, Deposit } from "@/services/depositService";
import { toast } from "@/hooks/use-toast";

const Profile = () => {
  const { user } = useUserStore();
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isClearing, setIsClearing] = useState(false);

  const totalDeposits = (user?.plasticDeposits || 0) + (user?.metalDeposits || 0);

  useEffect(() => {
    const loadDeposits = async () => {
      if (!user?.id) return;
      
      setIsLoading(true);
      const data = await fetchUserDeposits(user.id);
      setDeposits(data);
      setIsLoading(false);
    };

    loadDeposits();
  }, [user?.id]);

  const handleClearAll = async () => {
    if (!user?.id) return;

    setIsClearing(true);
    const result = await clearUserDeposits(user.id);
    setIsClearing(false);

    if (result.success) {
      setDeposits([]);
      toast({
        title: "History cleared",
        description: "Your deposit history has been cleared. Your points remain unchanged.",
      });
    } else {
      toast({
        title: "Error",
        description: result.error || "Failed to clear deposit history",
        variant: "destructive",
      });
    }
  };

  return (
    <MainLayout>
      <div className="container px-4 py-6 space-y-6">
        {/* Profile Header */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div className="h-16 w-16 rounded-xl bg-primary/10 flex items-center justify-center">
                <User className="h-8 w-8 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <h1 className="text-xl font-bold text-foreground truncate">
                  {user?.name}
                </h1>
                <div className="flex items-center gap-2 mt-1 text-muted-foreground">
                  <Mail className="h-4 w-4 flex-shrink-0" />
                  <span className="text-sm truncate">{user?.email}</span>
                </div>
                <div className="flex items-center gap-2 mt-1 text-muted-foreground">
                  <Calendar className="h-4 w-4 flex-shrink-0" />
                  <span className="text-sm">
                    Joined {user?.createdAt ? formatDate(user.createdAt) : "Recently"}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Stats Grid */}
        <div className="grid grid-cols-3 gap-3">
          <Card>
            <CardContent className="p-4 text-center">
              <Coins className="h-6 w-6 text-accent mx-auto mb-2" />
              <p className="text-2xl font-bold text-foreground">{user?.totalPoints || 0}</p>
              <p className="text-xs text-muted-foreground">Total Points</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4 text-center">
              <div className="h-6 w-6 mx-auto mb-2 flex items-center justify-center">
                <span className="text-lg">🧴</span>
              </div>
              <p className="text-2xl font-bold text-primary">{user?.plasticDeposits || 0}</p>
              <p className="text-xs text-muted-foreground">Plastic</p>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4 text-center">
              <div className="h-6 w-6 mx-auto mb-2 flex items-center justify-center">
                <span className="text-lg">🥫</span>
              </div>
              <p className="text-2xl font-bold text-secondary">{user?.metalDeposits || 0}</p>
              <p className="text-xs text-muted-foreground">Metal</p>
            </CardContent>
          </Card>
        </div>

        {/* Deposit History */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Recycle className="h-5 w-5 text-primary" />
                  Deposit History
                </CardTitle>
                <span className="text-sm text-muted-foreground">
                  {totalDeposits} total
                </span>
              </div>
              {deposits.length > 0 && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button 
                      variant="outline" 
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      disabled={isClearing}
                    >
                      <Trash2 className="h-4 w-4 mr-1" />
                      Clear All
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Clear deposit history?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will remove all deposit records from your history. 
                        Your total points and deposit counts will remain unchanged.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction 
                        onClick={handleClearAll}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Clear All
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-surface">
                    <div className="flex items-center gap-3">
                      <Skeleton className="h-10 w-10 rounded-lg" />
                      <div>
                        <Skeleton className="h-5 w-16 mb-1" />
                        <Skeleton className="h-3 w-20" />
                      </div>
                    </div>
                    <div className="text-right">
                      <Skeleton className="h-5 w-10 mb-1" />
                      <Skeleton className="h-3 w-8" />
                    </div>
                  </div>
                ))}
              </div>
            ) : deposits.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Recycle className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>No deposits yet</p>
                <p className="text-sm">Start recycling to earn points!</p>
              </div>
            ) : (
              <div className="space-y-3">
                {deposits.map((deposit) => (
                  <div
                    key={deposit.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-surface hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${
                        deposit.material === "plastic" 
                          ? "bg-primary/10" 
                          : "bg-secondary/10"
                      }`}>
                        <span className="text-lg">
                          {deposit.material === "plastic" ? "🧴" : "🥫"}
                        </span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <MaterialBadge material={deposit.material} />
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {formatRelativeTime(deposit.created_at)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-accent">+{deposit.points}</p>
                      <p className="text-xs text-muted-foreground">points</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
};

export default Profile;
