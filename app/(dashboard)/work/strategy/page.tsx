'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Search, ChevronDown, Download, Settings, Plus, AlertCircle, TrendingUp, TrendingDown } from 'lucide-react';
import { opsStrategyApi, StrategyDashboardItem, StrategyDashboardResponse, StrategyRiskLevel } from '@/lib/ops-strategy-api';

// ============================================================================
// TYPE DEFINITIONS & UTILITIES
// ============================================================================

type TabFilter = 'all' | 'new_intake' | 'scope_issues' | 'capacity_risk' | 'waiting_approval' | 'ready_execution';

interface SummaryCardProps {
  label: string;
  value: number | string;
  subtext: string;
  trend?: 'up' | 'down';
  onClick?: () => void;
}

interface StatusChipProps {
  label: string;
  variant: 'default' | 'success' | 'warning' | 'error' | 'info';
  size?: 'sm' | 'md';
}

interface PriorityDotProps {
  level: 'urgent' | 'high' | 'medium' | 'low';
}

// Color mappings
const STATUS_COLOR_MAP: Record<string, { bg: string; text: string; border: string }> = {
  'in_scope': { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  'partial_scope': { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  'out_of_scope': { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' },
  'extra_budget': { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
  'quota_low': { bg: 'bg-yellow-50', text: 'text-yellow-700', border: 'border-yellow-200' },
  'fit': { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  'near_full': { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  'overloaded': { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' },
  'blocked': { bg: 'bg-slate-50', text: 'text-slate-700', border: 'border-slate-200' },
  'low': { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  'medium': { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  'high': { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
  'critical': { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' },
};

const PRIORITY_COLOR: Record<string, string> = {
  urgent: 'text-red-600',
  high: 'text-orange-600',
  medium: 'text-amber-600',
  low: 'text-slate-400',
};

// ============================================================================
// REUSABLE COMPONENTS
// ============================================================================

const PriorityDot: React.FC<PriorityDotProps> = ({ level }) => {
  const sizeClass = 'w-2.5 h-2.5';
  const colorClass = {
    urgent: 'bg-red-600',
    high: 'bg-orange-600',
    medium: 'bg-amber-600',
    low: 'bg-slate-400',
  }[level];

  return <div className={`${sizeClass} ${colorClass} rounded-full`} />;
};

const StatusChip: React.FC<StatusChipProps> = ({ label, variant, size = 'sm' }) => {
  const colors = {
    default: 'bg-slate-100 text-slate-700',
    success: 'bg-emerald-100 text-emerald-700',
    warning: 'bg-amber-100 text-amber-700',
    error: 'bg-red-100 text-red-700',
    info: 'bg-blue-100 text-blue-700',
  };

  const sizeClass = size === 'sm' ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-sm';

  return (
    <span className={`inline-flex items-center font-medium rounded ${colors[variant]} ${sizeClass}`}>
      {label}
    </span>
  );
};

const SummaryCard: React.FC<SummaryCardProps> = ({ label, value, subtext, trend, onClick }) => {
  return (
    <div
      onClick={onClick}
      className={`bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between cursor-pointer transition-all hover:border-slate-300 hover:shadow-md ${
        onClick ? 'hover:bg-slate-50' : ''
      }`}
    >
      <div className="flex justify-between items-start mb-2">
        <p className="text-sm font-medium text-slate-600">{label}</p>
        {trend && (
          <div className={`${trend === 'up' ? 'text-emerald-600' : 'text-red-600'}`}>
            {trend === 'up' ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
          </div>
        )}
      </div>
      <p className="text-2xl font-bold text-slate-900 mb-1">{value}</p>
      <p className="text-xs text-slate-500">{subtext}</p>
    </div>
  );
};

// ============================================================================
// STICKY HEADER COMPONENT
// ============================================================================

interface HeaderProps {
  onSearch: (query: string) => void;
  onExport: () => void;
  searchQuery: string;
}

const StickyHeader: React.FC<HeaderProps> = ({ onSearch, onExport, searchQuery }) => {
  return (
    <div className="sticky top-0 z-50 bg-white border-b border-slate-200">
      <div className="px-6 py-4 space-y-4">
        {/* Title & Description */}
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Operations Planning & Strategy</h1>
          <p className="text-sm text-slate-600">Control tower for demand, workload, and execution decisions</p>
        </div>

        {/* Search & Controls Row */}
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
          {/* Search Bar */}
          <div className="w-full sm:flex-1 relative">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Search request, client, contract, deliverable, assignee..."
              value={searchQuery}
              onChange={(e) => onSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium text-sm hover:bg-blue-700 transition-colors whitespace-nowrap">
              Analyze Now
            </button>
            <button className="p-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors" title="Saved Views">
              <Settings size={18} className="text-slate-600" />
            </button>
            <button
              onClick={onExport}
              className="p-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              title="Export"
            >
              <Download size={18} className="text-slate-600" />
            </button>
            <button className="p-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors" title="More">
              <ChevronDown size={18} className="text-slate-600" />
            </button>
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-medium">
            This Week
          </span>
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-medium">
            High Risk
          </span>
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-200">
            + Add Filter
          </span>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// PLANNING QUEUE TABLE COMPONENT
// ============================================================================

interface QueueTableProps {
  items: StrategyDashboardItem[];
  selectedId: number | null;
  onSelect: (item: StrategyDashboardItem) => void;
  activeTab: TabFilter;
  onTabChange: (tab: TabFilter) => void;
  loading: boolean;
}

const QUEUE_TABS: { id: TabFilter; label: string }[] = [
  { id: 'all', label: 'All Demand' },
  { id: 'new_intake', label: 'New Intake' },
  { id: 'scope_issues', label: 'Scope Issues' },
  { id: 'capacity_risk', label: 'Capacity Risk' },
  { id: 'waiting_approval', label: 'Waiting Approval' },
  { id: 'ready_execution', label: 'Ready for Execution' },
];

// Helper to calculate days remaining
const calculateDaysLeft = (dueDate: string | null): { days: number | null; label: string; color: string } => {
  if (!dueDate) return { days: null, label: 'No deadline', color: 'text-slate-400' };
  
  const diff = Math.ceil((new Date(dueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  
  if (diff < 0) return { days: diff, label: `${Math.abs(diff)}d overdue`, color: 'text-red-600 font-semibold' };
  if (diff === 0) return { days: diff, label: 'Due today', color: 'text-red-600 font-semibold' };
  if (diff <= 3) return { days: diff, label: `${diff}d left`, color: 'text-orange-600 font-semibold' };
  if (diff <= 7) return { days: diff, label: `${diff}d left`, color: 'text-amber-600' };
  
  return { days: diff, label: `${diff}d left`, color: 'text-emerald-600' };
};

// Helper to render timeline progress bar
const TimelineProgress: React.FC<{ dueDate: string | null }> = ({ dueDate }) => {
  if (!dueDate) return null;
  
  const startDate = new Date(); // Start of current cycle (could be made dynamic)
  const deadline = new Date(dueDate);
  const nowMs = Date.now();
  
  const totalDays = Math.ceil((deadline.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  const elapsedDays = Math.ceil((nowMs - startDate.getTime()) / (1000 * 60 * 60 * 24));
  const progress = Math.max(0, Math.min(100, (elapsedDays / totalDays) * 100));
  
  const progressColor = progress > 75 ? 'bg-red-500' : progress > 50 ? 'bg-amber-500' : 'bg-blue-500';
  
  return (
    <div className="w-full bg-slate-200 rounded h-1.5 overflow-hidden">
      <div className={`h-full ${progressColor} transition-all duration-300`} style={{ width: `${progress}%` }} />
    </div>
  );
};

const PlanningQueueTable: React.FC<QueueTableProps> = ({
  items,
  selectedId,
  onSelect,
  activeTab,
  onTabChange,
  loading,
}) => {
  return (
    <div className="bg-white rounded-lg border border-slate-200 overflow-hidden flex flex-col h-full">
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-900">Planning Queue</h2>
          <div className="flex items-center gap-2">
            <button className="p-1.5 hover:bg-slate-100 rounded" title="View mode">
              <Settings size={16} className="text-slate-600" />
            </button>
            <button className="p-1.5 hover:bg-slate-100 rounded" title="Sort">
              <ChevronDown size={16} className="text-slate-600" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 flex-wrap">
          {QUEUE_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`px-3 py-2 text-sm font-medium rounded transition-colors ${
                activeTab === tab.id
                  ? 'bg-blue-100 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto">
        {loading ? (
          <div className="flex items-center justify-center h-64 text-slate-500">
            Loading items...
          </div>
        ) : items.length === 0 ? (
          <div className="flex items-center justify-center h-64 text-slate-500">
            No items found
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
              <tr>
                <th className="px-4 py-3 text-left font-semibold text-slate-700 w-8">#</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700">Priority</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700">Request</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700">Client</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700">Scope</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700">Workload</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700">Timeline</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700">Due Date</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700">Fit</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700">Risk</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-700">Status</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => (
                <tr
                  key={item.id}
                  onClick={() => onSelect(item)}
                  className={`border-b border-slate-200 hover:bg-slate-50 cursor-pointer transition-colors ${
                    selectedId === item.id ? 'bg-blue-50' : ''
                  }`}
                >
                  <td className="px-4 py-3 text-slate-600">{idx + 1}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <PriorityDot level={(item.priority || 'low') as any} />
                      <span className="text-xs font-medium text-slate-600 capitalize">
                        {item.priority || 'Low'}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900 line-clamp-1">{item.title}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-slate-700 text-sm">{item.contract?.client_name || 'N/A'}</p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusChip
                      label={item.strategy?.intake_state || 'New'}
                      variant="info"
                      size="sm"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-sm text-slate-700">
                      {item.strategy?.estimated_hours}h
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-2">
                      <TimelineProgress dueDate={item.due_date} />
                      <p className={`text-xs font-medium ${calculateDaysLeft(item.due_date).color}`}>
                        {calculateDaysLeft(item.due_date).label}
                      </p>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-sm text-slate-700">
                      {item.due_date
                        ? new Date(item.due_date).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          })
                        : 'N/A'}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusChip
                      label={item.strategy?.capacity_state || 'Unknown'}
                      variant={
                        item.strategy?.capacity_state === 'fit'
                          ? 'success'
                          : item.strategy?.capacity_state === 'overloaded'
                            ? 'error'
                            : 'warning'
                      }
                      size="sm"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <StatusChip
                      label={item.strategy?.risk_level || 'Low'}
                      variant={
                        item.strategy?.risk_level === 'critical'
                          ? 'error'
                          : item.strategy?.risk_level === 'high'
                            ? 'warning'
                            : item.strategy?.risk_level === 'medium'
                              ? 'warning'
                              : 'success'
                      }
                      size="sm"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <StatusChip
                      label={item.strategy?.readiness_state || 'New'}
                      variant="default"
                      size="sm"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// ANALYSIS & RECOMMENDATION PANEL
// ============================================================================

interface AnalysisPanelProps {
  item: StrategyDashboardItem | null;
  onAction: (action: string, notes?: string) => void;
  loading: boolean;
}

const AnalysisPanel: React.FC<AnalysisPanelProps> = ({ item, onAction, loading }) => {
  if (!item) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-10 flex items-center justify-center h-full min-h-[480px]">
        <p className="text-slate-500 text-center text-sm">Select an item to view analysis and recommendation</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col h-full min-h-[480px]">
      <div className="bg-gradient-to-r from-amber-400 to-orange-400 px-6 py-4">
        <h3 className="text-lg font-semibold text-white tracking-tight">Analysis and Recommendation</h3>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-5 lg:px-6 space-y-4 bg-slate-50/40">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Request</h4>
          <div className="space-y-2.5 text-sm">
            <p>
              <span className="font-semibold text-slate-900">{item.title}</span>
            </p>
            <p className="text-slate-600">
              <span className="text-xs text-slate-500">Client:</span> {item.contract?.client_name || 'N/A'}
            </p>
            <p className="text-slate-600">
              <span className="text-xs text-slate-500">Source:</span>{' '}
              <span className="capitalize">{item.source?.replace('_', ' ')}</span>
            </p>
            <p className="text-slate-600">
              <span className="text-xs text-slate-500">Due:</span>{' '}
              {item.due_date ? new Date(item.due_date).toLocaleDateString() : 'N/A'}
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Scope and Contract</h4>
          <div className="space-y-2 text-sm">
            <p className="text-slate-600">
              <span className="text-xs text-slate-500">Contract:</span>{' '}
              <span className="font-medium">{item.contract?.title || 'Standalone'}</span>
            </p>
            <div className="flex gap-2 flex-wrap">
              <StatusChip label={item.strategy?.intake_state || 'New'} variant="info" size="sm" />
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Workload Estimate</h4>
          <div className="space-y-2 text-sm">
            <p className="text-slate-600">
              <span className="font-medium">{item.strategy?.estimated_hours}h</span> estimated
            </p>
            <p className="text-slate-600">
              <span className="font-medium">{item.strategy?.workload_points}</span> points
            </p>
            <p className="text-slate-600">
              {item.service_name && <span className="capitalize">{item.service_name}</span>}
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Capacity Fit</h4>
          <div className="space-y-3 text-sm">
            <p className="text-slate-600">
              <span className="text-xs text-slate-500">Suggested Assignee:</span>
              <br />
              <span className="font-medium">{item.strategy?.recommended_assignee_name || 'TBD'}</span>
            </p>
            <StatusChip
              label={item.strategy?.capacity_state || 'Unknown'}
              variant={
                item.strategy?.capacity_state === 'fit'
                  ? 'success'
                  : item.strategy?.capacity_state === 'overloaded'
                    ? 'error'
                    : 'warning'
              }
              size="sm"
            />
          </div>
        </div>

        {item.strategy?.risk_flags && item.strategy.risk_flags.length > 0 && (
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Risk Factors</h4>
            <div className="space-y-1">
              {item.strategy.risk_flags.map((flag, idx) => (
                <p key={idx} className="text-sm text-slate-700 flex items-start gap-2">
                  <span className="text-red-500 mt-0.5">•</span>
                  <span className="capitalize">{flag.replace(/_/g, ' ')}</span>
                </p>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
          <h4 className="text-xs font-semibold text-amber-900 uppercase tracking-wide mb-2">Recommended Decision</h4>
          <p className="text-sm text-amber-900 leading-relaxed">
            {item.strategy?.decision_notes || 'Review and make a decision on this request.'}
          </p>
        </div>
      </div>

      <div className="border-t border-slate-200 px-5 py-4 lg:px-6 bg-white">
        <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => onAction('approve')}
          disabled={loading}
          className="w-full px-4 py-2.5 bg-emerald-600 text-white rounded-lg font-medium text-sm hover:bg-emerald-700 transition-colors disabled:opacity-50"
        >
          Approve
        </button>
        <button
          onClick={() => onAction('defer')}
          disabled={loading}
          className="w-full px-4 py-2.5 bg-amber-600 text-white rounded-lg font-medium text-sm hover:bg-amber-700 transition-colors disabled:opacity-50"
        >
          Defer
        </button>
        <button
          onClick={() => onAction('escalate')}
          disabled={loading}
          className="w-full px-4 py-2.5 bg-orange-600 text-white rounded-lg font-medium text-sm hover:bg-orange-700 transition-colors disabled:opacity-50"
        >
          Escalate
        </button>
        <button
          onClick={() => onAction('reject')}
          disabled={loading}
          className="w-full px-4 py-2.5 bg-slate-200 text-slate-700 rounded-lg font-medium text-sm hover:bg-slate-300 transition-colors disabled:opacity-50"
        >
          Reject
        </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// CAPACITY & WORKLOAD SECTION
// ============================================================================

interface CapacityRowProps {
  data: StrategyDashboardResponse['staff_capacity'];
}

const CapacitySection: React.FC<CapacityRowProps> = ({ data }) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Team Capacity Table */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200">
          <h3 className="font-semibold text-slate-900 text-sm">Team Capacity</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-2 text-left font-semibold text-slate-700">Staff</th>
                <th className="px-4 py-2 text-left font-semibold text-slate-700">Tasks</th>
                <th className="px-4 py-2 text-left font-semibold text-slate-700">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.map((staff) => (
                <tr key={staff.id} className="border-t border-slate-200 hover:bg-slate-50">
                  <td className="px-4 py-2 font-medium text-slate-900">{staff.name}</td>
                  <td className="px-4 py-2 text-slate-600">{staff.open_tasks}</td>
                  <td className="px-4 py-2">
                    <StatusChip
                      label={staff.on_leave ? 'On Leave' : 'Available'}
                      variant={staff.on_leave ? 'warning' : 'success'}
                      size="sm"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Workload by Role */}
      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <h3 className="font-semibold text-slate-900 text-sm mb-4">Workload by Role</h3>
        <div className="space-y-3">
          {['Video', 'Design', 'Copy', 'Reporting'].map((role) => (
            <div key={role}>
              <div className="flex justify-between items-center mb-1">
                <span className="text-xs font-medium text-slate-600">{role}</span>
                <span className="text-xs font-bold text-slate-900">76%</span>
              </div>
              <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500 rounded-full" style={{ width: '76%' }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Weekly Load Heatmap */}
      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <h3 className="font-semibold text-slate-900 text-sm mb-4">Weekly Load</h3>
        <div className="grid grid-cols-4 gap-2">
          {[
            { week: 'W1', hours: 32, intensity: 'high' },
            { week: 'W2', hours: 54, intensity: 'critical' },
            { week: 'W3', hours: 35, intensity: 'medium' },
            { week: 'W4', hours: 28, intensity: 'low' },
          ].map((w) => {
            const bgClass =
              w.intensity === 'critical'
                ? 'bg-red-100'
                : w.intensity === 'high'
                  ? 'bg-orange-100'
                  : w.intensity === 'medium'
                    ? 'bg-amber-100'
                    : 'bg-emerald-100';
            return (
              <div key={w.week} className={`${bgClass} rounded p-2 text-center`}>
                <p className="text-xs font-bold text-slate-900">{w.week}</p>
                <p className="text-xs text-slate-600">{w.hours}h</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// RISK & BOTTLENECKS SECTION
// ============================================================================

const RiskSection: React.FC = () => {
  const criticalAlerts = [
    {
      severity: 'critical',
      title: '5 urgent requests unassigned',
      description: 'Due in 48h with no confirmed owner',
      action: 'Assign Now',
    },
    {
      severity: 'high',
      title: 'Video team at 95% capacity',
      description: 'Next week will exceed limits without deferral',
      action: 'Review Queue',
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Critical Alerts */}
      <div className="space-y-3">
        <h3 className="font-semibold text-slate-900">Critical Alerts</h3>
        {criticalAlerts.map((alert, idx) => (
          <div key={idx} className="bg-white border-l-4 border-red-500 rounded-lg p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium text-slate-900 text-sm">{alert.title}</p>
                <p className="text-xs text-slate-600 mt-1">{alert.description}</p>
              </div>
              <AlertCircle size={16} className="text-red-500 flex-shrink-0 mt-1" />
            </div>
            <button className="text-xs font-medium text-red-600 hover:text-red-700 mt-2">
              {alert.action} →
            </button>
          </div>
        ))}
      </div>

      {/* Risk Breakdown */}
      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <h3 className="font-semibold text-slate-900 text-sm mb-4">Risk Breakdown</h3>
        <div className="space-y-2 text-sm">
          {[
            { category: 'Due Date Risk', count: 4, level: 'high' },
            { category: 'Capacity Risk', count: 3, level: 'high' },
            { category: 'Scope Risk', count: 2, level: 'medium' },
            { category: 'Dependency Risk', count: 1, level: 'low' },
          ].map((item) => (
            <div key={item.category} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
              <span className="text-slate-700">{item.category}</span>
              <StatusChip
                label={`${item.count} item${item.count !== 1 ? 's' : ''}`}
                variant={item.level === 'high' ? 'error' : item.level === 'medium' ? 'warning' : 'success'}
                size="sm"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// STRATEGIC INSIGHTS SECTION
// ============================================================================

const InsightsSection: React.FC = () => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* Top Clients by Workload */}
      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <h3 className="font-semibold text-slate-900 text-sm mb-4">Top Clients by Workload</h3>
        <div className="space-y-3">
          {[
            { client: 'Digital Agency ABC', hours: 120, pct: 45 },
            { client: 'Fashion Retail Co', hours: 85, pct: 32 },
            { client: 'Tech Startup XYZ', hours: 60, pct: 23 },
          ].map((item) => (
            <div key={item.client}>
              <div className="flex justify-between items-center mb-1">
                <span className="text-xs font-medium text-slate-700">{item.client}</span>
                <span className="text-xs font-bold text-slate-900">{item.hours}h</span>
              </div>
              <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500 rounded-full"
                  style={{ width: `${item.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Most Demanded Services */}
      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <h3 className="font-semibold text-slate-900 text-sm mb-4">Most Demanded Services</h3>
        <div className="space-y-3">
          {[
            { service: 'Short Video', count: 45 },
            { service: 'Poster Design', count: 38 },
            { service: 'Captions', count: 32 },
            { service: 'Monthly Report', count: 28 },
          ].map((item) => (
            <div key={item.service} className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700">{item.service}</span>
              <span className="text-xs font-bold text-slate-900 bg-blue-100 text-blue-700 px-2 py-1 rounded">
                {item.count}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Demand Trend */}
      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <h3 className="font-semibold text-slate-900 text-sm mb-4">Demand Trend</h3>
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-600">This Week</span>
            <span className="font-bold text-slate-900">+12 requests</span>
            <TrendingUp size={14} className="text-emerald-600" />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600">Last Week</span>
            <span className="font-bold text-slate-900">8 requests</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600">Avg Monthly</span>
            <span className="font-bold text-slate-900">42 requests</span>
          </div>
          <div className="pt-3 border-t border-slate-200">
            <p className="text-slate-600">
              Demand is <span className="font-bold text-emerald-600">+50% above average</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

function parseLocalDate(dateStr: string | null | undefined) {
  if (!dateStr) return null;
  const raw = String(dateStr).slice(0, 10);
  const [y, m, d] = raw.split("-").map(Number);
  if (y && m && d) {
    return new Date(y, m - 1, d);
  }
  const parsed = new Date(dateStr);
  parsed.setHours(0, 0, 0, 0);
  return parsed;
}

const ManagementAnalyticsSection: React.FC<{ data: StrategyDashboardResponse }> = ({ data }) => {
  const totalItems = Math.max(data.kpis.incoming_total || data.items.length, 1);
  const converted = data.items.filter((item) => item.status === 'converted').length;
  const activeItems = data.items.filter((item) => item.status !== 'converted' && item.status !== 'rejected');

  const conversionRoi = Math.round((converted / totalItems) * 100);
  const avgHoursPerRequest = Number((data.kpis.estimated_hours / totalItems).toFixed(1));
  const totalStaff = data.kpis.available_staff + data.kpis.at_capacity_staff;
  const capacityUtilization = totalStaff > 0 ? Math.round((data.kpis.at_capacity_staff / totalStaff) * 100) : 0;

  const nowMs = Date.now();
  const todayDate = parseLocalDate(new Date().toDateString())!;
  const dayMs = 24 * 60 * 60 * 1000;
  const overdueCount = activeItems.filter((item) => {
    const due = parseLocalDate(item.due_date);
    return due && due.getTime() < todayDate.getTime();
  }).length;
  const dueThisWeek = activeItems.filter((item) => {
    const due = parseLocalDate(item.due_date);
    if (!due) return false;
    return due.getTime() >= todayDate.getTime() && due.getTime() <= todayDate.getTime() + 7 * dayMs;
  }).length;
  const highRiskPending = activeItems.filter(
    (item) => item.strategy?.risk_level === 'high' || item.strategy?.risk_level === 'critical'
  ).length;
  const unassigned = activeItems.filter((item) => !item.strategy?.recommended_assignee_name).length;

  const statusRows = [
    { label: 'New Intake', value: data.items.filter((item) => item.status === 'new').length, color: 'bg-blue-500' },
    { label: 'Approved', value: data.items.filter((item) => item.status === 'approved').length, color: 'bg-amber-500' },
    { label: 'Converted', value: data.items.filter((item) => item.status === 'converted').length, color: 'bg-emerald-500' },
    { label: 'Rejected', value: data.items.filter((item) => item.status === 'rejected').length, color: 'bg-slate-400' },
  ];
  const statusMax = Math.max(...statusRows.map((s) => s.value), 1);

  const timeline = Array.from({ length: 6 }, (_, idx) => {
    const start = nowMs + idx * 7 * dayMs;
    const end = nowMs + (idx + 1) * 7 * dayMs;
    const count = activeItems.filter((item) => {
      if (!item.due_date) return false;
      const due = new Date(item.due_date).getTime();
      return due >= start && due < end;
    }).length;
    return { label: `W${idx + 1}`, count };
  });

  const chartWidth = 560;
  const chartHeight = 180;
  const chartPad = 24;
  const timelineMax = Math.max(...timeline.map((w) => w.count), 1);
  const xStep = timeline.length > 1 ? (chartWidth - chartPad * 2) / (timeline.length - 1) : 0;
  const linePoints = timeline
    .map((w, idx) => {
      const x = chartPad + idx * xStep;
      const y = chartHeight - chartPad - (w.count / timelineMax) * (chartHeight - chartPad * 2);
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <SummaryCard
          label="Conversion ROI"
          value={`${conversionRoi}%`}
          subtext="converted from total demand"
          trend={conversionRoi >= 50 ? 'up' : 'down'}
        />
        <SummaryCard
          label="Avg Hours / Request"
          value={avgHoursPerRequest}
          subtext="resource effort baseline"
        />
        <SummaryCard
          label="Capacity Utilization"
          value={`${capacityUtilization}%`}
          subtext="team at/near capacity"
          trend={capacityUtilization < 80 ? 'up' : 'down'}
        />
        <SummaryCard
          label="Overdue Deliveries"
          value={overdueCount}
          subtext="requires immediate action"
          trend={overdueCount === 0 ? 'up' : 'down'}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border border-slate-200 p-4 xl:col-span-1">
          <h3 className="font-semibold text-slate-900 text-sm mb-4">Demand Flow by Status</h3>
          <div className="space-y-3">
            {statusRows.map((row) => (
              <div key={row.label}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-slate-700">{row.label}</span>
                  <span className="text-xs font-semibold text-slate-900">{row.value}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full ${row.color} rounded-full`}
                    style={{ width: `${Math.max(8, (row.value / statusMax) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-lg border border-slate-200 p-4 xl:col-span-2">
          <h3 className="font-semibold text-slate-900 text-sm mb-3">Deliveries Timeline (6 Weeks)</h3>
          <div className="w-full overflow-x-auto">
            <div className="min-w-[520px]">
              <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-44">
                <line x1={chartPad} y1={chartHeight - chartPad} x2={chartWidth - chartPad} y2={chartHeight - chartPad} stroke="#cbd5e1" strokeWidth="1" />
                <line x1={chartPad} y1={chartPad} x2={chartPad} y2={chartHeight - chartPad} stroke="#cbd5e1" strokeWidth="1" />
                <polyline fill="none" stroke="#2563eb" strokeWidth="3" points={linePoints} />
                {timeline.map((w, idx) => {
                  const x = chartPad + idx * xStep;
                  const y = chartHeight - chartPad - (w.count / timelineMax) * (chartHeight - chartPad * 2);
                  return (
                    <g key={w.label}>
                      <circle cx={x} cy={y} r="4" fill="#2563eb" />
                      <text x={x} y={y - 8} textAnchor="middle" className="fill-slate-600 text-[10px]">
                        {w.count}
                      </text>
                    </g>
                  );
                })}
              </svg>
              <div className="grid grid-cols-6 gap-2 mt-1">
                {timeline.map((w) => (
                  <div key={w.label} className="text-center text-xs text-slate-500">
                    {w.label}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <h3 className="font-semibold text-slate-900 text-sm mb-3">Delivery Time Tracking and Management</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2">
            <p className="text-xs text-red-700">Overdue</p>
            <p className="text-lg font-semibold text-red-800">{overdueCount}</p>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
            <p className="text-xs text-amber-700">Due in 7 Days</p>
            <p className="text-lg font-semibold text-amber-800">{dueThisWeek}</p>
          </div>
          <div className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-2">
            <p className="text-xs text-orange-700">High Risk Pending</p>
            <p className="text-lg font-semibold text-orange-800">{highRiskPending}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <p className="text-xs text-slate-600">Unassigned</p>
            <p className="text-lg font-semibold text-slate-800">{unassigned}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// MAIN PAGE COMPONENT
// ============================================================================

export default function StrategyPage() {
  const [data, setData] = useState<StrategyDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState<StrategyDashboardItem | null>(null);
  const [activeTab, setActiveTab] = useState<TabFilter>('all');

  // Load dashboard data
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const response = await opsStrategyApi.dashboard({
        search: searchQuery || undefined,
      });
      setData(response);
    } catch (error) {
      console.error('Failed to load strategy dashboard:', error);
    } finally {
      setLoading(false);
    }
  }, [searchQuery]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Filter items based on active tab
  const filteredItems = data?.items.filter((item) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'new_intake') return item.status === 'new';
    if (activeTab === 'scope_issues')
      return item.strategy?.intake_state?.toLowerCase().includes('scope');
    if (activeTab === 'capacity_risk')
      return item.strategy?.capacity_state === 'overloaded' ||
             item.strategy?.capacity_state === 'near_full';
    if (activeTab === 'waiting_approval') return item.status === 'approved';
    if (activeTab === 'ready_execution') return item.status === 'converted';
    return true;
  }) || [];

  const handleAction = async (action: string, notes?: string) => {
    if (!selectedItem) return;

    try {
      setActionLoading(true);
      await opsStrategyApi.applyAction(selectedItem.id, {
        action: action as any,
        notes,
      });
      // Reload data
      await loadData();
      setSelectedItem(null);
    } catch (error) {
      console.error('Failed to apply action:', error);
    } finally {
      setActionLoading(false);
    }
  };

  const handleExport = () => {
    // Simple CSV export
    const csv = [
      ['Priority', 'Request', 'Client', 'Due Date', 'Risk', 'Status'],
      ...filteredItems.map((item) => [
        item.priority || 'Low',
        item.title,
        item.contract?.client_name || 'N/A',
        item.due_date || 'N/A',
        item.strategy?.risk_level || 'Low',
        item.status,
      ]),
    ]
      .map((row) => row.map((cell) => `"${cell}"`).join(','))
      .join('\n');

    const link = document.createElement('a');
    link.href = `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`;
    link.download = `operations-strategy-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  return (
    <main className="main-content min-h-screen bg-slate-50">
      {/* Sticky Header */}
      <StickyHeader onSearch={setSearchQuery} onExport={handleExport} searchQuery={searchQuery} />

      {/* Main Content */}
      <div className="px-6 py-6 space-y-6">
        {/* Executive Summary KPI Cards */}
        <div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <SummaryCard
              label="Incoming Requests"
              value={data?.kpis.incoming_total || 0}
              subtext="+4 since yesterday"
              trend="up"
            />
            <SummaryCard
              label="Under Review"
              value={data?.kpis.new_intake || 0}
              subtext="need validation"
            />
            <SummaryCard
              label="In Planning"
              value={data?.kpis.in_planning || 0}
              subtext="being scheduled"
            />
            <SummaryCard
              label="Ready for Execution"
              value={data?.kpis.ready_for_execution || 0}
              subtext="can start now"
            />
            <SummaryCard
              label="High Risk Items"
              value={data?.kpis.high_risk || 0}
              subtext="need attention"
              trend="down"
            />
          </div>
        </div>

        {/* Main Workspace - Two Column Layout */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Left: Planning Queue */}
          <div className="xl:col-span-8">
            <PlanningQueueTable
              items={filteredItems}
              selectedId={selectedItem?.id || null}
              onSelect={setSelectedItem}
              activeTab={activeTab}
              onTabChange={setActiveTab}
              loading={loading}
            />
          </div>

          {/* Right: Analysis & Recommendation */}
          <div className="xl:col-span-4 xl:sticky xl:top-24 self-start">
            <AnalysisPanel item={selectedItem} onAction={handleAction} loading={actionLoading} />
          </div>
        </div>

        {/* Capacity & Workload Section */}
        {data && <CapacitySection data={data.staff_capacity} />}

        {/* Risk & Bottlenecks Section */}
        <RiskSection />

        {/* Strategic Insights Section */}
        <InsightsSection />

        {/* ROI, Graphs and Delivery Time Management */}
        {data && <ManagementAnalyticsSection data={data} />}
      </div>
    </main>
  );
}
