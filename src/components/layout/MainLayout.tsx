import { ReactNode } from "react";
import Header from "./Header";
import Footer from "./Footer";
import BottomNav from "./BottomNav";

interface MainLayoutProps {
  children: ReactNode;
  showFooter?: boolean;
  showBottomNav?: boolean;
}

const MainLayout = ({ children, showFooter = true, showBottomNav = false }: MainLayoutProps) => {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className={`flex-1 ${showBottomNav ? "pb-16" : ""}`}>{children}</main>
      {showFooter && !showBottomNav && <Footer />}
      {showBottomNav && <BottomNav />}
    </div>
  );
};

export default MainLayout;
