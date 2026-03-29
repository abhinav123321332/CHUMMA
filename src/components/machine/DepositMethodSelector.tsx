import { useState, useRef, useEffect, useCallback } from "react";
import { Camera, Upload, Loader2, CheckCircle2, ImagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { useSessionStore } from "@/stores/sessionStore";
import { useUserStore } from "@/stores/userStore";
import { recordDeposit } from "@/services/depositService";
import { calculatePoints } from "@/utils/points";
import { mqttService, MqttMessage } from "@/services/mqttService";
import { triggerDepositFeedback, FeedbackSettings } from "@/services/feedbackService";
import { fetchFeedbackSettings } from "@/services/settingsService";

interface DepositMethodSelectorProps {
  esp32Enabled: boolean;
  imageUploadEnabled: boolean;
  machineName: string;
  flaskServerUrl: string;
  isMqttConnected?: boolean;
}

interface ClassificationResult {
  material: "plastic" | "metal";
  confidence: number;
}

const DepositMethodSelector = ({
  esp32Enabled,
  imageUploadEnabled,
  machineName,
  flaskServerUrl,
  isMqttConnected = false,
}: DepositMethodSelectorProps) => {
  const [isCapturing, setIsCapturing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isCameraCapturing, setIsCameraCapturing] = useState(false);
  const [lastResult, setLastResult] = useState<{
    material: "plastic" | "metal";
    points: number;
    confidence?: number;
  } | null>(null);
  const [captureTimeout, setCaptureTimeout] = useState<NodeJS.Timeout | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const { addDeposit, depositCount, maxDeposits } = useSessionStore();
  const { user } = useUserStore();
  const [feedbackSettings, setFeedbackSettings] = useState<FeedbackSettings>({
    sound_enabled: true,
    haptic_enabled: true,
    sound_volume: 70,
  });

  const isSessionComplete = depositCount >= maxDeposits;

  // Load feedback settings on mount
  useEffect(() => {
    fetchFeedbackSettings().then(setFeedbackSettings);
  }, []);

  // Send image to Flask server for YOLO classification via HTTP
  const classifyImageHTTP = async (file: File): Promise<ClassificationResult> => {
    if (!flaskServerUrl) {
      throw new Error("Flask server URL not configured. Please check Deposit Settings.");
    }

    // Clean URL - remove trailing slash if present
    const baseUrl = flaskServerUrl.replace(/\/+$/, '');
    const uploadUrl = `${baseUrl}/api/upload`;
    
    console.log('[DepositMethodSelector] Sending image to Flask server:', uploadUrl);

    const formData = new FormData();
    formData.append("image", file);
    formData.append("machineName", machineName);

    try {
      const response = await fetch(uploadUrl, {
        method: "POST",
        mode: "cors", // Explicitly request CORS
        body: formData,
        // Don't set Content-Type header - browser sets it automatically with boundary for FormData
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('[DepositMethodSelector] Server error:', response.status, errorText);
        throw new Error(`Server error (${response.status}): ${errorText || 'Unknown error'}`);
      }

      const result = await response.json();
      console.log('[DepositMethodSelector] Classification result:', result);
      
      // Backend returns { label, confidence }
      const label = result.label?.toLowerCase();
      const confidence = result.confidence || 0;

      if (!label || !["plastic", "metal"].includes(label)) {
        throw new Error(`Unknown material detected: ${label || "none"}`);
      }

      return {
        material: label as "plastic" | "metal",
        confidence: confidence,
      };
    } catch (error) {
      // Check if it's a CORS error
      if (error instanceof TypeError && error.message.includes('Failed to fetch')) {
        console.error('[DepositMethodSelector] CORS or network error:', error);
        throw new Error(
          `Cannot connect to Flask server at ${baseUrl}. ` +
          `Ensure the server is running and CORS is enabled (flask-cors).`
        );
      }
      throw error;
    }
  };

  const handleDeposit = async (material: "plastic" | "metal", confidence?: number) => {
    if (!user?.id) {
      toast.error("User not authenticated");
      return;
    }

    const points = calculatePoints(material);
    const currentSession = useSessionStore.getState().currentSession;
    
    // Add to session store
    addDeposit({
      id: crypto.randomUUID(),
      material,
      points,
      timestamp: new Date().toISOString(),
    });

    // Record in database
    await recordDeposit(user.id, material);

    // Trigger sound and haptic feedback
    triggerDepositFeedback(feedbackSettings);

    // Publish MQTT deposit notification for Camera/Upload deposits
    const prefix = 'greenark';
    const depositNotifyTopic = material === 'metal' 
      ? `${prefix}/${machineName}/metal_deposited`
      : `${prefix}/${machineName}/plastic_deposited`;
    
    const notificationPayload = {
      type: 'deposit_notification',
      material: material,
      points: points,
      userId: user.id,
      sessionId: currentSession?.id,
      timestamp: new Date().toISOString(),
    };
    
    console.log(`[DepositMethodSelector] Publishing deposit notification to ${depositNotifyTopic}`);
    
    // Publish with retain:true and qos:1 for reliable delivery
    mqttService.publish(depositNotifyTopic, notificationPayload, {
      qos: 1,
      retain: true
    });
    console.log(`[DepositMethodSelector] ✅ Published to ${depositNotifyTopic} with retain:true`);

    setLastResult({ material, points, confidence });
    const confidenceText = confidence ? ` (${(confidence * 100).toFixed(1)}% confidence)` : "";
    toast.success(`${material === "plastic" ? "🧴" : "🥫"} +${points} points!`, {
      description: `${material.charAt(0).toUpperCase() + material.slice(1)} detected${confidenceText}`,
    });

    // Clear result after 3 seconds
    setTimeout(() => setLastResult(null), 3000);
  };

  // Handle incoming MQTT deposit messages (from ESP32 classification results)
  // This handler is added as an ADDITIONAL handler to the existing session handler
  const handleMqttDeposit = useCallback(async (message: MqttMessage) => {
    // VALIDATION: Only process deposit messages with valid material
    if (message.type !== 'deposit') return;
    
    const material = (message as any).material;
    if (!material || !['plastic', 'metal'].includes(material)) {
      console.warn('[DepositMethodSelector] Ignoring invalid deposit message:', message);
      return;
    }
    
    if (isCapturing) {
      // Clear the timeout since we received a response
      if (captureTimeout) {
        clearTimeout(captureTimeout);
        setCaptureTimeout(null);
      }
      
      setIsCapturing(false);
      
      // Just show the result - the main useMqtt handler records the deposit
      const confidence = (message as any).confidence;
      const points = calculatePoints(material);
      
      setLastResult({ material, points, confidence });
      // Clear result after 3 seconds
      setTimeout(() => setLastResult(null), 3000);
    }
  }, [isCapturing, captureTimeout]);

  // Track the handler reference for proper cleanup
  const mqttHandlerRef = useRef<((message: MqttMessage) => void) | null>(null);

  // Cleanup subscription when capture ends (success or timeout)
  useEffect(() => {
    if (!isCapturing && mqttHandlerRef.current) {
      const depositTopic = `greenark/${machineName}/deposits`;
      mqttService.unsubscribe(depositTopic, mqttHandlerRef.current);
      mqttHandlerRef.current = null;
    }
  }, [isCapturing, machineName]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (captureTimeout) {
        clearTimeout(captureTimeout);
      }
    };
  }, [captureTimeout]);

  const handleESP32Capture = async () => {
    if (isSessionComplete) {
      toast.error("Session complete", { description: "Maximum deposits reached" });
      return;
    }

    if (!isMqttConnected) {
      toast.error("MQTT not connected", { 
        description: "Please start a session first to connect to the machine" 
      });
      return;
    }

    const depositTopic = `greenark/${machineName}/deposits`;
    const controlTopic = `greenark/${machineName}/control`;

    // Subscribe FIRST before sending capture command to avoid race condition
    mqttHandlerRef.current = handleMqttDeposit;
    mqttService.subscribe(depositTopic, mqttHandlerRef.current);

    setIsCapturing(true);
    try {
      // Publish capture command to ESP32 via MQTT
      mqttService.publish(controlTopic, {
        type: 'capture',
        command: 'capture_image',
        timestamp: new Date().toISOString(),
        requestId: crypto.randomUUID(),
      });
      
      toast.info("Capture command sent to ESP32-CAM...", { duration: 3000 });
      
      // Set a timeout in case ESP32 doesn't respond
      const timeout = setTimeout(() => {
        setIsCapturing(false);
        // Cleanup subscription on timeout
        if (mqttHandlerRef.current) {
          mqttService.unsubscribe(depositTopic, mqttHandlerRef.current);
          mqttHandlerRef.current = null;
        }
        toast.error("Capture timeout", { 
          description: "No response from ESP32-CAM. Please try again." 
        });
      }, 15000); // 15 second timeout
      
      setCaptureTimeout(timeout);
    } catch (error) {
      console.error("ESP32 capture error:", error);
      // Cleanup subscription on error
      if (mqttHandlerRef.current) {
        mqttService.unsubscribe(depositTopic, mqttHandlerRef.current);
        mqttHandlerRef.current = null;
      }
      toast.error("Capture failed", { description: "Please try again" });
      setIsCapturing(false);
    }
  };

  // Handle file upload from gallery
  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (isSessionComplete) {
      toast.error("Session complete", { description: "Maximum deposits reached" });
      return;
    }

    if (!file.type.startsWith("image/")) {
      toast.error("Invalid file", { description: "Please upload an image" });
      return;
    }

    // Create object URL for image preview
    const imageUrl = URL.createObjectURL(file);
    useSessionStore.getState().setProcessingImage(imageUrl);
    useSessionStore.getState().setIsProcessing(true);

    setIsUploading(true);
    try {
      const result = await classifyImageHTTP(file);
      await handleDeposit(result.material, result.confidence);
    } catch (error) {
      console.error("Image classification error:", error);
      const errorMessage = error instanceof Error ? error.message : "Please try again";
      toast.error("Classification failed", { description: errorMessage });
    } finally {
      // Clear processing state and revoke URL to prevent memory leaks
      useSessionStore.getState().setProcessingImage(null);
      useSessionStore.getState().setIsProcessing(false);
      URL.revokeObjectURL(imageUrl);
      
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  // Handle camera capture (device camera → HTTP upload)
  const handleCameraCapture = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (isSessionComplete) {
      toast.error("Session complete", { description: "Maximum deposits reached" });
      return;
    }

    // Create object URL for image preview
    const imageUrl = URL.createObjectURL(file);
    useSessionStore.getState().setProcessingImage(imageUrl);
    useSessionStore.getState().setIsProcessing(true);

    setIsCameraCapturing(true);
    try {
      const result = await classifyImageHTTP(file);
      await handleDeposit(result.material, result.confidence);
    } catch (error) {
      console.error("Camera capture classification error:", error);
      const errorMessage = error instanceof Error ? error.message : "Please try again";
      toast.error("Classification failed", { description: errorMessage });
    } finally {
      // Clear processing state and revoke URL to prevent memory leaks
      useSessionStore.getState().setProcessingImage(null);
      useSessionStore.getState().setIsProcessing(false);
      URL.revokeObjectURL(imageUrl);
      
      setIsCameraCapturing(false);
      if (cameraInputRef.current) {
        cameraInputRef.current.value = "";
      }
    }
  };

  if (!esp32Enabled && !imageUploadEnabled) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Manual Deposit</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {lastResult && (
          <div className="p-3 rounded-lg bg-success/10 border border-success/20 flex items-center gap-3 animate-fade-in">
            <CheckCircle2 className="h-5 w-5 text-success" />
            <div>
              <p className="font-medium text-success">
                {lastResult.material === "plastic" ? "🧴" : "🥫"} +{lastResult.points} points
              </p>
              <p className="text-xs text-muted-foreground">
                {lastResult.material.charAt(0).toUpperCase() + lastResult.material.slice(1)} detected
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          {/* ESP32 MQTT Capture */}
          {esp32Enabled && (
            <Button
              variant="outline"
              className="h-auto py-4 flex-col gap-2"
              onClick={handleESP32Capture}
              disabled={isCapturing || isUploading || isCameraCapturing || isSessionComplete}
            >
              {isCapturing ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : (
                <Camera className="h-6 w-6" />
              )}
              <span className="text-xs">
                {isCapturing ? "Capturing..." : "ESP32 Capture"}
              </span>
            </Button>
          )}

          {/* Device Camera → HTTP Upload */}
          {imageUploadEnabled && (
            <>
              <Button
                variant="outline"
                className="h-auto py-4 flex-col gap-2"
                onClick={() => cameraInputRef.current?.click()}
                disabled={isCapturing || isUploading || isCameraCapturing || isSessionComplete}
              >
                {isCameraCapturing ? (
                  <Loader2 className="h-6 w-6 animate-spin" />
                ) : (
                  <ImagePlus className="h-6 w-6" />
                )}
                <span className="text-xs">
                  {isCameraCapturing ? "Analyzing..." : "Camera"}
                </span>
              </Button>
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handleCameraCapture}
              />
            </>
          )}

          {/* File Upload → HTTP */}
          {imageUploadEnabled && (
            <>
              <Button
                variant="outline"
                className="h-auto py-4 flex-col gap-2"
                onClick={() => fileInputRef.current?.click()}
                disabled={isCapturing || isUploading || isCameraCapturing || isSessionComplete}
              >
                {isUploading ? (
                  <Loader2 className="h-6 w-6 animate-spin" />
                ) : (
                  <Upload className="h-6 w-6" />
                )}
                <span className="text-xs">
                  {isUploading ? "Analyzing..." : "Upload"}
                </span>
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageUpload}
              />
            </>
          )}
        </div>

        <p className="text-xs text-muted-foreground text-center">
          {esp32Enabled && imageUploadEnabled
            ? "Use ESP32, device camera, or upload an image"
            : esp32Enabled
            ? "Capture from ESP32-CAM to classify"
            : "Use camera or upload an image to classify"}
        </p>
      </CardContent>
    </Card>
  );
};

export default DepositMethodSelector;
