import { Link } from "react-router-dom";
import { Leaf, Recycle, Trophy, Zap, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import MainLayout from "@/components/layout/MainLayout";
import { useUserStore } from "@/stores/userStore";

const Index = () => {
  const { isAuthenticated } = useUserStore();

  return (
    <MainLayout>
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-secondary/5" />
        <div className="container relative py-16 px-4">
          <div className="flex flex-col items-center text-center space-y-6 max-w-2xl mx-auto">
            <div className="h-20 w-20 rounded-2xl bg-primary/10 flex items-center justify-center mb-2">
              <Leaf className="h-10 w-10 text-primary" />
            </div>
            <h1 className="text-4xl md:text-5xl font-display font-bold">
              <span className="text-gradient-primary">GreenArk</span>
            </h1>
            <p className="text-lg text-muted-foreground max-w-md">
              Recycle. Earn. Compete. Make your campus greener one bottle at a time.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-4 w-full sm:w-auto">
              {isAuthenticated ? (
                <Button asChild size="lg" className="w-full sm:w-auto">
                  <Link to="/dashboard">
                    Go to Dashboard
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              ) : (
                <>
                  <Button asChild size="lg" className="w-full sm:w-auto">
                    <Link to="/login">
                      Get Started
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                  <Button variant="outline" size="lg" asChild className="w-full sm:w-auto">
                    <Link to="/login">Sign In</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="container py-16 px-4">
        <h2 className="text-2xl font-display font-bold text-center mb-10">
          How It Works
        </h2>
        <div className="grid gap-6 md:grid-cols-3">
          <Card className="text-center hover:shadow-md transition-shadow">
            <CardHeader className="pb-2">
              <div className="h-14 w-14 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-3">
                <Recycle className="h-7 w-7 text-primary" />
              </div>
              <CardTitle className="text-lg">Easy Recycling</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground text-sm">
                Simply deposit plastic or metal at our machines and earn points instantly.
              </p>
            </CardContent>
          </Card>

          <Card className="text-center hover:shadow-md transition-shadow">
            <CardHeader className="pb-2">
              <div className="h-14 w-14 rounded-xl bg-accent/10 flex items-center justify-center mx-auto mb-3">
                <Zap className="h-7 w-7 text-accent" />
              </div>
              <CardTitle className="text-lg">Earn Rewards</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground text-sm">
                Collect points with every deposit. More recycling means more rewards!
              </p>
            </CardContent>
          </Card>

          <Card className="text-center hover:shadow-md transition-shadow">
            <CardHeader className="pb-2">
              <div className="h-14 w-14 rounded-xl bg-secondary/10 flex items-center justify-center mx-auto mb-3">
                <Trophy className="h-7 w-7 text-secondary" />
              </div>
              <CardTitle className="text-lg">Compete & Win</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground text-sm">
                Climb the leaderboard and become your campus's top recycler!
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* CTA Section */}
      <section className="container px-4 pb-16">
        <Card className="bg-gradient-to-r from-primary/10 to-secondary/10 border-0">
          <CardContent className="p-8 text-center">
            <h3 className="text-xl font-display font-bold mb-2">
              Ready to make a difference?
            </h3>
            <p className="text-muted-foreground mb-6">
              Join hundreds of students recycling on campus
            </p>
            <Button asChild size="lg">
              <Link to="/login">
                Start Recycling Today
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </section>
    </MainLayout>
  );
};

export default Index;
