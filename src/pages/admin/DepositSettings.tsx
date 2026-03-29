import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Camera, Upload, Loader2, Save, Globe, Volume2, Vibrate, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import MainLayout from "@/components/layout/MainLayout";
import {
  fetchDepositMethodSettings,
  updateDepositMethodSettings,
  fetchFeedbackSettings,
  updateFeedbackSettings,
  DepositMethodSettings,
  FeedbackSettings,
} from "@/services/settingsService";
import { testFeedback } from "@/services/feedbackService";
import { toast } from "sonner";

const DepositSettings = () => {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [settings, setSettings] = useState<DepositMethodSettings>({
    esp32_capture_enabled: true,
    image_upload_enabled: true,
    flask_server_url: "http://localhost:5000",
  });
  const [feedbackSettings, setFeedbackSettings] = useState<FeedbackSettings>({
    sound_enabled: true,
    haptic_enabled: true,
    sound_volume: 70,
  });

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setIsLoading(true);
    const [depositData, feedbackData] = await Promise.all([
      fetchDepositMethodSettings(),
      fetchFeedbackSettings(),
    ]);
    setSettings(depositData);
    setFeedbackSettings(feedbackData);
    setIsLoading(false);
  };

  const handleSave = async () => {
    setIsSaving(true);
    const [depositResult, feedbackResult] = await Promise.all([
      updateDepositMethodSettings(settings),
      updateFeedbackSettings(feedbackSettings),
    ]);
    setIsSaving(false);

    if (depositResult.success && feedbackResult.success) {
      toast.success("Settings saved successfully");
    } else {
      const error = depositResult.error || feedbackResult.error;
      toast.error("Failed to save settings", { description: error });
    }
  };

  const handleToggle = (key: keyof DepositMethodSettings) => {
    setSettings((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleFeedbackToggle = (key: keyof Omit<FeedbackSettings, 'sound_volume'>) => {
    setFeedbackSettings((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleVolumeChange = (value: number[]) => {
    setFeedbackSettings((prev) => ({
      ...prev,
      sound_volume: value[0],
    }));
  };

  const handleTestSound = () => {
    testFeedback('sound', feedbackSettings.sound_volume);
    toast.info("Playing test sound");
  };

  const handleTestHaptic = () => {
    testFeedback('haptic');
    toast.info("Testing haptic feedback");
  };

  const handleTestBoth = () => {
    testFeedback('both', feedbackSettings.sound_volume);
    toast.info("Testing sound & haptic");
  };

  return (
    <MainLayout>
      <div className="container px-4 py-6 space-y-6">
        <Button variant="ghost" size="sm" onClick={() => navigate("/admin")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Admin Dashboard
        </Button>

        <div>
          <h1 className="text-2xl font-display font-bold text-foreground">
            Deposit Settings
          </h1>
          <p className="text-muted-foreground">
            Configure deposit methods and feedback options
          </p>
        </div>

        {/* Feedback Settings Card */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Volume2 className="h-5 w-5" />
              Feedback Settings
            </CardTitle>
            <CardDescription>
              Configure sound and haptic feedback when deposits are completed
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                {/* Sound Toggle */}
                <div className="flex items-center justify-between p-4 rounded-lg border">
                  <div className="flex items-center gap-4">
                    <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Volume2 className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <Label htmlFor="sound-toggle" className="text-base font-medium">
                        Sound Feedback
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        Play a sound when deposit is successful
                      </p>
                    </div>
                  </div>
                  <Switch
                    id="sound-toggle"
                    checked={feedbackSettings.sound_enabled}
                    onCheckedChange={() => handleFeedbackToggle("sound_enabled")}
                  />
                </div>

                {/* Volume Slider */}
                {feedbackSettings.sound_enabled && (
                  <div className="px-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-sm">Volume</Label>
                      <span className="text-sm text-muted-foreground">{feedbackSettings.sound_volume}%</span>
                    </div>
                    <Slider
                      value={[feedbackSettings.sound_volume]}
                      onValueChange={handleVolumeChange}
                      min={10}
                      max={100}
                      step={10}
                      className="w-full"
                    />
                  </div>
                )}

                {/* Haptic Toggle */}
                <div className="flex items-center justify-between p-4 rounded-lg border">
                  <div className="flex items-center gap-4">
                    <div className="h-10 w-10 rounded-lg bg-secondary/10 flex items-center justify-center">
                      <Vibrate className="h-5 w-5 text-secondary" />
                    </div>
                    <div>
                      <Label htmlFor="haptic-toggle" className="text-base font-medium">
                        Haptic Feedback
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        Vibrate device when deposit is successful (mobile only)
                      </p>
                    </div>
                  </div>
                  <Switch
                    id="haptic-toggle"
                    checked={feedbackSettings.haptic_enabled}
                    onCheckedChange={() => handleFeedbackToggle("haptic_enabled")}
                  />
                </div>

                {/* Test Buttons */}
                <div className="flex flex-wrap gap-2 pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleTestSound}
                    disabled={!feedbackSettings.sound_enabled}
                  >
                    <Play className="h-4 w-4 mr-2" />
                    Test Sound
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleTestHaptic}
                    disabled={!feedbackSettings.haptic_enabled}
                  >
                    <Vibrate className="h-4 w-4 mr-2" />
                    Test Haptic
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleTestBoth}
                    disabled={!feedbackSettings.sound_enabled && !feedbackSettings.haptic_enabled}
                  >
                    <Play className="h-4 w-4 mr-2" />
                    Test Both
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Deposit Methods Card */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Deposit Methods</CardTitle>
            <CardDescription>
              Enable or disable deposit methods for the Machine page
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between p-4 rounded-lg border">
                  <div className="flex items-center gap-4">
                    <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Camera className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <Label htmlFor="esp32-toggle" className="text-base font-medium">
                        ESP32-CAM Capture
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        Allow users to capture images using ESP32-CAM
                      </p>
                    </div>
                  </div>
                  <Switch
                    id="esp32-toggle"
                    checked={settings.esp32_capture_enabled}
                    onCheckedChange={() => handleToggle("esp32_capture_enabled")}
                  />
                </div>

                <div className="flex items-center justify-between p-4 rounded-lg border">
                  <div className="flex items-center gap-4">
                    <div className="h-10 w-10 rounded-lg bg-secondary/10 flex items-center justify-center">
                      <Upload className="h-5 w-5 text-secondary" />
                    </div>
                    <div>
                      <Label htmlFor="upload-toggle" className="text-base font-medium">
                        Image Upload
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        Allow users to upload images for classification
                      </p>
                    </div>
                  </div>
                  <Switch
                    id="upload-toggle"
                    checked={settings.image_upload_enabled}
                    onCheckedChange={() => handleToggle("image_upload_enabled")}
                  />
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Flask Server Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Globe className="h-5 w-5" />
              <CardTitle className="text-lg">Flask Server Configuration</CardTitle>
            </div>
            <CardDescription>
              Configure the URL for your Flask classification server
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isLoading ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="flask-url">Flask Server URL</Label>
                  <Input
                    id="flask-url"
                    type="url"
                    placeholder="http://localhost:5000"
                    value={settings.flask_server_url}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        flask_server_url: e.target.value,
                      }))
                    }
                  />
                  <p className="text-sm text-muted-foreground">
                    The base URL of your Flask server (without trailing slash)
                  </p>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Save Button */}
        <Button onClick={handleSave} disabled={isSaving || isLoading} className="w-full">
          {isSaving ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="h-4 w-4 mr-2" />
              Save All Settings
            </>
          )}
        </Button>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Note</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              When both methods are disabled, users can only receive deposits through 
              the MQTT connection from the physical RVM machine. The manual deposit 
              section will be hidden from the Machine page.
            </p>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
};

export default DepositSettings;