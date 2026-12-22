import React from 'react';
import { ChevronLeft, ChevronRight, LogOut, RefreshCw } from 'lucide-react';
import type { AuthUser } from '../context/AuthContext';
import { Logo } from './Logo';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
}

interface Props {
  user: AuthUser;
  navItems: NavItem[];
  activeTab: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectTab: (id: string) => void;
  onReset?: () => void;
  onSignOut: () => void;
}

export const Sidebar: React.FC<Props> = ({
  user,
  navItems,
  activeTab,
  collapsed,
  onToggleCollapse,
  onSelectTab,
  onReset,
  onSignOut,
}) => (
  <aside
    className={`hidden md:flex flex-col shrink-0 border-r border-[#E2E8F0] bg-white dark:border-[#27272A] dark:bg-[#111114] transition-all duration-200 no-print ${
      collapsed ? 'w-[72px]' : 'w-60'
    }`}
  >
    {/* Brand Header */}
    <div className={`flex items-center h-16 px-4 border-b border-[#E2E8F0] dark:border-[#27272A] ${collapsed ? 'justify-center' : 'justify-between'}`}>
      {collapsed ? (
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label="Expand sidebar"
          className="h-8 w-8 rounded-lg bg-[#3B82F6] text-white flex items-center justify-center font-bold text-xs"
        >
          FM
        </button>
      ) : (
        <Logo size="sm" showSubtitle subtitle={`${user.badge} VIEW`} />
      )}
      {!collapsed && (
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label="Collapse sidebar"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A] dark:text-[#A1A1AA] dark:hover:bg-zinc-800 dark:hover:text-[#FAFAFA]"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      )}
    </div>

    {/* Navigation */}
    <nav className="flex-1 overflow-y-auto p-2.5 space-y-1" aria-label="Primary navigation">
      {navItems.map((item) => {
        const active = item.id === activeTab;
        return (
          <button
            key={item.id}
            type="button"
            title={collapsed ? item.label : undefined}
            onClick={() => onSelectTab(item.id)}
            className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
              collapsed ? 'justify-center px-2' : ''
            } ${
              active
                ? 'bg-[#3B82F6]/10 text-[#2563EB] dark:bg-[#3B82F6]/15 dark:text-[#60A5FA]'
                : 'text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A] dark:text-[#A1A1AA] dark:hover:bg-zinc-800/70 dark:hover:text-[#FAFAFA]'
            }`}
          >
            <span className="shrink-0">{item.icon}</span>
            {!collapsed && <span className="truncate">{item.label}</span>}
          </button>
        );
      })}
    </nav>

    {/* Footer / User Card */}
    <div className="p-3 border-t border-[#E2E8F0] dark:border-[#27272A] space-y-2">
      {collapsed ? (
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label="Expand sidebar"
          className="w-full flex items-center justify-center rounded-lg border border-[#E2E8F0] py-2 text-[#64748B] hover:bg-slate-50 dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:bg-zinc-800"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      ) : (
        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 dark:border-[#27272A] dark:bg-[#09090B]">
          <div className="text-xs font-semibold text-[#0F172A] dark:text-[#FAFAFA] truncate">{user.name}</div>
          <div className="text-[11px] font-mono text-[#64748B] dark:text-[#A1A1AA] truncate">{user.email}</div>
        </div>
      )}

      <div className={`flex gap-1.5 ${collapsed ? 'flex-col' : ''}`}>
        {user.role === 'admin' && onReset && (
          <button
            type="button"
            onClick={onReset}
            title="Reset sample data"
            className="fm-btn-secondary flex-1 !px-2 !py-1.5 text-[11px]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {!collapsed && <span>Reset</span>}
          </button>
        )}
        <button
          type="button"
          onClick={onSignOut}
          title="Sign out"
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#EF4444]/25 bg-[#EF4444]/10 px-2 py-1.5 text-[11px] font-semibold text-[#DC2626] transition-colors hover:bg-[#EF4444]/20 dark:text-[#F87171]"
        >
          <LogOut className="h-3.5 w-3.5" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  </aside>
);
