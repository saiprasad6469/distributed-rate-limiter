
import {
  LayoutDashboard,
  Activity,
  ChartNoAxesCombined,
  Server,
  Settings,
  Zap,
  X,
  AlertTriangle,
} from "lucide-react";

const navigation = [
  {
  title: "MAIN MENU",
  items: [
    { name: "Overview", icon: LayoutDashboard },
    { name: "Live Monitoring", icon: Activity },
    { name: "Analytics", icon: ChartNoAxesCombined },
    { name: "Error Monitoring", icon: AlertTriangle },
   ],
 },
  {
    title: "INFRASTRUCTURE",
    items: [
      { name: "Gateways", icon: Server },
      { name: "Configuration", icon: Settings },
    ],
  },
];

function Sidebar({ activePage, setActivePage, mobileOpen, setMobileOpen }) {
  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col
        border-r border-white/[0.07] bg-[#0B1220]
        transition-transform duration-300
        lg:translate-x-0
        ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex h-20 items-center justify-between border-b border-white/[0.07] px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400">
              <Zap size={23} />
            </div>

            <div>
              <h1 className="text-sm font-bold tracking-wide text-white">
                RateLimit<span className="text-orange-400">X</span>
              </h1>
              <p className="text-[10px] text-slate-500">
                DISTRIBUTED API GATEWAY
              </p>
            </div>
          </div>

          <button
            onClick={() => setMobileOpen(false)}
            className="text-slate-400 lg:hidden"
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 space-y-8 overflow-y-auto px-4 py-7">
          {navigation.map((section) => (
            <div key={section.title}>
              <p className="mb-4 px-3 text-[10px] font-semibold tracking-[0.18em] text-slate-500">
                {section.title}
              </p>

              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activePage === item.name;

                  return (
                    <button
                      key={item.name}
                      onClick={() => {
                        setActivePage(item.name);
                        setMobileOpen(false);
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition-all
                        ${
                          isActive
                            ? "border border-orange-400/20 bg-orange-500/10 text-orange-400"
                            : "text-slate-400 hover:bg-white/[0.04] hover:text-white"
                        }`}
                    >
                      <Icon size={18} />
                      <span>{item.name}</span>

                      {isActive && (
                        <span className="ml-auto h-1.5 w-1.5 rounded-full bg-orange-400" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/[0.07] p-4">
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
            <div className="mb-2 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span className="text-xs font-medium text-slate-300">
                System Status
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Dashboard interface initialized
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
