import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { 
  ArrowLeft, 
  Activity,
  Play,
  Square,
  Clock,
  User,
  Recycle,
  StopCircle,
  RefreshCw,
  AlertTriangle
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { useSessionStore } from "@/stores/sessionStore";
import { 
  fetchActiveSessions, 
  forceStopSession, 
  subscribeToActiveSessions,
  ActiveSession 
} from "@/services/sessionLockService";
import { toast } from "sonner";

const MachineSessions = () => {
  const navigate = useNavigate();
  const { machineStatus, machineName } = useSessionStore();
  
  const [activeSessions, setActiveSessions] = useState<ActiveSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isForceStoppingId, setIsForceStoppingId] = useState<string | null>(null);

  // Load active sessions
  const loadSessions = async () => {
    setIsLoading(true);
    const sessions = await fetchActiveSessions();
    setActiveSessions(sessions);
    setIsLoading(false);
  };

  useEffect(() => {
    loadSessions();
    
    // Subscribe to realtime changes
    const unsubscribe = subscribeToActiveSessions((sessions) => {
      setActiveSessions(sessions);
    });

    return unsubscribe;
  }, []);

  const formatDuration = (startTime: string) => {
    const start = new Date(startTime);
    const now = new Date();
    const diffMs = now.getTime() - start.getTime();
    const minutes = Math.floor(diffMs / 60000);
    const seconds = Math.floor((diffMs % 60000) / 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const formatTimeAgo = (timestamp: string) => {
    const time = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - time.getTime();
    const seconds = Math.floor(diffMs / 1000);
    
    if (seconds < 60) return `${seconds}s ago`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    return `${Math.floor(seconds / 3600)}h ago`;
  };

  const handleForceStop = async (session: ActiveSession) => {
    setIsForceStoppingId(session.session_id);
    
    const result = await forceStopSession(session.session_id);
    
    if (result.success) {
      toast.success('Session force stopped', {
        description: `${session.user_name || session.user_email}'s session was terminated.`,
      });
      // Reload sessions immediately after successful stop
      await loadSessions();
    } else {
      toast.error('Failed to stop session', {
        description: result.error || 'Please try again',
      });
    }
    
    setIsForceStoppingId(null);
  };

  return (
    <MainLayout>
      <div className="container px-4 py-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => navigate("/admin")}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-2xl font-display font-bold text-foreground">
                Machine Sessions
              </h1>
              <p className="text-muted-foreground">
                Monitor and control active recycling sessions
              </p>
            </div>
          </div>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={loadSessions}
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        {/* Session Lock Info */}
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <Activity className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-foreground">Single-User Session Lock</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Only one user can use a machine at a time. Sessions automatically timeout after 1 minute of inactivity.
                  Admins can force-stop any session to free up the machine.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Current Machine Status */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Activity className="h-5 w-5 text-primary" />
              Current Machine
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-foreground">
                  {machineName || "No machine connected"}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <Badge 
                    variant={machineStatus === 'available' ? 'default' : 'secondary'}
                    className={
                      machineStatus === 'available' 
                        ? 'bg-success' 
                        : machineStatus === 'in_use' 
                          ? 'bg-accent' 
                          : ''
                    }
                  >
                    {machineStatus === 'available' && 'Available'}
                    {machineStatus === 'in_use' && 'In Use'}
                    {machineStatus === 'offline' && 'Offline'}
                    {machineStatus === 'error' && 'Error'}
                  </Badge>
                </div>
              </div>
              <Button
                variant="outline"
                onClick={() => navigate("/machine")}
              >
                Go to Machine
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Active Sessions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center justify-between">
              <span>Active Sessions</span>
              <Badge variant="outline" className="font-normal">
                {activeSessions.length} active
              </Badge>
            </CardTitle>
            <CardDescription>
              Real-time view of ongoing recycling sessions
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8">
                <RefreshCw className="h-8 w-8 text-muted-foreground mx-auto mb-3 animate-spin" />
                <p className="text-muted-foreground">Loading sessions...</p>
              </div>
            ) : activeSessions.length === 0 ? (
              <div className="text-center py-8">
                <Activity className="h-12 w-12 text-muted-foreground mx-auto mb-3 opacity-50" />
                <p className="text-muted-foreground">No active sessions</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Sessions will appear here when users start recycling
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {activeSessions.map((session) => {
                  const lastActivityMs = new Date().getTime() - new Date(session.last_activity_at).getTime();
                  const isIdle = lastActivityMs > 30000; // 30 seconds
                  
                  return (
                    <div
                      key={session.id}
                      className="p-4 rounded-lg border bg-card"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                            <Recycle className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <p className="font-medium text-foreground">
                              Machine: {session.machine_name}
                            </p>
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <User className="h-3.5 w-3.5" />
                              {session.user_name || session.user_email}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge 
                            variant="default" 
                            className={isIdle ? 'bg-warning' : 'bg-success'}
                          >
                            {isIdle ? (
                              <>
                                <Square className="h-3 w-3 mr-1" />
                                Idle
                              </>
                            ) : (
                              <>
                                <Play className="h-3 w-3 mr-1" />
                                Active
                              </>
                            )}
                          </Badge>
                          
                          {/* Force Stop Button */}
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button 
                                variant="destructive" 
                                size="sm"
                                disabled={isForceStoppingId === session.session_id}
                              >
                                {isForceStoppingId === session.session_id ? (
                                  <RefreshCw className="h-4 w-4 animate-spin" />
                                ) : (
                                  <>
                                    <StopCircle className="h-4 w-4 mr-1" />
                                    Force Stop
                                  </>
                                )}
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle className="flex items-center gap-2">
                                  <AlertTriangle className="h-5 w-5 text-destructive" />
                                  Force Stop Session?
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                  This will immediately terminate {session.user_name || session.user_email}'s recycling session on machine {session.machine_name}. 
                                  The user will be notified and redirected to the dashboard.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => handleForceStop(session)}
                                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                >
                                  Force Stop
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-4 gap-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">Duration</p>
                          <p className="font-medium flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            {formatDuration(session.started_at)}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Deposits</p>
                          <p className="font-medium">{session.deposit_count}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Last Activity</p>
                          <p className={`font-medium ${isIdle ? 'text-warning' : ''}`}>
                            {formatTimeAgo(session.last_activity_at)}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Session ID</p>
                          <p className="font-mono text-xs truncate">{session.session_id.slice(0, 8)}...</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Timeout Info */}
        <Card className="bg-muted/50">
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">
              <strong>Auto-Timeout:</strong> Sessions inactive for more than 1 minute are automatically terminated,
              freeing the machine for other users. Activity is tracked when users make deposits or interact with the session.
            </p>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
};

export default MachineSessions;
