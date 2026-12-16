import React, { useState, useEffect } from 'react';
import { Clock, ChevronRight, Zap } from 'lucide-react';

import { calculateTunnelTolls, getHKDate } from '../utils/tunnelTolls';

export { calculateTunnelTolls };

interface TunnelFeeBarProps {
  onOpenTunnelDashboard?: () => void;
  className?: string;
}

interface TunnelStatus {
  whc: number;
  cht: number;
  ehc: number;
  periodLabel: string;
  isPeak: boolean;
  isOffPeak: boolean;
  isNormal: boolean;
  isTransition: boolean;
  countdownText: string;
  isHoliday: boolean;
}

// 實時計算香港三隧收費與下個時段倒數 (私家車分時段收費)
export function getTunnelRealtimeInfo(now: Date = new Date()): TunnelStatus {
  const hkDate = getHKDate(now);
  const { whc, cht, ehc, period } = calculateTunnelTolls(hkDate);

  const dayOfWeek = hkDate.getDay(); // 0: Sun, 1-6: Mon-Sat
  const isHoliday = dayOfWeek === 0;
  const mins = hkDate.getHours() * 60 + hkDate.getMinutes();

  const formatCountdown = (diffMins: number, targetName: string) => {
    if (diffMins <= 0) return `即將進入${targetName}`;
    if (diffMins < 60) return `距${targetName}尚餘 ${diffMins} 分鐘`;
    const h = Math.floor(diffMins / 60);
    const m = diffMins % 60;
    return m > 0 ? `距${targetName}尚餘 ${h} 小時 ${m} 分鐘` : `距${targetName}尚餘 ${h} 小時`;
  };

  const isPeak = period === '早上繁忙時段' || period === '傍晚繁忙時段';
  const isOffPeak = period === '非繁忙時段';
  const isNormal = period === '一般時段' || period === '假日一般時段';
  const isTransition = !isPeak && !isOffPeak && !isNormal;

  let countdownText = '';
  if (isHoliday) {
    if (mins < 10 * 60) {
      countdownText = formatCountdown(10 * 60 - mins, '過渡時段');
    } else if (mins < 10 * 60 + 15) {
      countdownText = formatCountdown(10 * 60 + 15 - mins, '假日一般時段($36/$30)');
    } else if (mins < 19 * 60 + 15) {
      countdownText = formatCountdown(19 * 60 + 15 - mins, '非繁忙減價過渡');
    } else if (mins < 19 * 60 + 30) {
      countdownText = formatCountdown(19 * 60 + 30 - mins, '非繁忙時段($20)');
    } else {
      countdownText = '假日夜間非繁忙 (全線 $20)';
    }
  } else {
    if (mins < 7 * 60 + 30) {
      countdownText = formatCountdown(7 * 60 + 30 - mins, '早上過渡加價');
    } else if (mins < 8 * 60 + 8) {
      countdownText = formatCountdown(8 * 60 + 8 - mins, '早上繁忙時段($60/$40)');
    } else if (mins < 10 * 60 + 15) {
      countdownText = formatCountdown(10 * 60 + 15 - mins, '一般時段減價過渡');
    } else if (mins < 10 * 60 + 43) {
      countdownText = formatCountdown(10 * 60 + 43 - mins, '一般時段(全線$30)');
    } else if (mins < 16 * 60 + 30) {
      countdownText = formatCountdown(16 * 60 + 30 - mins, '傍晚過渡加價');
    } else if (mins < 16 * 60 + 58) {
      countdownText = formatCountdown(16 * 60 + 58 - mins, '傍晚繁忙時段($60/$40)');
    } else if (mins < 19 * 60) {
      countdownText = formatCountdown(19 * 60 - mins, '晚間減價過渡');
    } else if (mins < 19 * 60 + 30) {
      countdownText = formatCountdown(19 * 60 + 30 - mins, '非繁忙時段($20)');
    } else {
      countdownText = '夜間非繁忙時段 (全線 $20)';
    }
  }

  return {
    whc,
    cht,
    ehc,
    periodLabel: period,
    isPeak,
    isOffPeak,
    isNormal,
    isTransition,
    countdownText,
    isHoliday
  };
}

// 輔助顏色分配：便宜綠、適中藍/黃、昂貴橙紅
function getTollColorClass(toll: number): { text: string; bg: string; border: string } {
  if (toll <= 20) {
    return {
      text: 'text-[#d4ff00]',
      bg: 'bg-[#d4ff00]/10',
      border: 'border-[#d4ff00]/30'
    };
  }
  if (toll <= 30) {
    return {
      text: 'text-sky-400',
      bg: 'bg-sky-400/10',
      border: 'border-sky-400/30'
    };
  }
  if (toll <= 36) {
    return {
      text: 'text-amber-400',
      bg: 'bg-amber-400/10',
      border: 'border-amber-400/30'
    };
  }
  return {
    text: 'text-[#ff453a]',
    bg: 'bg-[#ff453a]/15',
    border: 'border-[#ff453a]/40'
  };
}

export const TunnelFeeBar: React.FC<TunnelFeeBarProps> = ({ onOpenTunnelDashboard, className = '' }) => {
  const [status, setStatus] = useState<TunnelStatus>(() => getTunnelRealtimeInfo());

  useEffect(() => {
    // 每 20 秒自動刷新一次
    const timer = setInterval(() => {
      setStatus(getTunnelRealtimeInfo());
    }, 20000);
    return () => clearInterval(timer);
  }, []);

  const whcStyle = getTollColorClass(status.whc);
  const chtStyle = getTollColorClass(status.cht);
  const ehcStyle = getTollColorClass(status.ehc);

  return (
    <div
      onClick={onOpenTunnelDashboard}
      role="button"
      tabIndex={0}
      title="點擊查看三隧分時段收費與即時行車時間"
      className={`group relative overflow-hidden rounded-xl bg-[#09090b]/95 border border-white/10 hover:border-white/20 p-2.5 sm:px-3.5 sm:py-2.5 shadow-md transition-all cursor-pointer select-none ${className}`}
    >
      {/* 頂部極細發光條 */}
      <div 
        className="absolute top-0 left-0 right-0 h-[2px] transition-colors"
        style={{
          background: status.isPeak 
            ? 'linear-gradient(90deg, #ff453a 0%, #ff9f0a 100%)' 
            : status.isOffPeak 
              ? 'linear-gradient(90deg, #d4ff00 0%, #22c55e 100%)' 
              : 'linear-gradient(90deg, #38bdf8 0%, #a855f7 100%)'
        }}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        {/* 左側：標題、時段標籤、倒數提示 */}
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="w-2 h-2 rounded-full animate-pulse" 
              style={{
                backgroundColor: status.isPeak ? '#ff453a' : status.isOffPeak ? '#d4ff00' : '#38bdf8'
              }}
            />
            <span className="text-[11px] font-mono font-bold tracking-tight text-white/90">
              三隧分時段收費
            </span>
          </div>

          <span 
            className={`text-[10px] font-mono px-1.5 py-0.5 rounded border leading-none shrink-0 ${
              status.isPeak 
                ? 'bg-[#ff453a]/15 text-[#ff453a] border-[#ff453a]/30' 
                : status.isOffPeak 
                  ? 'bg-[#d4ff00]/15 text-[#d4ff00] border-[#d4ff00]/30' 
                  : 'bg-sky-400/15 text-sky-300 border-sky-400/30'
            }`}
          >
            {status.periodLabel}
          </span>

          <div className="flex items-center gap-1 text-[11px] font-mono text-white/60 truncate">
            <Clock size={11} className="text-white/40 shrink-0" />
            <span className="truncate">{status.countdownText}</span>
          </div>
        </div>

        {/* 右側：西隧、紅隧、東隧 當前收費膠囊 + [ 查看全港過海時間 ❯ ] */}
        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            {/* 西隧 */}
            <div className={`px-2 py-0.5 rounded-md border flex items-center gap-1 font-mono text-[11px] font-bold ${whcStyle.bg} ${whcStyle.border} ${whcStyle.text}`}>
              <span className="text-[9px] font-normal opacity-70">西</span>
              <span>${status.whc}</span>
            </div>

            {/* 紅隧 */}
            <div className={`px-2 py-0.5 rounded-md border flex items-center gap-1 font-mono text-[11px] font-bold ${chtStyle.bg} ${chtStyle.border} ${chtStyle.text}`}>
              <span className="text-[9px] font-normal opacity-70">紅</span>
              <span>${status.cht}</span>
            </div>

            {/* 東隧 */}
            <div className={`px-2 py-0.5 rounded-md border flex items-center gap-1 font-mono text-[11px] font-bold ${ehcStyle.bg} ${ehcStyle.border} ${ehcStyle.text}`}>
              <span className="text-[9px] font-normal opacity-70">東</span>
              <span>${status.ehc}</span>
            </div>
          </div>

          <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyber-green/10 hover:bg-cyber-green/20 border border-cyber-green/30 text-cyber-green font-mono text-[10px] sm:text-xs font-bold transition-all shrink-0 shadow-[0_0_10px_rgba(204,255,0,0.15)] group-hover:scale-105">
            <span className="hidden sm:inline">查看全港過海時間</span>
            <span className="sm:hidden">過海時間</span>
            <ChevronRight size={13} className="text-cyber-green group-hover:translate-x-0.5 transition-transform" />
          </div>
        </div>
      </div>
    </div>
  );
};
