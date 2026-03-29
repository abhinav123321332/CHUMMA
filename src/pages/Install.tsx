import { Download, Share, Plus, CheckCircle2, Smartphone, Zap, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePWAInstall } from "@/hooks/usePWAInstall";
import MainLayout from "@/components/layout/MainLayout";

const Install = () => {
  const { isInstalled, isIOS, isAndroid, canPrompt, promptInstall } = usePWAInstall();

  const handleInstall = async () => {
    if (canPrompt) {
      await promptInstall();
    }
  };

  const features = [
    {
      icon: Smartphone,
      title: "Native App Feel",
      description: "Feels like a real app on your phone",
    },
    {
      icon: Zap,
      title: "Lightning Fast",
      description: "Loads instantly, even on slow networks",
    },
    {
      icon: WifiOff,
      title: "Works Offline",
      description: "View your data without internet",
    },
  ];

  if (isInstalled) {
    return (
      <MainLayout>
        <div className="container max-w-lg mx-auto px-4 py-12 text-center">
          <div className="w-20 h-20 rounded-full bg-success/10 flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="h-10 w-10 text-success" />
          </div>
          <h1 className="text-2xl font-bold mb-2">Already Installed!</h1>
          <p className="text-muted-foreground">
            GreenArk is already installed on your device. Look for it on your home screen.
          </p>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="container max-w-lg mx-auto px-4 py-8">
        {/* Hero */}
        <div className="text-center mb-8">
          <div className="w-20 h-20 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-6">
            <Download className="h-10 w-10 text-primary" />
          </div>
          <h1 className="text-2xl font-bold mb-2">Install GreenArk</h1>
          <p className="text-muted-foreground">
            Get the full app experience with quick access from your home screen
          </p>
        </div>

        {/* Features */}
        <div className="space-y-3 mb-8">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="flex items-center gap-4 p-4 rounded-xl bg-muted/50"
            >
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                <feature.icon className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h3 className="font-medium">{feature.title}</h3>
                <p className="text-sm text-muted-foreground">{feature.description}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Install Instructions */}
        {isIOS ? (
          <div className="bg-muted/30 rounded-xl p-6 mb-6">
            <h2 className="font-semibold mb-4">How to Install on iOS</h2>
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-sm font-semibold text-primary-foreground flex-shrink-0">
                  1
                </div>
                <div>
                  <p className="font-medium">Tap the Share button</p>
                  <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                    <Share className="h-4 w-4" /> at the bottom of Safari
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-sm font-semibold text-primary-foreground flex-shrink-0">
                  2
                </div>
                <div>
                  <p className="font-medium">Scroll down & tap</p>
                  <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                    <Plus className="h-4 w-4" /> "Add to Home Screen"
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-sm font-semibold text-primary-foreground flex-shrink-0">
                  3
                </div>
                <div>
                  <p className="font-medium">Tap "Add"</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Done! Find GreenArk on your home screen
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : canPrompt ? (
          <Button onClick={handleInstall} size="lg" className="w-full touch-target">
            <Download className="h-5 w-5 mr-2" />
            Install App
          </Button>
        ) : (
          <div className="bg-muted/30 rounded-xl p-6">
            <h2 className="font-semibold mb-4">How to Install on {isAndroid ? "Android" : "Your Device"}</h2>
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-sm font-semibold text-primary-foreground flex-shrink-0">
                  1
                </div>
                <div>
                  <p className="font-medium">Open browser menu</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Tap the three dots (⋮) in your browser
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-sm font-semibold text-primary-foreground flex-shrink-0">
                  2
                </div>
                <div>
                  <p className="font-medium">Select "Install app" or "Add to Home screen"</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-sm font-semibold text-primary-foreground flex-shrink-0">
                  3
                </div>
                <div>
                  <p className="font-medium">Confirm installation</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    GreenArk will be added to your home screen
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </MainLayout>
  );
};

export default Install;
