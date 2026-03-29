import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Coins, ArrowRight, Leaf, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import MainLayout from '@/components/layout/MainLayout';
import { useUserStore } from '@/stores/userStore';
import { supabase } from '@/integrations/supabase/client';
import { mqttService } from '@/services/mqttService';
import { fetchMqttConfig } from '@/services/mqttConfigService';
import { toast } from 'sonner';

interface SessionData {
  sessionId: string;
  machineName: string;
  depositCount: number;
  totalPoints: number;
}

const ClaimReward = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useUserStore();
  const [isClaiming, setIsClaiming] = useState(false);
  const [sessionData, setSessionData] = useState<SessionData | null>(null);

  useEffect(() => {
    // Get session data from navigation state
    const state = location.state as SessionData | null;
    if (state) {
      setSessionData(state);
    } else {
      // No session data, redirect to dashboard
      navigate('/dashboard');
    }
  }, [location.state, navigate]);

  const handleClaimReward = async () => {
    if (!user?.id || !sessionData) return;

    setIsClaiming(true);
    try {
      // 1. Fetch current seed_coins
      const { data: profile, error: fetchError } = await supabase
        .from('profiles')
        .select('seed_coins')
        .eq('id', user.id)
        .single();

      if (fetchError) throw fetchError;

      const newSeedCoins = (profile?.seed_coins || 0) + 1;
      
      // 2. Update user's seed_coins in profiles
      const { error: profileUpdateError } = await supabase
        .from('profiles')
        .update({ seed_coins: newSeedCoins })
        .eq('id', user.id);

      if (profileUpdateError) throw profileUpdateError;

      // 3. Record the reward claim
      const { error: claimError } = await supabase
        .from('reward_claims')
        .insert({
          user_id: user.id,
          session_id: sessionData.sessionId,
          machine_name: sessionData.machineName,
          seed_coins_awarded: 1,
          mqtt_published: false, // Will update after MQTT publish
        });

      if (claimError) throw claimError;

      // 4. Publish MQTT message for reward claim (reconnect if needed)
      const mqttConfig = await fetchMqttConfig();
      if (mqttConfig) {
        const rewardTopic = `${mqttConfig.topic_prefix}/${sessionData.machineName}/reward_claimed`;
        const rewardPayload = {
          type: 'seed_coin_claimed',
          userId: user.id,
          userEmail: user.email,
          sessionId: sessionData.sessionId,
          seedCoinsAwarded: 1,
          totalSeedCoins: newSeedCoins,
          timestamp: new Date().toISOString(),
        };

        let mqttConnected = mqttService.getConnectionStatus();

        // Reconnect if MQTT is disconnected
        if (!mqttConnected) {
          try {
            console.log('[ClaimReward] MQTT disconnected, reconnecting...');
            await mqttService.connect({
              brokerUrl: mqttConfig.broker_url,
              backupBrokerUrl: mqttConfig.backup_broker_url || undefined,
              username: mqttConfig.username || undefined,
              password: mqttConfig.password_encrypted || undefined,
              topicPrefix: mqttConfig.topic_prefix || 'greenark',
              keepAliveSeconds: mqttConfig.keep_alive_seconds || 60,
              reconnectIntervalMs: mqttConfig.reconnect_interval_ms || 5000,
              maxReconnectAttempts: 3,
              qosLevel: (mqttConfig.qos_level as 0 | 1 | 2) || 1,
            });
            mqttConnected = mqttService.getConnectionStatus();
            console.log('[ClaimReward] MQTT reconnected:', mqttConnected);
          } catch (mqttError) {
            console.warn('[ClaimReward] Could not reconnect MQTT for reward publish:', mqttError);
          }
        }

        // Only publish if actually connected
        if (mqttConnected) {
          mqttService.publish(rewardTopic, rewardPayload, { qos: 1, retain: false });
          console.log('[ClaimReward] ✅ Published reward_claimed to:', rewardTopic);

          // Update the claim record to mark MQTT as published
          await supabase
            .from('reward_claims')
            .update({ mqtt_published: true })
            .eq('session_id', sessionData.sessionId)
            .eq('user_id', user.id);

          // Disconnect after a delay to ensure message delivery
          setTimeout(() => {
            if (mqttService.getConnectionStatus()) {
              mqttService.disconnect();
            }
          }, 2000);
        } else {
          console.warn('[ClaimReward] MQTT not connected, reward_claimed message not published');
        }
      }

      toast.success('Seed Coin Claimed!', {
        description: `You now have ${newSeedCoins} Seed Coins`,
      });

      // Navigate to dashboard after successful claim
      navigate('/dashboard');
    } catch (error) {
      console.error('Failed to claim reward:', error);
      toast.error('Failed to claim reward', {
        description: error instanceof Error ? error.message : 'Please try again',
      });
    } finally {
      setIsClaiming(false);
    }
  };

  const handleSkip = () => {
    navigate('/dashboard');
  };

  if (!sessionData) {
    return null;
  }

  return (
    <MainLayout>
      <div className="container px-4 py-8 flex items-center justify-center min-h-[80vh]">
        <Card className="max-w-md w-full text-center">
          <CardHeader className="pb-4">
            <div className="mx-auto mb-4 relative">
              <div className="h-24 w-24 rounded-full bg-gradient-to-br from-accent to-primary flex items-center justify-center shadow-lg">
                <Coins className="h-12 w-12 text-accent-foreground" />
              </div>
              <Sparkles className="h-6 w-6 text-accent absolute -top-1 -right-1 animate-pulse" />
            </div>
            <CardTitle className="text-2xl">Session Complete!</CardTitle>
            <CardDescription className="text-base">
              Great job recycling! You've earned a reward.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Session Summary */}
            <div className="bg-muted/50 rounded-lg p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Items Deposited</span>
                <span className="font-medium">{sessionData.depositCount}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Points Earned</span>
                <span className="font-medium text-primary">+{sessionData.totalPoints}</span>
              </div>
            </div>

            {/* Reward Display */}
            <div className="relative overflow-hidden rounded-xl border-2 border-accent/30 bg-gradient-to-br from-accent/10 to-primary/10 p-6">
              <div className="flex items-center justify-center gap-3">
                <div className="h-14 w-14 rounded-full bg-gradient-to-br from-accent to-primary flex items-center justify-center shadow-md">
                  <Leaf className="h-7 w-7 text-accent-foreground" />
                </div>
                <div className="text-left">
                  <p className="text-2xl font-bold text-accent">1 Seed Coin</p>
                  <p className="text-sm text-muted-foreground">Your eco-reward</p>
                </div>
              </div>
              <Sparkles className="h-4 w-4 text-accent/50 absolute top-2 right-3" />
              <Sparkles className="h-3 w-3 text-accent/30 absolute bottom-3 left-4" />
            </div>

            {/* Action Buttons */}
            <div className="space-y-3">
              <Button
                onClick={handleClaimReward}
                disabled={isClaiming}
                className="w-full"
                size="lg"
              >
                {isClaiming ? (
                  'Claiming...'
                ) : (
                  <>
                    Claim Seed Coin
                    <Coins className="h-4 w-4 ml-2" />
                  </>
                )}
              </Button>
              <Button
                onClick={handleSkip}
                variant="ghost"
                className="w-full text-muted-foreground"
                disabled={isClaiming}
              >
                Skip for now
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </div>

            <p className="text-xs text-muted-foreground">
              Seed Coins can be redeemed for eco-friendly rewards
            </p>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
};

export default ClaimReward;
