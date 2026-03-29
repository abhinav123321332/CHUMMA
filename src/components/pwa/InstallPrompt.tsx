import { X, Download, Share, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePWAInstall } from "@/hooks/usePWAInstall";
import { useState, useEffect } from "react";

const InstallPrompt = () => {
  const { isInstallable, isInstalled, isIOS, isStandalone, canPrompt, promptInstall } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);
  const [showIOSInstructions, setShowIOSInstructions] = useState(false);

  // Don't show if already installed, dismissed, or in standalone mode
  useEffect(() => {
    const wasDismissed = localStorage.getItem("pwa-install-dismissed");
    if (wasDismissed) {
      const dismissedTime = parseInt(wasDismissed, 10);
      // Show again after 7 days
      if (Date.now() - dismissedTime < 7 * 24 * 60 * 60 * 1000) {
        setDismissed(true);
      }
    }
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    localStorage.setItem("pwa-install-dismissed", Date.now().toString());
  };

  const handleInstall = async () => {
    if (isIOS) {
      setShowIOSInstructions(true);
    } else if (canPrompt) {
      await promptInstall();
    }
  };

  if (isInstalled || isStandalone || dismissed) return null;
  if (!isInstallable && !isIOS) return null;

  return (
    <>
      {/* Install Banner */}
      <div className="fixed bottom-0 left-0 right-0 z-50 p-4 bg-background border-t border-border shadow-lg safe-area-inset animate-slide-up">
        <div className="container max-w-lg mx-auto">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <Download className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-foreground">Install GreenArk</h3>
              <p className="text-sm text-muted-foreground mt-0.5">
                Add to home screen for quick access and offline features
              </p>
            </div>
            <button
              onClick={handleDismiss}
              className="flex-shrink-0 p-1 rounded-full hover:bg-muted transition-colors touch-target"
              aria-label="Dismiss"
            >
              <X className="h-5 w-5 text-muted-foreground" />
            </button>
          </div>
          <div className="mt-3 flex gap-2">
            <Button onClick={handleInstall} className="flex-1 touch-target">
              {isIOS ? "How to Install" : "Install App"}
            </Button>
            <Button variant="outline" onClick={handleDismiss} className="touch-target">
              Not Now
            </Button>
          </div>
        </div>
      </div>

      {/* iOS Instructions Modal */}
      {showIOSInstructions && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-background rounded-t-2xl p-6 animate-slide-up safe-area-inset">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Install on iOS</h3>
              <button
                onClick={() => setShowIOSInstructions(false)}
                className="p-2 rounded-full hover:bg-muted transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold text-primary">
                  1
                </div>
                <div className="flex-1">
                  <p className="font-medium">Tap the Share button</p>
                  <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                    Look for the <Share className="h-4 w-4" /> icon in Safari
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold text-primary">
                  2
                </div>
                <div className="flex-1">
                  <p className="font-medium">Scroll and tap "Add to Home Screen"</p>
                  <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                    Look for the <Plus className="h-4 w-4" /> icon
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold text-primary">
                  3
                </div>
                <div className="flex-1">
                  <p className="font-medium">Tap "Add"</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    GreenArk will appear on your home screen
                  </p>
                </div>
              </div>
            </div>
            <Button
              onClick={() => setShowIOSInstructions(false)}
              className="w-full mt-6 touch-target"
            >
              Got it
            </Button>
          </div>
        </div>
      )}
    </>
  );
};

export default InstallPrompt;
