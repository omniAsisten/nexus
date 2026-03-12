'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutGrid, Users, BarChart3, Settings, Database, Search, Mail, Calendar, Bot } from 'lucide-react';

export default function Sidebar() {
  const pathname = usePathname();

  const isActive = (path: string) => pathname === path;

  return (
    <div className="w-20 border-r border-white/5 flex flex-col items-center py-6 gap-8 bg-black/20 backdrop-blur-xl">
      <Link href="/" className="h-10 w-10 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-xl flex items-center justify-center shadow-[0_0_15px_rgba(6,188,249,0.3)] hover:brightness-110 transition-all">
        <LayoutGrid className="h-5 w-5 text-white" />
      </Link>
      
      <nav className="flex flex-col gap-6">
        <Link href="/scraper">
            <button className={`p-3 rounded-xl transition-all shadow-inner ${isActive('/scraper') ? 'bg-white/10 text-cyan-400' : 'text-zinc-500 hover:text-white hover:bg-white/5'}`}>
                <Search className="h-5 w-5" />
            </button>
        </Link>

        <Link href="/sequences">
            <button className={`p-3 rounded-xl transition-all shadow-inner ${isActive('/sequences') ? 'bg-white/10 text-cyan-400' : 'text-zinc-500 hover:text-white hover:bg-white/5'}`}>
                <Mail className="h-5 w-5" />
            </button>
        </Link>

        <Link href="/calendar">
            <button className={`p-3 rounded-xl transition-all shadow-inner ${isActive('/calendar') ? 'bg-white/10 text-cyan-400' : 'text-zinc-500 hover:text-white hover:bg-white/5'}`}>
                <Calendar className="h-5 w-5" />
            </button>
        </Link>
        
        <Link href="/leads">
            <button className={`p-3 rounded-xl transition-all shadow-inner ${isActive('/leads') ? 'bg-white/10 text-cyan-400' : 'text-zinc-500 hover:text-white hover:bg-white/5'}`}>
                <Database className="h-5 w-5" />
            </button>
        </Link>

        <Link href="/agents">
            <button className={`p-3 rounded-xl transition-all shadow-inner ${isActive('/agents') ? 'bg-white/10 text-cyan-400' : 'text-zinc-500 hover:text-white hover:bg-white/5'}`}>
                <Bot className="h-5 w-5" />
            </button>
        </Link>
        
        <Link href="/analytics">
            <button className={`p-3 rounded-xl transition-all ${isActive('/analytics') ? 'bg-white/10 text-cyan-400' : 'text-zinc-500 hover:text-white hover:bg-white/5'}`}>
                <BarChart3 className="h-5 w-5" />
            </button>
        </Link>
      </nav>
      
      <div className="mt-auto">
        <Link href="/settings">
            <button className={`p-3 rounded-xl transition-all ${isActive('/settings') ? 'bg-white/10 text-cyan-400' : 'text-zinc-500 hover:text-white hover:bg-white/5'}`}>
                <Settings className="h-5 w-5" />
            </button>
        </Link>
      </div>
    </div>
  );
}