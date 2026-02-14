"use client";

import { useState, useEffect } from 'react';
import { stich_search_leads, Lead } from '@/mcp/stich-tools';
import { LayoutGrid, Users, Database, Filter, Search, ChevronLeft, MoreHorizontal, Download, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import Sidebar from '@/components/Sidebar';

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterSource, setFilterSource] = useState<'Todos' | 'LinkedIn' | 'Email'>('Todos');

  useEffect(() => {
    // Simular obtención de todos los leads
    const fetchLeads = async () => {
      setLoading(true);
      // En una app real, esto sería una query específica "get all"
      const results = await stich_search_leads('all', 'all'); 
      setLeads(results);
      setLoading(false);
    };
    fetchLeads();
  }, []);

  const filteredLeads = leads.filter(lead => 
    filterSource === 'Todos' ? true : lead.source === filterSource
  );

  return (
    <div className="flex h-screen bg-[#050505] text-white selection:bg-cyan-500/30">
        {/* Sidebar (Duplicado por ahora, idealmente componente) */}
        {/* Sidebar */}
        <Sidebar />

        {/* Contenido Principal */}
        <div className="flex-1 flex flex-col p-6 overflow-hidden">
            
            {/* Header */}
            <div className="flex justify-between items-center mb-8">
                <div className="flex items-center gap-4">
                    <Link href="/" className="h-8 w-8 rounded-full border border-white/10 flex items-center justify-center hover:bg-white/5 transition-colors">
                        <ChevronLeft className="h-4 w-4 text-zinc-400" />
                    </Link>
                    <div>
                        <h1 className="text-2xl font-light tracking-tight text-white flex items-center gap-2">
                           Inteligencia Cazador <span className="text-zinc-600">/ Leads</span>
                        </h1>
                        <p className="text-xs text-zinc-500 mt-1">Gestiona y califica oportunidades capturadas</p>
                    </div>
                </div>
                
                <div className="flex gap-3">
                    <button className="flex items-center gap-2 px-4 py-2 bg-zinc-900 border border-white/10 rounded-lg text-sm text-zinc-400 hover:text-white transition-colors">
                        <RefreshCw className="h-3.5 w-3.5" />
                        Sincronizar
                    </button>
                    <button className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-cyan-600 to-blue-600 rounded-lg text-sm text-white font-medium hover:brightness-110 transition-all shadow-[0_0_15px_rgba(6,188,249,0.2)]">
                        <Download className="h-3.5 w-3.5" />
                        Exportar
                    </button>
                </div>
            </div>

            {/* Toolbar */}
            <div className="flex justify-between items-center mb-6">
                <div className="relative w-96">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                    <input 
                        type="text" 
                        placeholder="Buscar por nombre, empresa o rol..."
                        className="w-full bg-zinc-900/50 border border-white/5 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white focus:outline-none focus:border-white/20 transition-all"
                    />
                </div>
                
                <div className="flex gap-2">
                    {['Todos', 'LinkedIn', 'Email'].map((src) => (
                        <button 
                            key={src}
                            onClick={() => setFilterSource(src as 'Todos' | 'LinkedIn' | 'Email')}
                            className={`px-4 py-2 rounded-lg text-sm transition-all border ${
                                filterSource === src 
                                    ? 'bg-white/10 border-cyan-500/30 text-cyan-400' 
                                    : 'bg-transparent border-transparent text-zinc-500 hover:text-zinc-300'
                            }`}
                        >
                            {src}
                        </button>
                    ))}
                    <button className="px-4 py-2 rounded-lg text-sm bg-zinc-900 border border-white/5 text-zinc-400 hover:text-white flex items-center gap-2">
                        <Filter className="h-3.5 w-3.5" /> Filtrar
                    </button>
                </div>
            </div>

            {/* Table */}
            <div className="flex-1 bg-zinc-900/30 backdrop-blur-md border border-white/5 rounded-2xl overflow-hidden flex flex-col shadow-2xl relative">
                {loading && (
                    <div className="absolute inset-0 bg-black/50 backdrop-blur-sm z-10 flex items-center justify-center">
                        <div className="flex flex-col items-center gap-3">
                            <div className="h-8 w-8 rounded-full border-2 border-cyan-500/30 border-t-cyan-500 animate-spin" />
                            <span className="text-xs text-zinc-500">Cargando Inteligencia...</span>
                        </div>
                    </div>
                )}

                <div className="overflow-auto scrollbar-thin scrollbar-thumb-white/10">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-white/5 text-zinc-400 font-medium sticky top-0 z-0">
                            <tr>
                                <th className="px-6 py-4 w-12"><input type="checkbox" className="rounded border-white/20 bg-black/20" /></th>
                                <th className="px-6 py-4">Puntaje</th>
                                <th className="px-6 py-4">Nombre y Rol</th>
                                <th className="px-6 py-4">Empresa</th>
                                <th className="px-6 py-4">Fuente</th>
                                <th className="px-6 py-4">Estado</th>
                                <th className="px-6 py-4 text-right">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {filteredLeads.map((lead) => (
                                <tr key={lead.id} className="group hover:bg-white/5 transition-colors">
                                    <td className="px-6 py-4"><input type="checkbox" className="rounded border-white/20 bg-black/20" /></td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className="relative h-10 w-10 flex items-center justify-center">
                                                <svg className="absolute w-full h-full -rotate-90" viewBox="0 0 36 36">
                                                    <path className="text-zinc-800" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" />
                                                    <path className={lead.score > 80 ? "text-cyan-500" : lead.score > 50 ? "text-yellow-500" : "text-zinc-500"} strokeDasharray={`${lead.score}, 100`} d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" />
                                                </svg>
                                                <span className={`text-xs font-bold ${lead.score > 80 ? "text-cyan-400" : "text-white"}`}>{lead.score}</span>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="font-medium text-white group-hover:text-cyan-400 transition-colors">{lead.name}</div>
                                        <div className="text-zinc-500 text-xs">{lead.title}</div>
                                    </td>
                                    <td className="px-6 py-4 text-zinc-400">{lead.company}</td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2 text-zinc-400">
                                            <div className={`h-2 w-2 rounded-full ${lead.source === 'LinkedIn' ? 'bg-blue-500' : 'bg-orange-500'}`} />
                                            {lead.source}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`px-2 py-1 rounded-full text-xs font-medium border ${
                                            lead.status === 'Calificado' 
                                                ? 'bg-green-500/10 border-green-500/20 text-green-400' 
                                                : lead.status === 'Contactado'
                                                ? 'bg-blue-500/10 border-blue-500/20 text-blue-400'
                                                : 'bg-zinc-800 border-zinc-700 text-zinc-400'
                                        }`}>
                                            {lead.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <button className="p-2 hover:bg-white/10 rounded-lg text-zinc-500 hover:text-white transition-all">
                                            <MoreHorizontal className="h-4 w-4" />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>
  );
}
