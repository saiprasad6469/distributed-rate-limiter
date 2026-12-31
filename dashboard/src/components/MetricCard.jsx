
import {
  Activity,
  CheckCircle,
  ShieldAlert,
  Zap
} from "lucide-react";

const iconMap = {
  activity: Activity,
  allowed: CheckCircle,
  blocked: ShieldAlert,
  speed: Zap,
};

export default function MetricCard({
  title,
  value,
  subtitle,
  icon,
  color,
}) {
  const Icon = iconMap[icon];

  return (
    <div className="rounded-xl border border-slate-700
      bg-slate-900 p-5 shadow-lg
      transition duration-300 hover:border-slate-500">

      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">
          {title}
        </p>

        <div className={`rounded-lg p-2 ${color}`}>
          {Icon && <Icon size={21} />}
        </div>
      </div>

      <h2 className="mt-5 text-3xl font-bold text-white">
        {value}
      </h2>

      <p className="mt-2 text-sm text-slate-400">
        {subtitle}
      </p>
    </div>
  );
}
