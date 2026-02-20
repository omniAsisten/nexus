"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import Sidebar from '@/components/Sidebar';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const pathname = usePathname();
  const showBackButton = pathname !== '/';

  return (
    <div className="flex h-screen w-full bg-background text-foreground overflow-hidden font-sans selection:bg-primary/20 selection:text-primary">
      {/* Sidebar - Fixed width */}
      <aside className="shrink-0 z-20">
        <Sidebar />
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 h-full relative overflow-hidden bg-background">
        {/* Top Navigation Bar */}
        {showBackButton && (
          <div className="h-14 border-b border-border/40 flex items-center px-6 bg-background/50 backdrop-blur-sm sticky top-0 z-10">
            <Link 
              href="/" 
              className="inline-flex items-center text-sm text-muted-foreground hover:text-primary transition-colors gap-2 group"
            >
              <div className="h-8 w-8 rounded-full bg-muted/50 flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                <ArrowLeft className="h-4 w-4" />
              </div>
              <span className="font-medium">Volver al Inicio</span>
            </Link>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-border/50 hover:scrollbar-thumb-border/80 transition-colors">
          <div className="mx-auto max-w-7xl h-full flex flex-col">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
