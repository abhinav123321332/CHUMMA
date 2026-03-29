import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RefreshCw, Circle } from 'lucide-react';
import { getAvailableSlots } from '@/services/slotService';

interface SlotStatusProps {
  machineName: string;
}

export const SlotStatus = ({ machineName }: SlotStatusProps) => {
  const [availableSlots, setAvailableSlots] = useState<number[]>([]);
  const [totalSlots, setTotalSlots] = useState(5);
  const [isLoading, setIsLoading] = useState(false);

  const loadSlotStatus = async () => {
    setIsLoading(true);
    const result = await getAvailableSlots(machineName);
    
    if (result.success) {
      setAvailableSlots(result.available_slots || []);
      setTotalSlots(result.total_slots || 5);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    loadSlotStatus();
    const interval = setInterval(loadSlotStatus, 5000); // Refresh every 5 seconds
    return () => clearInterval(interval);
  }, [machineName]);

  const getSlotStatus = (slotNumber: number) => {
    return availableSlots.includes(slotNumber) ? 'free' : 'occupied';
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Slot Status</CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={loadSlotStatus}
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: totalSlots }, (_, i) => i + 1).map((slotNum) => {
            const status = getSlotStatus(slotNum);
            return (
              <div
                key={slotNum}
                className={`
                  aspect-square rounded-lg border-2 flex flex-col items-center justify-center
                  ${status === 'free' 
                    ? 'bg-green-50 border-green-500 dark:bg-green-950/20' 
                    : 'bg-gray-100 border-gray-300 dark:bg-gray-800'}
                `}
              >
                <Circle
                  className={`h-3 w-3 mb-1 ${
                    status === 'free' ? 'fill-green-500 text-green-500' : 'fill-gray-400 text-gray-400'
                  }`}
                />
                <p className="text-xs font-medium">{slotNum}</p>
              </div>
            );
          })}
        </div>
        
        <div className="flex items-center justify-between mt-4 text-xs">
          <div className="flex items-center gap-2">
            <Circle className="h-3 w-3 fill-green-500 text-green-500" />
            <span className="text-muted-foreground">Available: {availableSlots.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <Circle className="h-3 w-3 fill-gray-400 text-gray-400" />
            <span className="text-muted-foreground">In Use: {totalSlots - availableSlots.length}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
