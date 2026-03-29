import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  Loader2, 
  CheckCircle2, 
  Timer, 
  Package, 
  ArrowRight,
  AlertCircle,
  Zap,
  Clock
} from 'lucide-react';
import { requestSlot, confirmDeposit, checkSlotStatus } from '@/services/slotService';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface QuickDropModeProps {
  machineName: string;
  userId: string;
  sessionId: string;
  onDeposit?: (points: number, material: string) => void;
  className?: string;
}

type DropStatus = 'idle' | 'requesting' | 'assigned' | 'deposited' | 'processing' | 'completed' | 'failed';

export const QuickDropMode = ({ 
  machineName, 
  userId, 
  sessionId, 
  onDeposit,
  className 
}: QuickDropModeProps) => {
  const [status, setStatus] = useState<DropStatus>('idle');
  const [assignedSlot, setAssignedSlot] = useState<number | null>(null);
  const [slotId, setSlotId] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(30);
  const [points, setPoints] = useState(0);
  const [material, setMaterial] = useState('');
  const [confidence, setConfidence] = useState(0);
  const pollingInterval = useRef<NodeJS.Timeout | null>(null);

  // Request slot
  const handleRequestSlot = async () => {
    setStatus('requesting');
    
    const result = await requestSlot(machineName, userId, sessionId);

    if (result.success && result.slot_number && result.slot_id) {
      setAssignedSlot(result.slot_number);
      setSlotId(result.slot_id);
      setStatus('assigned');
      setCountdown(result.timeout_seconds || 30);
      
      toast.success(`Slot ${result.slot_number} assigned!`, {
        description: 'Drop your bottle and press confirm',
        duration: 5000,
      });
    } else {
      setStatus('idle');
      toast.error('No slots available', {
        description: result.error || 'All slots are currently in use. Please try again.',
        duration: 4000,
      });
    }
  };

  // Confirm deposit
  const handleConfirmDeposit = async () => {
    if (!slotId) return;

    setStatus('deposited');
    const result = await confirmDeposit(slotId);

    if (result.success) {
      toast.success('Deposit confirmed!', {
        description: 'Your bottle is being processed. This may take 2-5 minutes.',
        duration: 5000,
      });
      startPolling();
    } else {
      setStatus('assigned');
      toast.error('Failed to confirm deposit', {
        description: result.error || 'Please try again',
      });
    }
  };

  // Start polling for completion
  const startPolling = () => {
    setStatus('processing');
    
    pollingInterval.current = setInterval(async () => {
      if (!slotId) return;

      const statusResult = await checkSlotStatus(slotId);

      if (statusResult.status === 'completed') {
        handleCompletedDeposit(statusResult);
      } else if (statusResult.status === 'failed') {
        handleFailedDeposit(statusResult);
      }
    }, 3000); // Poll every 3 seconds
  };

  // Handle completed deposit
  const handleCompletedDeposit = (statusResult: any) => {
    if (pollingInterval.current) {
      clearInterval(pollingInterval.current);
    }

    setStatus('completed');
    setPoints(statusResult.points || 0);
    setMaterial(statusResult.material || 'unknown');
    setConfidence(statusResult.confidence || 0);

    toast.success(`+${statusResult.points} points!`, {
      description: `${statusResult.material} detected (${Math.round(statusResult.confidence * 100)}% confidence)`,
      duration: 5000,
    });

    if (onDeposit) {
      onDeposit(statusResult.points || 0, statusResult.material || 'unknown');
    }

    // Auto-reset after 5 seconds
    setTimeout(() => {
      resetSlot();
    }, 5000);
  };

  // Handle failed deposit
  const handleFailedDeposit = (statusResult: any) => {
    if (pollingInterval.current) {
      clearInterval(pollingInterval.current);
    }

    setStatus('failed');
    
    toast.error('Deposit validation failed', {
      description: statusResult.error || 'Invalid item detected. Please try again with recyclable materials.',
    });

    setTimeout(() => {
      resetSlot();
    }, 3000);
  };

  // Reset to initial state
  const resetSlot = () => {
    setAssignedSlot(null);
    setSlotId(null);
    setStatus('idle');
    setPoints(0);
    setMaterial('');
    setConfidence(0);
    setCountdown(30);
  };

  // Countdown timer for assigned slot
  useEffect(() => {
    if (status === 'assigned' && countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    } else if (status === 'assigned' && countdown === 0) {
      toast.error('Slot timeout', {
        description: 'Your slot assignment expired. Please request a new slot.',
      });
      resetSlot();
    }
  }, [status, countdown]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pollingInterval.current) {
        clearInterval(pollingInterval.current);
      }
    };
  }, []);

  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardHeader className="bg-gradient-to-r from-primary/10 to-primary/5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            <CardTitle>Quick Drop Mode</CardTitle>
          </div>
          <Badge variant="secondary" className="gap-1">
            <Clock className="h-3 w-3" />
            Institutional
          </Badge>
        </div>
        <CardDescription>
          Fast deposit during breaks • No waiting • Batch processing
        </CardDescription>
      </CardHeader>

      <CardContent className="p-6 space-y-4">
        {/* IDLE STATE */}
        {status === 'idle' && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-4 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200 dark:border-blue-800">
              <Package className="h-5 w-5 text-blue-600" />
              <div className="flex-1">
                <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                  Perfect for institutional breaks
                </p>
                <p className="text-xs text-blue-700 dark:text-blue-300">
                  Deposit in seconds • Get rewards later
                </p>
              </div>
            </div>

            <Button 
              onClick={handleRequestSlot} 
              className="w-full h-12 text-base"
              size="lg"
            >
              Request Slot
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>

            <div className="grid grid-cols-3 gap-2 text-center text-xs text-muted-foreground">
              <div>
                <p className="font-semibold text-foreground">~10s</p>
                <p>Deposit Time</p>
              </div>
              <div>
                <p className="font-semibold text-foreground">2-5min</p>
                <p>Processing</p>
              </div>
              <div>
                <p className="font-semibold text-foreground">Auto</p>
                <p>Rewards</p>
              </div>
            </div>
          </div>
        )}

        {/* REQUESTING STATE */}
        {status === 'requesting' && (
          <div className="flex flex-col items-center justify-center py-8">
            <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
            <p className="text-sm text-muted-foreground">Finding available slot...</p>
          </div>
        )}

        {/* ASSIGNED STATE */}
        {status === 'assigned' && assignedSlot && (
          <div className="space-y-4">
            <div className="text-center p-8 bg-gradient-to-br from-primary/20 to-primary/5 rounded-xl border-2 border-primary/30">
              <p className="text-sm text-muted-foreground mb-2">Go to Slot</p>
              <div className="text-8xl font-bold text-primary mb-2">{assignedSlot}</div>
              
              <div className="flex items-center justify-center gap-2 mb-4">
                <Timer className="h-4 w-4 text-orange-600" />
                <p className="text-sm font-medium text-orange-600">
                  {countdown}s remaining
                </p>
              </div>

              <Progress value={(countdown / 30) * 100} className="h-2 mb-4" />
            </div>

            <div className="space-y-2">
              <p className="text-xs text-center text-muted-foreground">
                1. Walk to assigned slot<br />
                2. Drop your bottle<br />
                3. Press confirm below
              </p>
            </div>

            <Button 
              onClick={handleConfirmDeposit} 
              className="w-full h-12"
              size="lg"
            >
              <CheckCircle2 className="mr-2 h-5 w-5" />
              Confirm Deposit
            </Button>
          </div>
        )}

        {/* DEPOSITED STATE */}
        {status === 'deposited' && (
          <div className="text-center py-8">
            <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
            <p className="font-medium mb-2">Deposit logged!</p>
            <p className="text-sm text-muted-foreground">
              Starting batch processing...
            </p>
          </div>
        )}

        {/* PROCESSING STATE */}
        {status === 'processing' && (
          <div className="text-center py-8">
            <div className="relative mb-4">
              <div className="h-16 w-16 mx-auto">
                <svg className="animate-spin" viewBox="0 0 50 50">
                  <circle
                    className="stroke-primary/20"
                    cx="25"
                    cy="25"
                    r="20"
                    fill="none"
                    strokeWidth="4"
                  />
                  <circle
                    className="stroke-primary"
                    cx="25"
                    cy="25"
                    r="20"
                    fill="none"
                    strokeWidth="4"
                    strokeDasharray="80"
                    strokeDashoffset="60"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>
            <p className="font-medium mb-2">Processing your deposit</p>
            <p className="text-sm text-muted-foreground mb-4">
              AI validation in progress • Please wait
            </p>
            <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" />
              <span>Usually takes 2-5 minutes</span>
            </div>
          </div>
        )}

        {/* COMPLETED STATE */}
        {status === 'completed' && (
          <div className="text-center py-8 bg-green-50 dark:bg-green-950/20 rounded-xl border border-green-200 dark:border-green-800">
            <CheckCircle2 className="h-16 w-16 text-green-600 mx-auto mb-4" />
            <p className="text-3xl font-bold text-green-600 mb-2">+{points} Points</p>
            <p className="text-sm text-green-700 dark:text-green-300 mb-4">
              {material} detected • {Math.round(confidence * 100)}% confidence
            </p>
            <Badge variant="outline" className="border-green-600 text-green-600">
              Deposit Successful
            </Badge>
          </div>
        )}

        {/* FAILED STATE */}
        {status === 'failed' && (
          <div className="text-center py-8 bg-red-50 dark:bg-red-950/20 rounded-xl border border-red-200 dark:border-red-800">
            <AlertCircle className="h-16 w-16 text-red-600 mx-auto mb-4" />
            <p className="text-lg font-bold text-red-600 mb-2">Validation Failed</p>
            <p className="text-sm text-red-700 dark:text-red-300 mb-4">
              Invalid or unrecognizable item
            </p>
            <p className="text-xs text-muted-foreground">
              Please deposit only plastic bottles or metal cans
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
