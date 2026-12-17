import { Moon, Shirt, Sparkles } from 'lucide-react';
import type { AppTab } from '../types';

interface BottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
}

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  Icon: typeof Shirt;
}> = [
  { id: 'outfit', label: 'Одяг', Icon: Sparkles },
  { id: 'sleep', label: 'Сон', Icon: Moon },
  { id: 'wardrobe', label: 'Гардероб', Icon: Shirt },
];

export function BottomNav({ activeTab, onSelectTab }: BottomNavProps) {
  return (
    <nav
      aria-label="Основна навігація"
      style={{ bottom: 'max(12px, env(safe-area-inset-bottom))' }}
      className="fixed right-4 left-4 z-30 mx-auto max-w-sm"
    >
      <div className="glass-dock flex items-center justify-around p-1.5">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex min-h-[50px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[26px] px-3 py-1.5 transition-all active:scale-95 ${
                isActive
                  ? 'glass-btn-dark text-white'
                  : 'text-slate-600 hover:bg-white/40 hover:text-slate-900'
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={isActive ? 2.3 : 1.9} />
              <span className="text-[11px] font-semibold tracking-tight">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
