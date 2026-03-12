"use client";

import { useState } from 'react';
import AgentChat from '@/components/AgentChat';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Link from 'next/link';
import { Lead } from '@/mcp/stich-tools';
import { Users, Database, ArrowUpRight, Clock, Loader2, Sparkles } from 'lucide-react';

export default function Dashboard() {
  const [activeLeads, setActiveLeads] = useState<Lead[]>([]);
  const [isHunterLoading, setIsHunterLoading] = useState(false);
  const [isSdrLoading, setIsSdrLoading] = useState(false);

  const handleHunter = async () => {
    setIsHunterLoading(true);
    try {
      await fetch('/api/cron/hunter', { method: 'POST' });
    } catch (error) {
      console.error('Hunter error:', error);
    }
    setIsHunterLoading(false);
  };

  const handleSdr = async () => {
    setIsSdrLoading(true);
    try {
      await fetch('/api/cron/sdr', { method: 'POST' });
    } catch (error) {
      console.error('SDR error:', error);
    }
    setIsSdrLoading(false);
  };

  return (
    <DashboardLayout>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-4rem)]">
        
        {/* Left Column: Agent Interface */}
        <section className="col-span-1 lg:col-span-5 flex flex-col h-full min-h-[600px]">
          <div className="mb-4 flex items-center justify-between">
            <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Nexus Agent
            </h1>
            <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded-full border border-border">v2.1 Stable</span>
          </div>
          <div className="flex-1 w-full bg-card border border-border rounded-xl shadow-sm overflow-hidden">
            <AgentChat onLeadsFound={(leads) => setActiveLeads(leads)} />
          </div>
        </section>

        {/* Right Column: Intelligence Dashboard */}
        <section className="col-span-1 lg:col-span-7 flex flex-col h-full overflow-hidden">
          <div className="mb-4 flex items-center justify-between">
             <h1 className="text-xl font-semibold tracking-tight text-foreground">
              Intelligence Hub
            </h1>
          </div>
          
          {/* Metrics Grid */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            {/* Metric 1 */}
            <div className="bg-card border border-border rounded-xl p-5 relative overflow-hidden transition-all hover:shadow-md">
              <div className="absolute top-0 right-0 p-4 opacity-50"><ArrowUpRight className="h-5 w-5 text-emerald-500" /></div>
              <div className="text-muted-foreground text-sm font-medium mb-1">Hunter Efficiency</div>
              <div className="text-3xl font-bold text-foreground">92%</div>
              <div className="text-xs text-emerald-500 mt-2 font-medium bg-emerald-500/10 inline-block px-1.5 py-0.5 rounded">+4.5% vs last week</div>
            </div>

            {/* Metric 2 */}
            <div className="bg-card border border-border rounded-xl p-5 relative overflow-hidden transition-all hover:shadow-md">
              <div className="absolute top-0 right-0 p-4 opacity-50"><Clock className="h-5 w-5 text-blue-500" /></div>
              <div className="text-muted-foreground text-sm font-medium mb-1">Response Time</div>
              <div className="text-3xl font-bold text-foreground">1.2s</div>
              <div className="text-xs text-blue-500 mt-2 font-medium bg-blue-500/10 inline-block px-1.5 py-0.5 rounded">Optimal Performance</div>
            </div>

            {/* Actions Bar */}
            <div className="col-span-2 flex gap-3">
              <button 
                onClick={handleHunter}
                disabled={isHunterLoading}
                className="flex-1 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium shadow-sm hover:bg-primary/90 hover:shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isHunterLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {isHunterLoading ? 'Hunting Leads...' : 'Activate Hunter Protocol'}
              </button>
              <button 
                onClick={handleSdr}
                disabled={isSdrLoading}
                className="flex-1 py-2.5 bg-secondary text-secondary-foreground border border-border rounded-lg text-sm font-medium hover:bg-secondary/80 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSdrLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Users className="h-4 w-4" />}
                {isSdrLoading ? 'Analyzing...' : 'Run SDR Analysis'}
              </button>
            </div>
          </div>

          {/* Leads Table Container */}
          <div className="flex-1 bg-card border border-border rounded-xl flex flex-col shadow-sm overflow-hidden">
            <div className="p-4 border-b border-border flex justify-between items-center bg-muted/30">
              <h3 className="font-medium text-foreground flex items-center gap-2 text-sm">
                <Database className="h-4 w-4 text-muted-foreground" />
                Active Leads
                <span className="bg-primary/10 text-primary text-xs px-2 py-0.5 rounded-full font-semibold">{activeLeads.length}</span>
              </h3>
              <Link href="/scraper" className="text-xs text-muted-foreground hover:text-primary transition-colors font-medium">View All Results</Link>
            </div>
            
            <div className="flex-1 overflow-y-auto p-0">
              {activeLeads.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-3 py-10">
                  <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
                    <Database className="h-6 w-6 opacity-40" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium text-foreground">No active leads found</p>
                    <p className="text-xs max-w-[200px] mt-1">Command the agent to start a new search sequence.</p>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {activeLeads.map((lead) => (
                    <div key={lead.id} className="group flex items-center justify-between p-4 hover:bg-muted/50 transition-colors cursor-pointer">
                      <div className="flex items-center gap-3">
                        <div className={`h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold ring-1 ring-inset ${
                          lead.score > 80 
                            ? 'bg-emerald-500/10 text-emerald-600 ring-emerald-500/20' 
                            : 'bg-muted text-muted-foreground ring-border'
                        }`}>
                          {lead.score}
                        </div>
                        <div>
                          <div className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">{lead.name}</div>
                          <div className="text-xs text-muted-foreground">{lead.title} <span className="text-border mx-1">|</span> {lead.company}</div>
                        </div>
                      </div>
                       <div className="flex items-center gap-3">
                          <span className={`text-[10px] px-2 py-1 rounded-full font-medium border ${
                           lead.status === 'QUALIFIED' 
                             ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800' 
                             : lead.status === 'CONTACTED'
                               ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-800'
                               : 'bg-zinc-50 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700'
                         }`}>
                          {lead.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}