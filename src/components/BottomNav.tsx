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
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-stone-200/80 bg-white/90 backdrop-blur-xl pb-safe"
    >
      <div className="mx-auto flex max-w-md items-center justify-around px-3 pt-1.5 pb-1">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex min-h-[48px] min-w-[84px] flex-col items-center justify-center gap-0.5 rounded-2xl px-4 py-1.5 transition-colors active:scale-95 ${
                isActive
                  ? 'bg-stone-900 text-white shadow-sm'
                  : 'text-stone-500 hover:bg-stone-100 hover:text-stone-800'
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
