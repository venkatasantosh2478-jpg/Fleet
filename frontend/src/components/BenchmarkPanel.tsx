import React from 'react';
import { Download, FileSpreadsheet, Play, Upload } from 'lucide-react';
import type { BenchmarkResult } from '../types';
import { EmptyState, ProgressBar, Spinner, StatusBadge } from './StatusBadges';

interface Props {
  results: BenchmarkResult[];
  loading: boolean;
  onRunSamples: () => void;
  onUploadFiles: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onDownloadZip: () => void;
}

export const BenchmarkPanel: React.FC<Props> = ({
  results,
  loading,
  onRunSamples,
  onUploadFiles,
  onDownloadZip,
}) => (
  <div className="space-y-5">
    <div className="fm-card p-5 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="h-9 w-9 rounded-lg bg-[#3B82F6]/10 text-[#3B82F6] flex items-center justify-center shrink-0">
          <FileSpreadsheet className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#FAFAFA]">
            Batch VRP Benchmark Solver
          </h2>
          <p className="text-xs text-[#64748B] dark:text-[#A1A1AA]">
            Run `.vrp` / `.yaml` benchmark instances and export solved `.sol` reports as ZIP.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onRunSamples} disabled={loading} className="fm-btn-primary !py-2 !px-3.5 !text-xs">
          {loading ? <Spinner className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
          {loading ? 'Running...' : 'Run Samples'}
        </button>
        <label className="fm-btn-secondary cursor-pointer">
          <Upload className="h-3.5 w-3.5" />
          <span>Upload Files</span>
          <input type="file" multiple accept=".vrp,.yaml,.yml,.txt" className="hidden" onChange={onUploadFiles} />
        </label>
        {results.length > 0 && (
          <button type="button" onClick={onDownloadZip} className="fm-btn-secondary !text-[#3B82F6]">
            <Download className="h-3.5 w-3.5" />
            <span>Export ZIP</span>
          </button>
        )}
      </div>
    </div>

    {results.length > 0 ? (
      <div className="fm-card overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#A1A1AA]">
            <tr>
              <th className="px-4 py-3 font-semibold">Instance</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Baseline Dist.</th>
              <th className="px-4 py-3 font-semibold">Optimized Dist.</th>
              <th className="px-4 py-3 font-semibold">Improvement</th>
              <th className="px-4 py-3 font-semibold">Trucks</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#27272A] font-mono tabular-nums">
            {results.map((r) => (
              <tr key={r.instance_id} className="hover:bg-slate-50/70 dark:hover:bg-zinc-900/50 transition-colors">
                <td className="px-4 py-3 font-semibold text-[#0F172A] dark:text-[#FAFAFA]">{r.instance_id}</td>
                <td className="px-4 py-3 font-sans">
                  <StatusBadge tone={r.status === 'OK' || r.status === 'OPTIMAL' ? 'emerald' : 'blue'}>
                    {r.status}
                  </StatusBadge>
                </td>
                <td className="px-4 py-3">{r.baseline_distance ?? '—'}</td>
                <td className="px-4 py-3 font-semibold text-[#0F172A] dark:text-[#FAFAFA]">{r.total_distance ?? '—'}</td>
                <td className="px-4 py-3 min-w-[140px]">
                  <div className="flex items-center gap-2">
                    <ProgressBar value={r.improvement_pct ?? 0} tone="emerald" />
                    <span className="text-[#10B981] font-semibold w-10 text-right">{r.improvement_pct ?? 0}%</span>
                  </div>
                </td>
                <td className="px-4 py-3">{r.vehicles_used ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <EmptyState
        title="No benchmark results yet"
        description="Run the bundled sample files or upload your own .vrp / .yaml instances to measure solver performance."
      />
    )}
  </div>
);
