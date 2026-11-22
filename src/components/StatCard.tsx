import React from 'react';

type StatCardProps = {
  title: string;
  value: string;
  subtitle?: string;
  icon: React.ReactNode;
  iconBg?: string;
  accentColor?: string;
  trend?: {
    value: string;
    isPositive?: boolean;
  };
  onClick?: () => void;
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  iconBg = 'bg-teal-50 text-teal-600',
  accentColor,
  trend,
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between gap-3 min-w-0 overflow-hidden ${
        onClick ? 'cursor-pointer hover:border-teal-300' : ''
      }`}
    >
      {/* Top row: Title & Icon badge */}
      <div className="flex items-center justify-between gap-3 min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 truncate">
          {title}
        </p>
        <div className={`p-2.5 rounded-xl shrink-0 ${iconBg}`}>{icon}</div>
      </div>

      {/* Main Value: full card width so large currency figures never overflow */}
      <div className="min-w-0">
        <h3
          title={value}
          className={`text-xl sm:text-2xl font-black tracking-tight tabular-nums leading-tight break-words ${
            accentColor || 'text-slate-900'
          }`}
        >
          {value}
        </h3>
        {subtitle && (
          <p className="text-xs text-slate-500 mt-1.5 font-medium truncate">
            {subtitle}
          </p>
        )}
        {trend && (
          <div className="flex items-center gap-1.5 mt-2 flex-wrap">
            <span
              className={`text-xs font-bold px-1.5 py-0.5 rounded-md ${
                trend.isPositive
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-rose-50 text-rose-700'
              }`}
            >
              {trend.value}
            </span>
            <span className="text-xs text-slate-400">vs período anterior</span>
          </div>
        )}
      </div>
    </div>
  );
};
