import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, signInWithGoogle, logout, handleRedirectResult, db } from './lib/firebase';
import { getDynamicInvitationCode } from './utils/codeGenerator';
import { useEVStore } from './store/useEVStore';
import { Dashboard } from './components/Dashboard';
import { LogEntryForm } from './components/LogEntryForm';
import { SettingsPage } from './components/Settings';
import { LogsHistory } from './components/LogsHistory';
import { AdminPanel } from './components/AdminPanel';
import { ActivityList } from './components/ActivityList';
import { PollList } from './components/PollList';
import { GroupBuyMarketplace } from './components/GroupBuyMarketplace';
import { ClubPerks } from './components/ClubPerks';
import { MessageList } from './components/MessageList';
import { UserProfileGate } from './components/UserProfileGate';
import { NotificationInit } from './components/NotificationInit';
import { OfflineBanner } from './components/OfflineBanner';
import { CatchUpPrompt } from './components/CatchUpPrompt';
import { ConfirmationModal } from './components/ui/ConfirmationModal';
import { DisclaimerModal } from './components/DisclaimerModal';
import { UserAgreementModal } from './components/UserAgreementModal';
import { PersonalInformationStatementModal } from './components/PersonalInformationStatementModal';
import { HKWeather } from './components/HKWeather';
import { WeatherIcon } from './components/WeatherIcon';
import { getHKOIconUrl, handleHKOIconError } from './utils/weatherIcons';
import { CyberButton } from './components/ui/CyberButton';
import { CyberCard } from './components/ui/CyberCard';
import { ParkingTimerModal } from './components/ParkingTimerModal';
import { RecordEditModal, EditableRecordItem } from './components/RecordEditModal';
import { Plus, User as UserIcon, Car, ChevronDown, Home, FileText, MessageSquare, Sun, AlertTriangle, Clock, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { LogEntry, RecordItem } from './types';
import { Timestamp } from 'firebase/firestore';
import { format } from 'date-fns';
import { useScreenLayout } from './hooks/useScreenLayout';
import { syncLatestVehicleState } from './utils/syncVehicleState';

const getWeatherTip = (warnings: any[]) => {
  const names = warnings.map(w => typeof w === 'string' ? w : w.name).join('');
  
  if (names.includes('八號') || names.includes('九號') || names.includes('十號') || names.includes('黑色暴雨')) {
    return '⚠️ 極端天氣路面極度危險，請尋找安全地方暫泊，非必要切勿駕駛！';
  }
  if (names.includes('季候風') || names.includes('Monsoon')) {
    return '💨 強烈季候風信號生效，風勢強勁，行經昂船洲大橋、青馬大橋及開闊路段時請緊握方向盤，注意橫風！';
  }
  if (names.includes('一號') || names.includes('三號') || names.includes('熱帶氣旋')) {
    return '⚠️ 受熱帶氣旋影響，強風下行經橋面及沿岸切記握緊方向盤，注意安全！';
  }
  if (names.includes('暴雨') || names.includes('雷暴')) {
    return '⚠️ 天雨路滑，請保持安全車距並開啟車燈，小心駕駛！';
  }
  if (names.includes('黃色火災') || names.includes('黃火')) {
    return '🔥 黃色火災危險警告生效，天氣乾燥，郊野切勿留下火種，行車注意車輛散熱！';
  }
  if (names.includes('紅色火災') || names.includes('紅火') || names.includes('火災')) {
    return '🔥 火災危險警告生效，極度乾燥，切勿留下火種，行車注意引擎冷卻與車況！';
  }
  return '⚠️ 請注意路面氣象變化，小心駕駛！';
};

export default function App() {
  const { isDualOrExpanded } = useScreenLayout();
  const [user, setUser] = useState<User | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [view, setView] = useState<'dashboard' | 'entry' | 'settings' | 'history' | 'admin' | 'messages' | 'activityList' | 'pollList' | 'groupBuy' | 'clubPerks'>('dashboard');
  const [editingRecord, setEditingRecord] = useState<EditableRecordItem | null>(null);
  const [saveToast, setSaveToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [showParkingTimer, setShowParkingTimer] = useState(false);
  const [entryInitialData, setEntryInitialData] = useState<any>(null);
  const [showAddActionSheet, setShowAddActionSheet] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const evStore = useEVStore();
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [showVehicleSelector, setShowVehicleSelector] = useState(false);
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const [showUserAgreement, setShowUserAgreement] = useState(false);
  const [showPicsStatement, setShowPicsStatement] = useState(false);
  const [isAgreed, setIsAgreed] = useState(false);
  const [invitationCode, setInvitationCode] = useState('');
  const [isUsingMasterKey, setIsUsingMasterKey] = useState(false);
  const [catchUpData, setCatchUpData] = useState<any>(null);

  // Dynamic month formatting helper
  const getCurrentMonthFormat = () => {
    const d = new Date();
    const monthNum = d.getMonth() + 1;
    const monthStr = monthNum < 10 ? `0${monthNum}` : `${monthNum}`;
    return `${d.getFullYear()}-${monthStr}`;
  };
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  
  const [targetGroupBuyId, setTargetGroupBuyId] = useState<string | null>(null);
  const [activeWeatherWarnings, setActiveWeatherWarnings] = useState<any[]>([]);
  
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    variant: 'danger' | 'info';
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
    variant: 'info'
  });

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (view === 'admin' && !evStore.isAdmin && !evStore.isSubAdmin) {
      setView('dashboard');
    }
  }, [view, evStore.isAdmin, evStore.isSubAdmin]);

  useEffect(() => {
    const checkRedirect = async () => {
      try {
        const result = await handleRedirectResult();
        if (result?.user) {
          console.log('Redirect result successful:', result.user.email);
        }
      } catch (error: any) {
        console.error('Redirect login error:', error);
        if (error.code === 'auth/unauthorized-domain') {
          const domain = window.location.hostname;
          alert(`登錄失敗：未授權的網域。\n\n請在 Firebase 控制台將「${domain}」加入「授權網域」列表。\n\n路徑：Firebase Console > Authentication > Settings > Authorized domains`);
        } else if (error.code === 'auth/network-request-failed') {
          alert('登錄失敗：網絡請求失敗。請檢查網絡連接或 Firebase 設定。');
        } else {
          alert('登錄發生錯誤: ' + (error.message || '未知錯誤'));
        }
      }
    };
    checkRedirect();

    const unsubscribe = onAuthStateChanged(auth, (u) => {
      console.log('Auth state changed:', u ? `Logged in as ${u.email}` : 'Logged out');
      setUser(u);
      setIsInitializing(false);
      if (!u) {
        setView('dashboard');
        setEditingRecord(null);
      }
    });

    return () => unsubscribe();
  }, []);

  const handleAccountDeletion = async () => {
    try {
      await evStore.deleteAccount();
      // On success, reset UI state
      setUser(null);
      setView('dashboard');
      window.location.reload(); // Refresh to clean everything
    } catch (error: any) {
      alert('刪除失敗: ' + error.message);
    }
  };

  const handleLogin = async () => {
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    try {
      const result = await signInWithGoogle();
      if (result && result.user) {
        const userUid = result.user.uid;
        const userDoc = await getDoc(doc(db, "userProfiles", userUid));
        const userData = userDoc.data();
        
        // 🔒 核心安全防線：如果用戶使用了萬能應急鑰匙，但其資料庫角色不是最高 'admin'
        if (isUsingMasterKey && (!userData || userData.role !== 'admin')) {
          await logout();
          alert("⚠️ 權限拒絕：此萬能應急鑰匙僅限最高管理員 (主 Admin) 之綁定帳戶使用。次級管理員或普通會員請使用當期兩週隨機碼登記/登入。");
          return;
        }
      }
    } catch (error: any) {
      console.error('Login error:', error);
      if (error.code === 'auth/unauthorized-domain') {
        const domain = window.location.hostname;
        alert(`登錄失敗：未授權的網域。\n\n請在 Firebase 控制台將「${domain}」加入「授權網域」列表。\n\n路徑：Firebase Console > Authentication > Settings > Authorized domains`);
      } else if (error.code === 'auth/popup-closed-by-user') {
        console.log('Login popup closed by user');
      } else {
        alert('登錄發生錯誤: ' + (error.message || '未知錯誤'));
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const isActuallyInitializing = isInitializing || (user && evStore.profileLoading);

  if (isActuallyInitializing) {
    return (
      <div className="min-h-screen bg-cyber-bg flex flex-col items-center justify-center p-6 text-center space-y-6">
        <div className="relative">
          <div className="w-20 h-20 bg-cyber-green/5 border border-cyber-green/20 rounded-2xl flex items-center justify-center animate-pulse">
            <Car size={40} className="text-cyber-green/40" />
          </div>
          <div className="absolute inset-0 border-2 border-cyber-green/30 rounded-2xl animate-ping opacity-20" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-mono font-bold tracking-widest text-cyber-green cyber-text-glow">INITIALIZING</h1>
          <div className="flex gap-1 justify-center">
            {[1, 2, 3].map(i => (
              <motion.div 
                key={i}
                animate={{ opacity: [1, 0.3, 1] }}
                transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.2 }}
                className="w-1.5 h-1.5 bg-cyber-green shadow-[0_0_8px_#CCFF00]" 
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  const handleUpdateLog = async (logId: string, newData: any) => {
    // 🔐 全端一體化安全鎖：若不是最高管理員且在 Admin 後台，強制欄截核心紀錄篡改行為
    if (evStore.userProfile?.role !== 'admin' && view === 'admin') {
      alert("對不起，只有最高管理員（主 Admin）有權更改或刪除此歷史紀錄！");
      return;
    }

    const logIndex = evStore.logs.findIndex((l) => l.id === logId);
    if (logIndex === -1) {
      throw new Error('找不到該筆行車記錄，請重新整理後再試。');
    }

    const currentLog = evStore.logs[logIndex];
    const prevLog = evStore.logs[logIndex + 1]; // logs are desc by timestamp, so i+1 is older
    const nextLog = evStore.logs[logIndex - 1]; // i-1 is newer

    let distance = currentLog.distance;
    let batteryDiff = currentLog.batteryDiff;

    // Recalculate current log's relative values
    if (newData.odometer !== undefined && prevLog) {
      distance = newData.odometer - prevLog.odometer;
    }
    if (newData.batteryPercent !== undefined && prevLog) {
      batteryDiff = prevLog.batteryPercent - newData.batteryPercent;
    }

    try {
      // Save current log update
      await evStore.updateLog(logId, { ...newData, distance, batteryDiff });

      // If there's a newer log, update its relative values based on our new data
      if (nextLog && newData.timestamp === undefined) { 
        const nextDistance = nextLog.odometer - (newData.odometer ?? currentLog.odometer);
        const nextBatteryDiff = (newData.batteryPercent ?? currentLog.batteryPercent) - nextLog.batteryPercent;
        await evStore.updateLog(nextLog.id, { distance: nextDistance, batteryDiff: nextBatteryDiff });
      }

      // Compute updated logs list and sync latest ODO & SOC across userProfile and vehicle
      const updatedLogs = evStore.logs.map(l =>
        l.id === logId
          ? {
              ...l,
              ...newData,
              odo: newData.odometer ?? newData.odo ?? l.odo,
              odometer: newData.odometer ?? newData.odo ?? l.odometer,
              soc: newData.batteryPercent ?? newData.soc ?? l.soc,
              batteryPercent: newData.batteryPercent ?? newData.soc ?? l.batteryPercent
            }
          : l
      );
      await syncLatestVehicleState(evStore.records, evStore.updateUserProfile, {
        logsList: updatedLogs,
        vehicleId: evStore.vehicle?.id,
        updateVehicle: evStore.updateVehicle
      });
    } catch (error) {
      console.error('Update consistent log error:', error);
      throw error;
    }
  };

  const handleDeleteLog = async (logId: string) => {
    // 🔐 全端一體化安全鎖：若不是最高管理員且在 Admin 後台，強制欄截核心紀錄刪除行為
    if (evStore.userProfile?.role !== 'admin' && view === 'admin') {
      alert("對不起，只有最高管理員（主 Admin）有權更改或刪除此歷史紀錄！");
      return;
    }

    const logIndex = evStore.logs.findIndex((l) => l.id === logId);
    if (logIndex === -1) return;

    const nextLog = evStore.logs[logIndex - 1];
    const prevLog = evStore.logs[logIndex + 1];

    try {
      await evStore.deleteLog(logId);

      // If we deleted a log in the middle, the next log's distance needs to be recalculated
      if (nextLog && prevLog) {
        const nextDistance = nextLog.odometer - prevLog.odometer;
        const nextBatteryDiff = prevLog.batteryPercent - nextLog.batteryPercent;
        await evStore.updateLog(nextLog.id, { distance: nextDistance, batteryDiff: nextBatteryDiff });
      } else if (nextLog && !prevLog) {
        // Deleted the very first log
        await evStore.updateLog(nextLog.id, { distance: 0, batteryDiff: 0 });
      }

      // Compute remaining logs and sync latest ODO & SOC across userProfile and vehicle
      const remainingLogs = evStore.logs.filter((l) => l.id !== logId);
      await syncLatestVehicleState(evStore.records, evStore.updateUserProfile, {
        logsList: remainingLogs,
        vehicleId: evStore.vehicle?.id,
        updateVehicle: evStore.updateVehicle
      });
    } catch (error) {
      console.error('Delete log error:', error);
      throw error;
    }
  };

  const handleSaveRecordOrLog = async (data: any) => {
    // If it's a categorized expense/charging record
    if (data.type) {
      const recId = await evStore.addRecord(data);
      return { logId: recId };
    }
    const result = await evStore.addLog(data);
    if (result && result.catchUpInfo) {
      // Small delay to allow the form's success message to be seen
      setTimeout(() => {
        setCatchUpData(result.catchUpInfo);
        setView('dashboard'); // Close the entry form
      }, 100);
    }
    return result;
  };

  const handleTimerSettle = (details: {
    type: 'parking' | 'charging';
    durationMinutes: number;
    durationText: string;
    location: string;
    notes: string;
  }) => {
    setShowParkingTimer(false);
    setEntryInitialData({
      type: details.type,
      location: details.location,
      notes: details.notes
    });
    setView('entry');
  };

  const handleLogoutAttempt = () => {
    setConfirmModal({
      isOpen: true,
      title: '系統登出',
      message: '確定要登出並結束目前工作階段嗎？',
      variant: 'danger',
      onConfirm: () => {
        logout();
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
      }
    });
  };

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-cyber-bg flex flex-col items-center justify-center p-6 text-center space-y-6">
        <div className="relative">
          <div className="w-20 h-20 bg-cyber-green/5 border border-cyber-green/20 rounded-2xl flex items-center justify-center animate-pulse">
            <Car size={40} className="text-cyber-green/40" />
          </div>
          <div className="absolute inset-0 border-2 border-cyber-green/30 rounded-2xl animate-ping opacity-20" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-mono font-bold tracking-widest text-cyber-green cyber-text-glow">INITIALIZING</h1>
          <div className="flex gap-1 justify-center">
            {[1, 2, 3].map(i => (
              <motion.div 
                key={i}
                animate={{ opacity: [1, 0.3, 1] }}
                transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.2 }}
                className="w-1.5 h-1.5 bg-cyber-green shadow-[0_0_8px_#CCFF00]" 
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    const MASTER_ADMIN_KEY = "Smart5_Effortless_Admin!";
    const currentCarOwnerCode = getDynamicInvitationCode();
    const isCodeCorrect = invitationCode.trim() === currentCarOwnerCode || invitationCode.trim() === MASTER_ADMIN_KEY;
    const canSubmitGoogle = isCodeCorrect && isAgreed;

    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center space-y-12">
        <div className="space-y-4">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-24 h-24 mx-auto bg-cyber-green/10 rounded-3xl flex items-center justify-center border border-cyber-green/30 cyber-glow"
          >
            <Car size={48} className="text-cyber-green" />
          </motion.div>
          <h1 className="text-5xl font-mono font-black italic uppercase tracking-tighter cyber-text-glow">
            Smart5 Owners<span className="text-cyber-green">.</span>
          </h1>
          <p className="text-[10px] uppercase tracking-[0.4em] opacity-40 tech-font">智能電動車記錄系統</p>
        </div>

        <CyberCard className="w-full max-w-sm border-cyber-line/50 shadow-2xl">
          <div className="space-y-6">
            <div className="text-xs uppercase tracking-[0.2em] text-white/50 leading-relaxed font-light">
              透過極簡的手動輸入，量化電動車帶來的<br />
              <span className="text-cyber-green cyber-text-glow font-bold">「省錢感」</span>與<span className="text-cyber-green cyber-text-glow font-bold">「成就感」</span>
            </div>

            {/* 【階段一：邀請碼攔截】 */}
            <div className="space-y-2 text-left">
              <label className="text-[10px] font-mono font-bold tracking-widest text-[#A3E635] uppercase">
                [ 🔒 請輸入 Smart #5 車會官方群組邀請碼 ]
              </label>
              <div className="relative flex items-center gap-2 px-3 py-3 bg-white/5 border border-white/10 rounded-xl focus-within:border-cyber-green/50 transition-all">
                <input
                  type="text"
                  placeholder="請輸入官方群組暗號 / INVITATION CODE"
                  value={invitationCode}
                  onChange={(e) => {
                    const val = e.target.value;
                    setInvitationCode(val);
                    setIsUsingMasterKey(val.trim() === MASTER_ADMIN_KEY);
                  }}
                  className="flex-1 bg-transparent border-none outline-none text-white font-mono text-xs placeholder:text-white/20 tracking-wider"
                />
              </div>
              
              {invitationCode.trim() !== "" && !isCodeCorrect && (
                <p className="text-[11px] text-red-400 font-mono leading-relaxed">
                  ❌ 邀請碼不正確，本系統僅限 Smart #5 實名車主使用。
                </p>
              )}
            </div>

            {/* 【階段二：法律與保安條款勾選】 (當邀請碼正確時解鎖) */}
            <AnimatePresence>
              {isCodeCorrect && (
                <motion.div 
                  initial={{ opacity: 0, height: 0, y: 10 }}
                  animate={{ opacity: 1, height: 'auto', y: 0 }}
                  exit={{ opacity: 0, height: 0, y: 10 }}
                  className="space-y-4"
                >
                  <div className="flex gap-2.5 items-start text-left bg-white/[0.02] border border-white/5 p-3.5 rounded-xl">
                    <input 
                      type="checkbox" 
                      id="login-agreement-checkbox"
                      checked={isAgreed}
                      onChange={(e) => setIsAgreed(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-white/10 bg-black text-[#A3E635] focus:ring-0 focus:ring-offset-0 cursor-pointer accent-[#A3E635]"
                    />
                    <label htmlFor="login-agreement-checkbox" className="text-[11px] leading-relaxed text-gray-300 select-none cursor-pointer">
                      我已充分閱讀、理解並無條件同意 Smart5 Owners 的
                      <button 
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setShowUserAgreement(true);
                        }}
                        className="text-cyber-green hover:underline font-bold px-0.5"
                        id="open-user-agreement-btn"
                      >
                        《用戶服務協議》
                      </button>
                      、
                      <button 
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setShowDisclaimer(true);
                        }}
                        className="text-cyber-green hover:underline font-bold px-0.5"
                        id="open-disclaimer-btn"
                      >
                        《版權及免責聲明》
                      </button>
                      及
                      <button 
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setShowPicsStatement(true);
                        }}
                        className="text-cyber-green hover:underline font-bold px-0.5"
                        id="open-pics-btn"
                      >
                        《個人資料收集聲明》
                      </button>
                      。
                    </label>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* 【階段三：解鎖 Google 授權註冊】 */}
            <CyberButton 
              onClick={handleLogin} 
              className={`w-full py-4 tracking-[0.2em] transition-all font-mono font-bold text-xs ${
                canSubmitGoogle 
                  ? 'bg-cyber-green text-black border-cyber-green shadow-[0_0_15px_rgba(163,230,53,0.3)] hover:scale-[1.02]' 
                  : 'bg-white/5 text-white/30 border-white/10 opacity-50 cursor-not-allowed'
              }`}
              disabled={isLoggingIn || !canSubmitGoogle}
            >
              {isLoggingIn ? '正在登錄...' : '🏎️ 開始同步我的數據 (Google 登入)'}
            </CyberButton>

            <div className="text-[10px] text-white/30 leading-relaxed max-w-[280px] mx-auto text-center flex flex-wrap justify-center gap-1.5 pt-1">
              <span>快捷連結：</span>
              <button 
                type="button"
                onClick={() => setShowUserAgreement(true)}
                className="text-cyber-green/60 hover:text-cyber-green hover:underline transition-all"
              >
                [用戶協議]
              </button>
              <button 
                type="button"
                onClick={() => setShowDisclaimer(true)}
                className="text-cyber-green/60 hover:text-cyber-green hover:underline transition-all"
              >
                [免責聲明]
              </button>
              <button 
                type="button"
                onClick={() => setShowPicsStatement(true)}
                className="text-cyber-green/60 hover:text-cyber-green hover:underline transition-all"
              >
                [收集個人資料聲明]
              </button>
            </div>
          </div>
        </CyberCard>
        
        <footer className="mt-8 text-center space-y-2">
          <p className="text-[10px] text-white/20 font-mono tracking-widest uppercase">
            Powered by <a href="https://effortless.com.hk/" target="_blank" rel="noopener noreferrer" className="hover:text-cyber-green transition-colors decoration-cyber-green/30 underline-offset-2 underline">Effortless Production Limited</a>
          </p>
          <button 
            onClick={() => setShowDisclaimer(true)}
            className="block w-full text-[9px] text-white/10 font-mono tracking-widest uppercase hover:text-white/30 transition-colors"
          >
            Copyright © 2026 Effortless Production Limited. All Rights Reserved.
          </button>
        </footer>
      </div>
    );
  }

  if ((evStore.isAdmin || evStore.isSubAdmin) && view === 'admin') {
    return (
      <AdminPanel 
        fleetData={evStore.fleetData}
        parkingLots={evStore.parkingLots}
        allProfiles={evStore.allProfiles}
        groupBuys={evStore.groupBuys}
        clubPerks={evStore.clubPerks}
        auditLogs={evStore.auditLogs}
        isAdmin={evStore.isAdmin}
        isSubAdmin={evStore.isSubAdmin}
        isRoleLoading={evStore.profileLoading}
        onUpdateLog={handleUpdateLog}
        onDeleteLog={handleDeleteLog}
        onAddActivity={evStore.addActivity}
        onUpdateActivity={evStore.updateActivity}
        onDeleteActivity={evStore.deleteActivity}
        onAddPoll={evStore.addPoll}
        onUpdatePoll={evStore.updatePoll}
        onDeletePoll={evStore.deletePoll}
        onUpdateMemberRole={evStore.updateMemberRole}
        onUpdateMemberPlate={evStore.adminUpdateMemberPlate}
        onDeleteMember={evStore.deleteMember}
        onApprovePendingMember={evStore.approvePendingMember}
        onRejectPendingMember={evStore.rejectPendingMember}
        onClearActivities={evStore.clearAllActivities}
        onClearPolls={evStore.clearAllPolls}
        onUpdateRegistration={evStore.updateRegistration}
        onAdminRestoreRegistration={evStore.adminRestoreRegistration}
        onAddParkingLot={evStore.addParkingLot}
        onUpdateParkingLot={evStore.updateParkingLot}
        onDeleteParkingLot={evStore.deleteParkingLot}
        onAddChargingFeedback={evStore.addChargingFeedback}
        onAddGroupBuy={evStore.addGroupBuy}
        onUpdateGroupBuy={evStore.updateGroupBuy}
        onDeleteGroupBuy={evStore.deleteGroupBuy}
        onUpdateGroupBuyPickupStatus={evStore.updateGroupBuyPickupStatus}
        onUpdateGroupBuyPaymentStatus={evStore.updateGroupBuyPaymentStatus}
        onAddPerk={evStore.addClubPerk}
        onUpdatePerk={evStore.updateClubPerk}
        onDeletePerk={evStore.deleteClubPerk}
        userProfile={evStore.userProfile}
        onUpdateProfile={evStore.updateUserProfile}
        onDeleteVehicle={evStore.deleteVehicle}
        onAddNotification={evStore.addNotification}
        onClearSystemNotifications={evStore.clearAllSystemNotifications}
        onClose={() => setView('dashboard')}
      />
    );
  }

  return (
    <div className={`min-h-screen ${view === 'admin' ? '' : isDualOrExpanded ? 'max-w-6xl mx-auto' : 'max-w-md mx-auto'} bg-cyber-bg relative overflow-hidden flex flex-col`}>
      <UserProfileGate 
        user={user} 
        userProfile={evStore.userProfile} 
        profileLoading={evStore.profileLoading}
        onUpdateProfile={evStore.updateUserProfile}
      >
        <OfflineBanner />
        <NotificationInit />
        {/* Background decorations */}
      <div className="absolute top-0 left-0 w-full h-full pointer-events-none opacity-20">
        <div className="absolute -top-24 -left-24 w-64 h-64 bg-cyber-green/10 blur-[100px]" />
        <div className="absolute top-1/2 -right-32 w-80 h-80 bg-cyber-green/10 blur-[120px]" />
      </div>

      {/* Header */}
      <header className="p-8 flex justify-between items-center relative">
        <div className="flex items-center gap-4 flex-1">
          <div className="w-10 h-10 cyber-border flex items-center justify-center rounded-lg bg-cyber-green/5 overflow-hidden p-1">
            <img 
              src="https://effortless.com.hk/wp-content/uploads/2026/05/Smart5-owners-club-HK-logo-1-768x700.png" 
              alt="Smart5 Club Logo" 
              className="w-full h-full object-contain"
            />
          </div>
          <div className="flex-1 min-w-0 relative">
            <button 
              onClick={() => evStore.vehicles.length > 0 && setShowVehicleSelector(!showVehicleSelector)}
              className={`flex items-center gap-2 text-left transition-opacity ${evStore.vehicles.length > 0 ? 'hover:opacity-70' : 'cursor-default'}`}
            >
              <h1 className="text-xl font-bold tracking-tighter cyber-text-glow leading-none truncate">
                {evStore.vehicle?.name || (evStore.loading ? '正在載入...' : '請新增車輛')}<span className="text-cyber-green">.</span>
              </h1>
              {evStore.vehicles.length > 0 && (
                <ChevronDown size={14} className={`text-cyber-green transition-transform duration-300 ${showVehicleSelector ? 'rotate-180' : ''}`} />
              )}
            </button>
            <p className="text-[9px] uppercase tracking-[0.2em] opacity-40 font-mono flex gap-2 items-center">
              <span>{evStore.vehicle?.plate || (evStore.loading ? 'FETCHING' : 'OFFLINE')}</span>
              {evStore.vehicle?.batteryCapacity ? (
                <span className="text-cyber-green/60">[{evStore.vehicle.batteryCapacity}kWh]</span>
              ) : null}
            </p>

            {/* Vehicle Selector Dropdown */}
            <AnimatePresence>
              {showVehicleSelector && (
                <>
                  <div 
                    className="fixed inset-0 z-[-1]" 
                    onClick={() => setShowVehicleSelector(false)} 
                  />
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="absolute top-10 left-0 w-48 bg-cyber-bg/95 border border-white/10 rounded-xl overflow-hidden shadow-2xl backdrop-blur-xl z-50 p-1"
                  >
                    {evStore.vehicles.map(v => (
                      <button
                        key={v.id}
                        onClick={() => {
                          evStore.setSelectedVehicleId(v.id);
                          setShowVehicleSelector(false);
                        }}
                        className={`w-full px-4 py-3 text-left rounded-lg transition-colors flex flex-col gap-0.5 ${evStore.selectedVehicleId === v.id ? 'bg-cyber-green/10 text-cyber-green' : 'hover:bg-white/5 text-white/70'}`}
                      >
                        <span className="text-xs font-bold font-mono uppercase tracking-wider">{v.name}</span>
                        <span className="text-[8px] opacity-40 font-mono">{v.plate}</span>
                      </button>
                    ))}
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="flex flex-col items-end">
            <HKWeather 
              onWarningsUpdate={setActiveWeatherWarnings}
            />
            <div className="flex items-center gap-1.5 mt-1">
              <span className="text-[14px] font-mono font-black text-white leading-none tracking-tighter">
                {currentTime.toLocaleTimeString('zh-HK', { hour12: false, hour: '2-digit', minute: '2-digit' })}
              </span>
              <span className="w-1 h-3 bg-white/10" />
              <span className="text-[9px] font-mono text-white/40 uppercase tracking-widest leading-none">
                {currentTime.toLocaleDateString('zh-HK', { month: 'short', day: 'numeric' })}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-6 pb-24 relative overflow-y-auto">
        <AnimatePresence mode="wait">
          {!evStore.vehicle && !evStore.loading && view !== 'settings' ? (
            <motion.div
              key="no-vehicle"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="h-full flex flex-col items-center justify-center space-y-8 text-center"
            >
              <div className="w-20 h-20 bg-cyber-green/5 border border-cyber-green/20 rounded-2xl flex items-center justify-center">
                <Car size={40} className="text-cyber-green/40" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-mono font-bold uppercase">尚無車輛資訊</h3>
                <p className="text-xs text-white/40 uppercase tracking-widest leading-relaxed">
                  請先在設定中新增您的電動車<br />以開始記錄數據
                </p>
              </div>
              <CyberButton onClick={() => setView('settings')} className="px-8">
                前往設定
              </CyberButton>
            </motion.div>
          ) : view === 'dashboard' ? (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
            >
              {(() => {
                if (!activeWeatherWarnings || activeWeatherWarnings.length === 0) return null;

                const hasRedOrBlackRain = activeWeatherWarnings.some(w => {
                  const name = typeof w === 'string' ? w : (w?.name || '');
                  return name.includes('紅色暴雨') || name.includes('黑色暴雨');
                });
                const isExtremeDanger = activeWeatherWarnings.some(w => {
                  const name = typeof w === 'string' ? w : (w?.name || '');
                  return name.includes('黑色暴雨') || 
                         name.includes('八號') || 
                         name.includes('九號') || 
                         name.includes('十號');
                });

                const warningTips = getWeatherTip(activeWeatherWarnings);

                return (
                  <motion.div 
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`mb-5 p-4 rounded-xl backdrop-blur-sm transition-all duration-300 flex items-start gap-3 ${
                      hasRedOrBlackRain 
                        ? "border-2 border-red-500 bg-red-500/15 shadow-[0_0_25px_rgba(239,68,68,0.3)]" 
                        : "border border-red-500/30 bg-red-500/5 shadow-[0_0_15px_rgba(239,68,68,0.05)]"
                    }`}
                  >
                    <AlertTriangle 
                      className={`shrink-0 ${
                        hasRedOrBlackRain 
                          ? "text-red-400 animate-[bounce_1s_infinite] scale-110 drop-shadow-[0_0_8px_#ef4444]" 
                          : "text-red-500 animate-pulse mt-1"
                      }`} 
                      size={18} 
                    />
                    <div className="space-y-1.5 flex-1">
                      <div className={`text-[10px] uppercase tracking-widest font-mono font-bold ${
                        hasRedOrBlackRain ? "text-red-400 drop-shadow-[0_0_4px_rgba(239,68,68,0.4)]" : "text-red-500"
                      }`}>
                        極端氣象智行提醒 ｜ WEATHER WARNING ALERT
                      </div>
                      
                      <div className={`text-xs leading-relaxed ${
                        hasRedOrBlackRain 
                          ? "text-white font-black text-[13px] drop-shadow-[0_0_6px_rgba(255,255,255,0.3)]" 
                          : "text-white/95 font-semibold"
                      }`}>
                        現正生效：
                      </div>

                      <div className="flex flex-wrap items-center gap-3 mt-1">
                        {activeWeatherWarnings.map((w, index) => {
                          const name = typeof w === 'string' ? w : (w?.name || '');
                          const code = typeof w === 'string' ? undefined : w?.code;
                          const subtype = typeof w === 'string' ? undefined : w?.subtype;
                          return (
                            <div key={index} className="flex items-center gap-2">
                              {/* 白底圓角正方形框 (Icon Box) */}
                              <div className="bg-white rounded-[6px] p-0.5 inline-flex items-center justify-center shadow-[0_2px_6px_rgba(0,0,0,0.3)] min-w-8 min-h-8 shrink-0 select-none">
                                <WeatherIcon 
                                  code={code} 
                                  subtype={subtype} 
                                  name={name} 
                                  iconSizeClassName="w-7 h-7"
                                />
                              </div>
                              <span className={hasRedOrBlackRain ? "text-red-300 underline underline-offset-4 decoration-red-500/50 font-black text-[13px]" : "text-white/90 font-bold text-xs"}>
                                {name}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      <p className={`text-xs font-bold mt-2 transition-all ${
                        isExtremeDanger 
                          ? "text-red-400 animate-pulse text-[13px] font-black" 
                          : "text-cyber-green"
                      }`}>
                        {warningTips}
                      </p>
                    </div>
                    <div className="text-[8px] font-mono text-white/20 select-none uppercase tracking-tighter self-center hidden sm:block">
                      SHKP SAFEROADS
                    </div>
                  </motion.div>
                );
              })()}
              <Dashboard 
                logs={evStore.logs} 
                records={evStore.records}
                vehicle={evStore.vehicle}
                activities={evStore.activities}
                polls={evStore.polls}
                groupBuys={evStore.groupBuys}
                userProfile={evStore.userProfile}
                onRecordMaintenance={evStore.recordMaintenance}
                onViewAll={() => setView('history')}
                onActivityClick={() => setView('activityList')}
                onPollClick={() => setView('pollList')}
                onGroupBuyClick={() => setView('groupBuy')}
                onClubPerksClick={() => setView('clubPerks')}
                selectedMonth={selectedMonth}
                onSelectMonth={setSelectedMonth}
                onOpenTimer={() => setShowParkingTimer(true)}
                onOpenNewRecord={() => {
                  setEntryInitialData(null);
                  setView('entry');
                }}
              />
            </motion.div>
          ) : view === 'entry' ? (
            <motion.div
              key="entry"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="py-4"
            >
              <h2 className="text-2xl font-mono font-bold uppercase tracking-tight mb-8">
                下車記錄 <span className="text-cyber-green">Log it</span>
              </h2>
              {evStore.vehicle && (
                <LogEntryForm 
                  vehicle={evStore.vehicle} 
                  logs={evStore.logs}
                  onSave={handleSaveRecordOrLog} 
                  onCancel={() => {
                    setEntryInitialData(null);
                    setView('dashboard');
                  }}
                  onOpenTimer={() => setShowParkingTimer(true)}
                  initialData={entryInitialData}
                />
              )}
            </motion.div>
          ) : view === 'activityList' ? (
            <motion.div
              key="activityList"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <ActivityList 
                activities={evStore.activities}
                registrations={evStore.fleetData.registrations}
                userProfile={evStore.userProfile}
                allProfiles={evStore.allProfiles}
                isAdmin={evStore.isAdmin}
                isSubAdmin={evStore.isSubAdmin}
                userId={user.uid}
                onRegister={evStore.registerForActivity}
                onCancelRegistration={evStore.cancelActivityRegistration}
                onAdminRestoreRegistration={evStore.adminRestoreRegistration}
                onDeleteRegistration={evStore.deleteRegistration}
                onClose={() => setView('dashboard')}
                isLoading={evStore.loading}
                onRefresh={evStore.refreshData}
              />
            </motion.div>
          ) : view === 'pollList' ? (
            <motion.div
              key="pollList"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <PollList 
                polls={evStore.polls}
                userId={user.uid}
                onVote={evStore.voteInPoll}
                onClose={() => setView('dashboard')}
              />
            </motion.div>
          ) : view === 'groupBuy' ? (
            <motion.div
              key="groupBuy"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <GroupBuyMarketplace 
                groupBuys={evStore.groupBuys}
                userId={user.uid}
                userEmail={user.email || ''}
                isSubAdmin={evStore.isSubAdmin}
                onRegister={evStore.registerGroupBuy}
                onAddGroupBuy={evStore.addGroupBuy}
                onUpdateGroupBuy={evStore.updateGroupBuy}
                onDeleteGroupBuy={evStore.deleteGroupBuy}
                onClose={() => setView('dashboard')}
                initialTargetId={targetGroupBuyId}
                onClearTargetId={() => setTargetGroupBuyId(null)}
                isLoading={evStore.loading}
                onRefresh={evStore.refreshData}
              />
            </motion.div>
          ) : view === 'clubPerks' ? (
            <motion.div
              key="clubPerks"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <ClubPerks 
                clubPerks={evStore.clubPerks}
                isAdmin={evStore.isSubAdmin}
                onAddPerk={evStore.addClubPerk}
                onUpdatePerk={evStore.updateClubPerk}
                onDeletePerk={evStore.deleteClubPerk}
                onClose={() => setView('dashboard')}
                isLoading={evStore.loading}
                onRefresh={evStore.refreshData}
              />
            </motion.div>
          ) : view === 'history' ? (
            <motion.div
              key="history"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <LogsHistory 
                logs={evStore.logs} 
                records={evStore.records}
                vehicle={evStore.vehicle}
                onRecordClick={(rec) => setEditingRecord(rec)}
                onClose={() => setView('dashboard')}
                isLoading={evStore.loading}
                selectedMonth={selectedMonth}
                onSelectMonth={setSelectedMonth}
                onOpenTimer={() => setShowParkingTimer(true)}
                onOpenNewRecord={() => {
                  setEntryInitialData(null);
                  setView('entry');
                }}
              />
            </motion.div>
          ) : view === 'messages' ? (
            <motion.div
              key="messages"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <MessageList 
                notifications={evStore.notifications} 
                onMarkAsRead={evStore.markNotificationAsRead}
                onMarkAllRead={evStore.markAllNotificationsAsRead}
                onDelete={evStore.deleteNotification}
                onDeleteAll={evStore.clearAllNotifications}
                onNavigate={(view, id) => {
                  setView(view as any);
                  if (view === 'groupBuy' && id) {
                    setTargetGroupBuyId(id);
                  }
                }}
              />
            </motion.div>
          ) : (
            <motion.div
              key="settings"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
            >
              <SettingsPage 
                user={user}
                userProfile={evStore.userProfile}
                vehicles={evStore.vehicles}
                parkingLots={evStore.parkingLots}
                onUpdate={evStore.updateVehicle}
                onAdd={evStore.addVehicle}
                onDelete={evStore.deleteVehicle}
                onDeleteAccount={evStore.deleteAccount}
                isAdmin={evStore.isAdmin || evStore.isSubAdmin}
                onOpenAdmin={() => setView('admin')}
                onLogout={handleLogoutAttempt}
                onClose={() => setView('dashboard')}
                onAddChargingFeedback={evStore.addChargingFeedback}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <footer className="mt-12 mb-4 text-center space-y-2">
          <p className="text-[10px] text-white/20 font-mono tracking-widest uppercase">
            Powered by <a href="https://effortless.com.hk/" target="_blank" rel="noopener noreferrer" className="hover:text-cyber-green transition-colors decoration-cyber-green/30 underline-offset-2 underline">Effortless Production Limited</a>
          </p>
          <button 
            onClick={() => setShowDisclaimer(true)}
            className="block w-full text-[9px] text-white/10 font-mono tracking-widest uppercase hover:text-white/30 transition-colors"
          >
            Copyright © 2026 Effortless Production Limited. All Rights Reserved.
          </button>
        </footer>
      </main>

      <AnimatePresence>
        {saveToast && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className={`fixed top-5 left-1/2 -translate-x-1/2 z-[10050] px-4 py-2.5 rounded-2xl border font-mono text-xs font-bold shadow-2xl backdrop-blur-xl ${
              saveToast.type === 'error'
                ? 'bg-red-950/90 border-red-500/60 text-red-200'
                : 'bg-zinc-950/90 border-cyber-green/60 text-cyber-green shadow-[0_0_20px_rgba(204,255,0,0.25)]'
            }`}
          >
            {saveToast.message}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editingRecord && (
          <RecordEditModal
            key={editingRecord.id}
            record={editingRecord}
            onSave={async (id, data) => {
              const targetCollection = data.collectionName ?? editingRecord.collectionName ?? (editingRecord._source === 'log' ? 'vehicleLogs' : 'records');
              try {
                if (targetCollection === 'vehicleLogs') {
                  if (data.type === 'driving' || data.type === 'charging') {
                    const recordDateObj = data.recordDate instanceof Date ? data.recordDate : new Date(data.recordDate as any);
                    const safeDate = isNaN(recordDateObj.getTime()) ? new Date() : recordDateObj;
                    const safeTs = Timestamp.fromDate(safeDate);
                    const finalAmount = Number(data.amountHKD ?? data.amount ?? data.cost ?? 0);
                    const finalKwh = data.type === 'charging' ? Number(data.kwhAdded ?? data.kwh ?? 0) : 0;

                    const logPayload: any = {
                      timestamp: safeTs,
                      recordDate: safeTs,
                      date: format(safeDate, 'yyyy-MM-dd'),
                      cost: finalAmount,
                      amountHKD: finalAmount,
                      amount: finalAmount,
                      location: data.location ?? '',
                      notes: data.notes ?? '',
                      kwhAdded: finalKwh,
                      kwh: finalKwh,
                      isCharging: data.type === 'charging',
                      type: data.type === 'charging' ? 'charge' : 'drive'
                    };
                    const rawOdo = data.odoKM ?? data.totalKM ?? data.mileage ?? data.odometer;
                    if (rawOdo !== undefined && rawOdo !== null && !isNaN(Number(rawOdo))) {
                      const odoNum = Number(rawOdo);
                      logPayload.odometer = odoNum;
                      logPayload.odo = odoNum;
                      logPayload.odoKM = odoNum;
                      logPayload.totalKM = odoNum;
                      logPayload.mileage = odoNum;
                    }
                    const rawSoc = data.afterSOC ?? data.currentSOC ?? data.soc ?? data.battery;
                    if (rawSoc !== undefined && rawSoc !== null && !isNaN(Number(rawSoc))) {
                      const socNum = Number(rawSoc);
                      logPayload.batteryPercent = socNum;
                      logPayload.soc = socNum;
                      logPayload.currentSOC = socNum;
                      logPayload.afterSOC = socNum;
                      logPayload.battery = socNum;
                    }
                    if (data.consumption !== undefined) {
                      logPayload.consumption = Number(data.consumption);
                    }
                    await handleUpdateLog(id, logPayload);
                  } else {
                    await evStore.addRecord({
                      type: data.type || 'other',
                      amountHKD: Number(data.amountHKD ?? data.amount ?? data.cost ?? 0),
                      kwhAdded: Number(data.kwhAdded ?? data.kwh ?? 0),
                      location: data.location ?? '',
                      notes: data.notes ?? '',
                      recordDate: data.recordDate,
                      odometer: editingRecord.odometer
                    });
                    await handleDeleteLog(id);
                  }
                } else {
                  await evStore.updateRecord(id, data);
                }

                setEditingRecord(null);
                setSaveToast({ type: 'success', message: '✅ 修改已儲存，列表與首頁車況已同步更新' });
                setTimeout(() => setSaveToast(null), 2600);
              } catch (err: any) {
                setSaveToast({ type: 'error', message: '❌ 儲存失敗，請檢查欄位或重試' });
                setTimeout(() => setSaveToast(null), 3500);
                throw err;
              }
            }}
            onDelete={async (id) => {
              const targetCollection = editingRecord.collectionName ?? (editingRecord._source === 'log' ? 'vehicleLogs' : 'records');
              try {
                if (targetCollection === 'vehicleLogs') {
                  await handleDeleteLog(id);
                } else {
                  await evStore.deleteRecord(id);
                }
                setEditingRecord(null);
                setSaveToast({ type: 'success', message: '🗑️ 記錄已刪除，首頁里程與電量已自動回退' });
                setTimeout(() => setSaveToast(null), 2600);
              } catch (err: any) {
                setSaveToast({ type: 'error', message: '❌ 刪除失敗，請稍後再試' });
                setTimeout(() => setSaveToast(null), 3500);
                throw err;
              }
            }}
            onClose={() => setEditingRecord(null)}
          />
        )}
      </AnimatePresence>

      <ParkingTimerModal 
        isOpen={showParkingTimer}
        onClose={() => setShowParkingTimer(false)}
        onSettle={handleTimerSettle}
      />

      <ConfirmationModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        variant={confirmModal.variant}
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
      />

      <DisclaimerModal 
        isOpen={showDisclaimer}
        onClose={() => setShowDisclaimer(false)}
      />

      <UserAgreementModal 
        isOpen={showUserAgreement}
        onClose={() => setShowUserAgreement(false)}
      />

      <PersonalInformationStatementModal 
        isOpen={showPicsStatement}
        onClose={() => setShowPicsStatement(false)}
      />

      <CatchUpPrompt 
        isOpen={!!catchUpData}
        data={catchUpData}
        onConfirm={() => {
          const logToEdit = evStore.logs.find(l => l.id === catchUpData.id)
            || evStore.fleetData.logs.find(l => l.id === catchUpData.id);
          if (logToEdit) {
            const isCharge = logToEdit.isCharging || logToEdit.type === 'charge';
            const rawLoc = (logToEdit.location || '').trim();
            setEditingRecord({
              id: logToEdit.id,
              userId: logToEdit.userId,
              vehicleId: logToEdit.vehicleId,
              plateNumber: logToEdit.plateNumber,
              type: isCharge ? 'charging' : 'driving',
              amountHKD: Number(logToEdit.cost ?? 0),
              location: rawLoc === '日常行車' ? '' : rawLoc,
              recordDate: logToEdit.timestamp,
              notes: (logToEdit as any).notes || '',
              odoKM: logToEdit.odo ?? logToEdit.odometer,
              odometer: logToEdit.odometer ?? logToEdit.odo,
              currentSOC: logToEdit.soc ?? logToEdit.batteryPercent,
              _source: 'log'
            });
          }
          setCatchUpData(null);
        }}
        onClose={() => setCatchUpData(null)}
      />

      {/* Bottom Navigation */}
      <div className="fixed bottom-0 left-0 right-0 z-50 px-4 pb-4 pt-2 bg-gradient-to-t from-cyber-bg via-cyber-bg/90 to-transparent pointer-events-none">
        <div className={`${isDualOrExpanded ? 'max-w-xl' : 'max-w-md'} mx-auto flex justify-between items-center bg-black/60 backdrop-blur-2xl border border-white/10 px-2 py-3 rounded-2xl pointer-events-auto shadow-[0_-15px_35px_rgba(0,0,0,0.6)]`}>
          
          {/* Left Side: Home & History */}
          <div className="flex flex-1 justify-around items-center">
            {[
              { id: 'dashboard', label: '主頁', icon: Home },
              { id: 'history', label: '記錄', icon: FileText },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setView(item.id as any)}
                className={`flex flex-col items-center gap-1 transition-all ${
                  view === item.id ? 'text-cyber-green scale-110' : 'text-white/30 hover:text-white/50'
                }`}
              >
                <item.icon size={20} className={view === item.id ? 'cyber-text-glow' : ''} />
                <span className="text-[8px] font-mono font-bold uppercase tracking-[0.2em]">{item.label}</span>
              </button>
            ))}
          </div>

          {/* Center: Add Button & Quick Action Sheet */}
          <div className="flex-none px-2 -mt-8 relative">
            <AnimatePresence>
              {showAddActionSheet && (
                <>
                  <div 
                    className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs" 
                    onClick={() => setShowAddActionSheet(false)} 
                  />
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.85, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.85, y: 10 }}
                    className="absolute bottom-16 left-1/2 -translate-x-1/2 z-50 w-60 bg-zinc-950/95 backdrop-blur-xl border border-cyber-green/40 p-2 rounded-2xl shadow-[0_0_35px_rgba(204,255,0,0.25)] space-y-1.5"
                  >
                    <button
                      onClick={() => {
                        setEntryInitialData(null);
                        setView('entry');
                        setShowAddActionSheet(false);
                      }}
                      className="w-full p-2.5 rounded-xl bg-white/5 hover:bg-cyber-green/15 hover:border-cyber-green/40 border border-transparent transition-all flex items-center gap-2.5 text-left text-xs font-mono font-bold text-white group cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-lg bg-cyber-green/15 text-cyber-green flex items-center justify-center shrink-0">
                        <Zap size={16} className="cyber-text-glow" />
                      </div>
                      <div>
                        <div className="text-white group-hover:text-cyber-green">記錄開支 / 充電</div>
                        <div className="text-[9px] text-white/40 font-normal">充電 · 泊車 · 保養 · 雜支</div>
                      </div>
                    </button>

                    <button
                      onClick={() => {
                        setShowParkingTimer(true);
                        setShowAddActionSheet(false);
                      }}
                      className="w-full p-2.5 rounded-xl bg-white/5 hover:bg-cyber-green/15 hover:border-cyber-green/40 border border-transparent transition-all flex items-center gap-2.5 text-left text-xs font-mono font-bold text-white group cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-lg bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                        <Clock size={16} />
                      </div>
                      <div>
                        <div className="text-white group-hover:text-cyber-green">🅿️ 停車/充電計時</div>
                        <div className="text-[9px] text-white/40 font-normal">免泊倒數 · 結束結算</div>
                      </div>
                    </button>
                  </motion.div>
                </>
              )}
            </AnimatePresence>

            <button
              onClick={() => setShowAddActionSheet(!showAddActionSheet)}
              className={`w-14 h-14 rounded-full flex items-center justify-center transition-all border-2 relative z-50 cursor-pointer ${
                showAddActionSheet || view === 'entry'
                  ? 'bg-cyber-green text-black border-cyber-green scale-110 shadow-[0_0_25px_#CCFF00]' 
                  : 'bg-cyber-bg-alt border-white/10 text-cyber-green hover:border-cyber-green/50 shadow-[0_0_20px_rgba(204,255,0,0.2)]'
              }`}
            >
              <Plus 
                size={32} 
                strokeWidth={2.5} 
                className={`transition-transform duration-200 ${showAddActionSheet ? 'rotate-45' : ''}`}
              />
            </button>
          </div>

          {/* Right Side: Messages & Settings */}
          <div className="flex flex-1 justify-around items-center">
            {[
              { id: 'messages', label: '訊息', icon: MessageSquare },
              { id: 'settings', label: '更多', icon: UserIcon },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setView(item.id as any)}
                className={`relative flex flex-col items-center gap-1 transition-all ${
                  view === item.id ? 'text-cyber-green scale-110' : 'text-white/30 hover:text-white/50'
                }`}
              >
                <item.icon size={20} className={view === item.id ? 'cyber-text-glow' : ''} />
                <span className="text-[8px] font-mono font-bold uppercase tracking-[0.2em]">{item.label}</span>
                {item.id === 'messages' && evStore.notifications.some(n => !(n.readBy || []).includes(user.uid)) && (
                  <div className="absolute top-0 right-1 w-2 h-2 bg-cyber-green rounded-full shadow-[0_0_8px_#CCFF00]" />
                )}
              </button>
            ))}
          </div>
          
        </div>
      </div>
      </UserProfileGate>
    </div>
  );
}
