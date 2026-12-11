'use client';

import { useState } from 'react';
import { LiveDashboard } from './components/dashboard/LiveDashboard';
import { HistoryDashboard } from './components/dashboard/HistoryDashboard';
import { AlertDashboard } from './components/dashboard/AlertDashboard';
import { Settings, Activity, History, Bell, ChevronLeft, ChevronRight, Zap, Radio, Wifi, Download } from 'lucide-react';

type Tab = 'live' | 'history' | 'alerts';

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: 'live', label: 'Live Telemetry', icon: <Activity className="w-5 h-5" /> },
  { id: 'history', label: 'Analytics & ML', icon: <History className="w-5 h-5" /> },
  { id: 'alerts', label: 'Alert Center', icon: <Bell className="w-5 h-5" /> },
];

export function App() {
  const [activeTab, setActiveTab] = useState<Tab>('live');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <div className="min-h-screen bg-zinc-950">
      {/* Background gradient orbs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] rounded-full bg-yellow-500/10 blur-3xl animate-float" />
        <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] rounded-full bg-amber-500/10 blur-3xl animate-float" style={{ animationDelay: '-3s' }} />
        <div className="absolute top-1/2 left-1/2 w-[300px] h-[300px] rounded-full bg-red-500/5 blur-3xl animate-float" style={{ animationDelay: '-1.5s' }} />
      </div>

      <div className="relative flex min-h-screen">
        {/* Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 transition-all duration-300 ease-in-out bg-zinc-950/80 backdrop-blur-xl border-r border-zinc-800 flex flex-col ${
            sidebarCollapsed ? 'w-20' : 'w-72'
          }`}
          aria-label="Main navigation"
        >
          <div className="flex flex-col h-full">
            {/* Brand */}
            <div className={`flex items-center gap-3 p-5 border-b border-zinc-800 ${sidebarCollapsed ? 'justify-center' : ''}`}>
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-yellow-500 to-amber-600 flex items-center justify-center shadow-lg shadow-yellow-500/25 shrink-0">
                <Zap className="w-5 h-5 text-zinc-950" aria-hidden="true" />
              </div>
              {!sidebarCollapsed && (
                <div className="overflow-hidden">
                  <h1 className="font-display font-bold text-xl text-white">Predictive</h1>
                  <p className="text-[0.6875rem] text-zinc-500 font-medium uppercase tracking-wider">Maintenance</p>
                </div>
              )}
            </div>

            {/* Monitored Asset */}
            {!sidebarCollapsed && (
              <div className="p-5 border-b border-zinc-800">
                <p className="metric-label text-zinc-500 mb-2">MONITORED ASSET</p>
                <div className="glass-card p-4">
                  <div className="flex items-center gap-3">
                    <Radio className="w-8 h-8 text-yellow-400" aria-hidden="true" />
                    <div className="flex-1 min-w-0">
                      <p className="font-mono font-semibold text-white">MOTOR-IND-01</p>
                      <p className="text-[0.75rem] text-zinc-500">3-Phase Induction Motor</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Navigation */}
            <nav className="flex-1 p-4 space-y-1.5" aria-label="Dashboard sections">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 w-full ${
                    activeTab === tab.id
                      ? 'bg-yellow-500/10 border border-yellow-500/30 text-white'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-800/50'
                  } ${sidebarCollapsed ? 'justify-center' : ''}`}
                  aria-current={activeTab === tab.id ? 'page' : undefined}
                  title={sidebarCollapsed ? tab.label : undefined}
                >
                  <span className="shrink-0" aria-hidden="true">{tab.icon}</span>
                  {!sidebarCollapsed && <span className="font-medium">{tab.label}</span>}
                </button>
              ))}
            </nav>

            {/* Sidebar Footer - Controls */}
            <div className={`p-4 border-t border-zinc-800 space-y-4 ${sidebarCollapsed ? 'hidden' : ''}`}>
              <div>
                <label htmlFor="modeSelect" className="metric-label text-zinc-500 block mb-2">
                  TELEMETRY SOURCE
                </label>
                <select
                  id="modeSelect"
                  className="input-select"
                  defaultValue="SIMULATION"
                >
                  <option value="SIMULATION">Simulation (Synthetic)</option>
                  <option value="ESP32">ESP32 Hardware</option>
                </select>
              </div>

              <div className="flex items-center gap-3 px-3 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl">
                <div
                  className={`w-2 h-2 rounded-full animate-pulse-slow ${
                    activeTab === 'live' ? 'bg-emerald-400' : 'bg-blue-400'
                  }`}
                />
                <span className="font-mono text-xs text-zinc-300">LIVE</span>
              </div>

              <a
                href="/api/export/csv"
                download
                className="btn-secondary w-full justify-center"
              >
                <Download className="w-4 h-4" />
                Export CSV Report
              </a>
            </div>

            {/* Collapse Toggle */}
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className={`absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-700 transition-colors ${
                sidebarCollapsed ? 'rotate-180' : ''
              }`}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!sidebarCollapsed}
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main
          className={`flex-1 transition-all duration-300 ease-in-out ${sidebarCollapsed ? 'ml-20' : 'ml-72'}`}
        >
          <div className="p-6 lg:p-8 xl:p-10">
            {activeTab === 'live' && <LiveDashboard />}
            {activeTab === 'history' && <HistoryDashboard />}
            {activeTab === 'alerts' && <AlertDashboard />}
          </div>
        </main>
      </div>
    </div>
  );
}