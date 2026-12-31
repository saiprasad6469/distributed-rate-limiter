
import {
  Search,
  Bell,
  Menu,
  ChevronDown,
} from "lucide-react";

function Header({ activePage, onMenuClick }) {
  return (
    <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-white/[0.07] bg-[#080D18]/90 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
      <div className="flex items-center gap-4">
        <button
          onClick={onMenuClick}
          className="text-slate-400 hover:text-white lg:hidden"
          aria-label="Open navigation"
        >
          <Menu size={22} />
        </button>

        <div>
          <h2 className="text-lg font-semibold text-white">
            {activePage}
          </h2>
          <p className="hidden text-xs text-slate-500 sm:block">
            Monitor and manage your distributed infrastructure
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 sm:gap-5">
        <div className="hidden items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 md:flex">
          <Search size={16} className="text-slate-500" />
          <input
            type="text"
            placeholder="Search dashboard..."
            className="w-36 bg-transparent text-xs text-white outline-none placeholder:text-slate-500"
          />
        </div>

        <button
          className="relative rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5 text-slate-400 hover:text-orange-400"
          aria-label="Notifications"
        >
          <Bell size={18} />
          <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-orange-400" />
        </button>

        <div className="flex items-center gap-2 border-l border-white/[0.08] pl-3 sm:pl-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-500/15 text-sm font-bold text-orange-400">
            A
          </div>

          <div className="hidden sm:block">
            <p className="text-xs font-medium text-white">
              Administrator
            </p>
            <p className="text-[10px] text-slate-500">
              System Manager
            </p>
          </div>

          <ChevronDown size={15} className="hidden text-slate-500 sm:block" />
        </div>
      </div>
    </header>
  );
}

export default Header;
