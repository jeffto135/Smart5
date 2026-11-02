import React from 'react';
import { 
  Search, 
  MapPin, 
  Youtube, 
  Navigation, 
  Zap, 
  Video, 
  ThumbsUp, 
  X, 
  Clock, 
  DollarSign, 
  RefreshCw 
} from 'lucide-react';
import { ParkingLot, ParkingMeter } from '../types';
import { TrafficCamera } from '../data/cctvCameras';

interface ParkingDetailPaneProps {
  isDualOrExpanded: boolean;
  selectedParking: ParkingLot | null;
  setSelectedParking: (lot: ParkingLot | null) => void;
  selectedMeter: ParkingMeter | null;
  setSelectedMeter: (meter: ParkingMeter | null) => void;
  selectedCamera: TrafficCamera | null;
  setSelectedCamera: (cam: TrafficCamera | null) => void;
  cctvTimestamp: number;
  setCctvTimestamp: React.Dispatch<React.SetStateAction<number>>;
  activeMapMode: 'parking' | 'cctv' | 'meter';
  openNavigation: (lat: number, lng: number, name: string) => void;
  handleSelectLot: (lot: ParkingLot) => void;
  handleCloseSelected: () => void;
  filteredMeters: ParkingMeter[];
  meterSearch: string;
  setMeterSearch: (val: string) => void;
  meterRegion: 'all' | '港島' | '九龍' | '新界';
  setMeterRegion: (val: 'all' | '港島' | '九龍' | '新界') => void;
  isRefreshingMeters: boolean;
  loadMeters: (isManual?: boolean) => Promise<void>;
  meterStats: { totalSpots: number; totalVacant: number };
  filteredCctvCameras: TrafficCamera[];
  cctvSearch: string;
  setCctvSearch: (val: string) => void;
  cctvRegion: 'all' | '香港島' | '九龍' | '新界';
  setCctvRegion: (val: 'all' | '香港島' | '九龍' | '新界') => void;
  filteredLots: ParkingLot[];
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  regionFilter: 'all' | '港島' | '九龍' | '新界';
  setRegionFilter: (val: any) => void;
  difficultyFilter: 'all' | '輕易' | '中等' | '地獄' | '不可能的任務';
  setDifficultyFilter: (val: any) => void;
  onlyChargingFilter: boolean;
  setOnlyChargingFilter: React.Dispatch<React.SetStateAction<boolean>>;
  onlyVideoFilter: boolean;
  setOnlyVideoFilter: React.Dispatch<React.SetStateAction<boolean>>;
  showFeedbackForm: boolean;
  setShowFeedbackForm: (val: boolean) => void;
  feedbackKw: string;
  setFeedbackKw: (val: string) => void;
  feedbackRating: number;
  setFeedbackRating: (val: number) => void;
  feedbackNote: string;
  setFeedbackNote: (val: string) => void;
  selectedTestedGun: string;
  setSelectedTestedGun: (val: string) => void;
  isSubmitting: boolean;
  feedbackError: string;
  feedbackSuccess: string;
  handleFeedbackSubmit: (e: React.FormEvent) => Promise<void>;
  likedFeedbacks: Record<string, number>;
  handleLikeFeedback: (id: string) => void;
  setMapCenter: (center: [number, number]) => void;
  setMapZoom: (zoom: number) => void;
  setFlyTrigger: React.Dispatch<React.SetStateAction<number>>;
}

export const ParkingDetailPane: React.FC<ParkingDetailPaneProps> = ({
  isDualOrExpanded,
  selectedParking,
  setSelectedParking,
  selectedMeter,
  setSelectedMeter,
  selectedCamera,
  setSelectedCamera,
  cctvTimestamp,
  setCctvTimestamp,
  activeMapMode,
  openNavigation,
  handleSelectLot,
  handleCloseSelected,
  filteredMeters,
  meterSearch,
  setMeterSearch,
  meterRegion,
  setMeterRegion,
  isRefreshingMeters,
  loadMeters,
  meterStats,
  filteredCctvCameras,
  cctvSearch,
  setCctvSearch,
  cctvRegion,
  setCctvRegion,
  filteredLots,
  searchQuery,
  setSearchQuery,
  regionFilter,
  setRegionFilter,
  difficultyFilter,
  setDifficultyFilter,
  onlyChargingFilter,
  setOnlyChargingFilter,
  onlyVideoFilter,
  setOnlyVideoFilter,
  showFeedbackForm,
  setShowFeedbackForm,
  feedbackKw,
  setFeedbackKw,
  feedbackRating,
  setFeedbackRating,
  feedbackNote,
  setFeedbackNote,
  selectedTestedGun,
  setSelectedTestedGun,
  isSubmitting,
  feedbackError,
  feedbackSuccess,
  handleFeedbackSubmit,
  likedFeedbacks,
  handleLikeFeedback,
  setMapCenter,
  setMapZoom,
  setFlyTrigger
}) => {
  // 0️⃣ 雙螢幕專屬：若選中特定實時 CCTV 快拍鏡頭，直接於右側常駐看板顯示畫面與路況
  if (selectedCamera && isDualOrExpanded) {
    return (
      <div className="space-y-4 pb-6 text-left">
        <div className="flex items-start justify-between gap-3 pt-1 border-b border-white/5 pb-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap mb-1.5">
              <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider bg-red-500/20 text-red-400 border border-red-500/40 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                <span>實時交通快拍 CCTV</span>
              </span>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-mono text-white/60 bg-white/5 border border-white/10">
                {selectedCamera.region} · {selectedCamera.district}
              </span>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-mono text-white/40 bg-white/5">
                代號: {selectedCamera.key}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight leading-tight m-0">
              {selectedCamera.description}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setSelectedCamera(null)}
            className="p-1.5 text-white/40 hover:text-white hover:bg-white/10 rounded-full transition-colors cursor-pointer shrink-0"
            title="關閉快拍"
          >
            <X size={18} />
          </button>
        </div>

        {/* 即時影像畫面 */}
        <div className="relative rounded-2xl overflow-hidden border border-white/15 bg-black shadow-2xl">
          <img
            src={`https://tdcctv.data.one.gov.hk/${selectedCamera.key}.JPG?t=${cctvTimestamp}`}
            alt={selectedCamera.description}
            className="w-full h-auto object-cover min-h-[220px]"
            onError={(e) => {
              (e.target as HTMLImageElement).src = 'https://placehold.co/600x400/18181b/ffffff?text=CCTV+Feed+Temporarily+Offline';
            }}
          />
          <div className="absolute top-3 left-3 bg-black/75 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/15 text-[10px] font-mono text-white/80 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
            <span>運輸署實時路面 · 每 10 秒自動更新</span>
          </div>
          <button
            type="button"
            onClick={() => setCctvTimestamp(Date.now())}
            className="absolute bottom-3 right-3 bg-black/80 hover:bg-black text-white/90 px-3 py-1.5 rounded-xl border border-white/20 text-xs font-mono flex items-center gap-1.5 shadow-lg active:scale-95 transition-all cursor-pointer"
          >
            <RefreshCw size={12} className="text-cyber-green" />
            <span>更新快拍</span>
          </button>
        </div>

        <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
          <div className="text-[11px] font-mono text-white/50 uppercase tracking-wider">鏡頭路況詳細資訊</div>
          <div className="grid grid-cols-2 gap-2 text-xs font-mono">
            <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
              <span className="text-white/40 block text-[10px]">所在行政分區</span>
              <span className="text-white font-bold text-sm mt-0.5 block">{selectedCamera.district}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
              <span className="text-white/40 block text-[10px]">GPS 坐標</span>
              <span className="text-cyber-green font-bold text-xs mt-0.5 block truncate">
                {selectedCamera.lat.toFixed(4)}, {selectedCamera.lng.toFixed(4)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => openNavigation(selectedCamera.lat, selectedCamera.lng, selectedCamera.description)}
            className="flex-1 py-3 px-4 bg-red-500 hover:bg-red-600 text-white rounded-xl font-mono font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(239,68,68,0.35)] active:scale-95 transition-all cursor-pointer"
          >
            <Navigation size={15} />
            <span>🧭 導航至此路段</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedCamera(null)}
            className="py-3 px-4 rounded-xl bg-white/10 text-white font-mono font-bold text-xs hover:bg-white/20 transition-all cursor-pointer"
          >
            返回鏡頭清單
          </button>
        </div>
      </div>
    );
  }

  // A1. 若當前【已選中特定咪錶】：展示路旁停車收費錶詳情
  if (selectedMeter) {
    return (
      <div className="space-y-4 pb-6 text-left">
        {/* 1. 標題、分區標籤與關閉按鈕 */}
        <div className="flex items-start justify-between gap-3 pt-1 border-b border-white/5 pb-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap mb-1.5">
              <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider bg-cyber-green/20 text-[#d4ff00] border border-[#d4ff00]/40 flex items-center gap-1">
                <span>🅿️</span>
                <span>實時停車收費錶</span>
              </span>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-mono text-white/60 bg-white/5 border border-white/10">
                {selectedMeter.district} ({selectedMeter.region})
              </span>
              <span className="flex items-center gap-1 text-[10px] font-mono text-white/40">
                <span className="w-1.5 h-1.5 rounded-full bg-cyber-green animate-ping inline-block" />
                運輸署 Open Data
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight leading-tight m-0">
              {selectedMeter.streetName}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setSelectedMeter(null)}
            className="p-1.5 text-white/40 hover:text-white hover:bg-white/10 rounded-full transition-colors cursor-pointer shrink-0"
            title="關閉咪錶詳情"
          >
            <X size={18} />
          </button>
        </div>

        {/* 2. 【空置車位：X 個】與【總車位：Y 個】核心卡片 */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3.5 rounded-2xl bg-black/60 border border-[#d4ff00]/30 shadow-[0_0_20px_rgba(212,255,0,0.12)]">
            <div className="text-[10px] font-mono uppercase text-white/50 tracking-wider">
              即時空置車位
            </div>
            <div className="text-3xl sm:text-4xl font-mono font-black text-[#d4ff00] flex items-baseline gap-1 mt-1">
              {selectedMeter.vacantSpaces}
              <span className="text-xs font-sans text-white/60 font-normal">個車位</span>
            </div>
            <div className="text-[11px] font-mono mt-1.5 flex items-center gap-1">
              {selectedMeter.vacantSpaces > 0 ? (
                <span className="text-[#d4ff00] flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#d4ff00]" />
                  目前尚有空位可停泊
                </span>
              ) : (
                <span className="text-red-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                  目前已滿額 (流動性高)
                </span>
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-black/60 border border-white/10">
            <div className="text-[10px] font-mono uppercase text-white/50 tracking-wider">
              路段總設咪錶位
            </div>
            <div className="text-3xl sm:text-4xl font-mono font-black text-white flex items-baseline gap-1 mt-1">
              {selectedMeter.totalSpaces}
              <span className="text-xs font-sans text-white/60 font-normal">個總位</span>
            </div>
            <div className="text-[11px] font-mono text-white/40 mt-1.5">
              佔用率: {Math.round(((selectedMeter.totalSpaces - selectedMeter.vacantSpaces) / selectedMeter.totalSpaces) * 100)}%
            </div>
          </div>
        </div>

        {/* 3. 空置比率進度條 */}
        <div className="space-y-1">
          <div className="flex justify-between text-[10px] font-mono text-white/40">
            <span>車位流動佔用狀態</span>
            <span>剩餘可用 {Math.round((selectedMeter.vacantSpaces / selectedMeter.totalSpaces) * 100)}%</span>
          </div>
          <div className="w-full bg-white/5 rounded-full h-2 overflow-hidden border border-white/10">
            <div 
              className="h-full bg-gradient-to-r from-red-500 via-amber-400 to-[#d4ff00] transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(8, (selectedMeter.vacantSpaces / selectedMeter.totalSpaces) * 100))}%` }}
            />
          </div>
        </div>

        {/* 4. 【收費時段】與費率規格 */}
        <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2.5">
          <div className="flex items-start gap-2.5">
            <Clock size={16} className="text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-white font-mono">
                收費時段：{selectedMeter.chargingPeriod}
              </div>
              <div className="text-[11px] font-mono text-white/45 mt-0.5">
                非收費時段免費停泊 (請注意現場禁泊標誌與黃線管制)
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 pt-2 border-t border-white/5">
            <DollarSign size={16} className="text-[#d4ff00] shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-[#d4ff00] font-mono">
                收費標準：每 15 分鐘 HK$ {selectedMeter.ratePer15Min?.toFixed(1) || '2.0'}（最長泊車：{selectedMeter.maxDuration || '2小時'}）
              </div>
              <div className="text-[11px] font-mono text-white/45 mt-0.5">
                支援支付：{selectedMeter.paymentMethods?.join('、') || '八達通、感應式信用卡、轉數快'}
              </div>
            </div>
          </div>
        </div>

        {/* 5. 導航直達與返回按鈕 */}
        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={() => openNavigation(selectedMeter.lat, selectedMeter.lng, selectedMeter.streetName)}
            className="flex-1 py-3 px-4 rounded-xl bg-[#d4ff00] text-black font-mono font-bold text-xs uppercase flex items-center justify-center gap-2 hover:bg-[#bce600] transition-all shadow-[0_0_15px_rgba(212,255,0,0.3)] cursor-pointer"
          >
            <Navigation size={15} />
            <span>導航直達此路段咪錶</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedMeter(null)}
            className="py-3 px-4 rounded-xl bg-white/10 text-white font-mono font-bold text-xs hover:bg-white/20 transition-all cursor-pointer"
          >
            返回列表
          </button>
        </div>
      </div>
    );
  }

  // A2. 若當前【已選中特定停車場】：展示停車場難度與充電詳情
  if (selectedParking) {
    return (
      <div className="space-y-4 pb-6 text-left">
        {/* 1. 標題、難度標籤與快速關閉按鈕 */}
        <div className="flex items-start justify-between gap-3 pt-1 border-b border-white/5 pb-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight leading-tight m-0">
                {selectedParking.name}
              </h2>
              
              {/* 難度標籤 */}
              {(!selectedParking.difficultyTag || selectedParking.difficultyTag === '未有回報' || selectedParking.hasDifficulty === false) ? (
                <span className="text-[11px] px-2.5 py-0.5 rounded-md bg-zinc-800 text-zinc-300 border border-zinc-700 font-bold flex items-center gap-1">
                  <span>❓</span>
                  <span>待車友回報</span>
                </span>
              ) : (
                <span 
                  style={{
                    fontSize: '11px',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    backgroundColor: selectedParking.difficultyTag === '地獄' 
                      ? '#ff3b30' 
                      : selectedParking.difficultyTag === '中等' 
                        ? '#eab308' 
                        : selectedParking.difficultyTag === '不可能的任務' 
                          ? '#a855f7' 
                          : '#d4ff00',
                    color: (selectedParking.difficultyTag === '地獄' || selectedParking.difficultyTag === '不可能的任務') ? '#fff' : '#000',
                    fontWeight: 'bold'
                  }}
                >
                  {selectedParking.difficultyTag}
                </span>
              )}

              <span className="text-[10px] font-mono text-white/40 uppercase tracking-widest bg-white/5 px-2 py-0.5 rounded">
                {selectedParking.region}
              </span>
            </div>

            {selectedParking.address && (
              <p className="text-xs text-[#888] m-0 mt-1.5 flex items-center gap-1.5">
                <MapPin size={13} className="text-[#d4ff00] shrink-0" />
                <span className="truncate">{selectedParking.address}</span>
              </p>
            )}
          </div>

          {/* 關閉按鈕 */}
          <button
            type="button"
            onClick={handleCloseSelected}
            className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/15 text-white/60 hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer text-sm font-bold"
            title="收起詳情"
          >
            ✕
          </button>
        </div>

        {/* 2. 雙核心行動按鈕：[ 🧭 導航至此 ] ＋ [ 📹 泊車指南 ] */}
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => openNavigation(selectedParking.lat, selectedParking.lng, selectedParking.name)}
            className="flex-1 py-3 px-4 bg-[#d4ff00] hover:bg-[#b0f000] text-black rounded-xl font-mono font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(212,255,0,0.35)] active:scale-95 transition-all cursor-pointer"
          >
            <Navigation size={17} />
            <span>🧭 導航至此</span>
          </button>

          {selectedParking.videoGuide && (
            <a
              href={selectedParking.videoGuide}
              target="_blank"
              rel="noreferrer"
              className="py-3 px-4 bg-white/10 hover:bg-white/20 border border-white/15 text-white rounded-xl font-mono font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Youtube size={17} className="text-red-500" />
              <span>實錄</span>
            </a>
          )}
        </div>

        {/* 3. 💰 泊車收費區塊 */}
        <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2 text-left">
          <div className="text-white text-xs font-mono font-bold flex items-center gap-1.5 text-cyber-green">
            <DollarSign size={14} className="text-[#d4ff00]" />
            <span>💰 泊車時租與優惠收費</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs font-mono">
            <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
              <span className="text-white/40 block text-[10px]">平日時租</span>
              <span className="text-white font-bold text-sm mt-0.5 block">
                {selectedParking.hourlyRateWeekday && Number(selectedParking.hourlyRateWeekday) > 0 
                  ? `HK$ ${selectedParking.hourlyRateWeekday} / 小時` 
                  : '依現場公布'}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
              <span className="text-white/40 block text-[10px]">假日時租</span>
              <span className="text-white font-bold text-sm mt-0.5 block">
                {selectedParking.hourlyRateWeekend && Number(selectedParking.hourlyRateWeekend) > 0 
                  ? `HK$ ${selectedParking.hourlyRateWeekend} / 小時` 
                  : '依現場公布'}
              </span>
            </div>
          </div>
          {selectedParking.freeParkingOffers && (
            <div className="text-[11px] font-mono text-white/60 bg-black/20 p-2 rounded-lg border border-white/5">
              <span className="text-amber-400 font-bold mr-1">🎁 免泊優惠:</span>
              {selectedParking.freeParkingOffers}
            </div>
          )}
        </div>

        {/* 4. 難度描述與心得 */}
        {selectedParking.difficultyDesc && (
          <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-1 text-left">
            <div className="text-[10px] font-mono uppercase tracking-widest text-white/40">難度實測簡評</div>
            <p className="text-xs text-white/90 font-mono leading-relaxed m-0">
              {selectedParking.difficultyDesc}
            </p>
          </div>
        )}

        {/* 5. ⚡ 充電設施規格 */}
        <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2 text-left">
          <div className="flex justify-between items-center text-xs font-mono font-bold">
            <span className="flex items-center gap-1.5 text-white">
              <Zap size={14} className="text-[#d4ff00]" />
              <span>充電設施與槍頭</span>
            </span>
            <span className="text-[10px] text-white/40">
              {selectedParking.hasCharging ? '設有充電' : '無充電樁'}
            </span>
          </div>

          {selectedParking.hasCharging ? (
            <div className="space-y-2 pt-1 text-xs font-mono">
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/40 border border-white/5">
                <span className="text-white/50">運營供應商</span>
                <span className="font-bold text-white">{selectedParking.chargingInfo?.provider || '中電 / 港燈 / 商業樁'}</span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-black/40 border border-white/5">
                <span className="text-white/50">充電速度</span>
                <span className="font-bold text-[#d4ff00]">
                  最高 {selectedParking.chargingInfo?.officialKw || selectedParking.maxKw || 60} kW
                </span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-white/40 font-mono m-0 py-1">
              此場地未回報電動車充電裝置，建議鄰近補電。
            </p>
          )}
        </div>

        {/* 6. 車友實測分享與回報表單 */}
        <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3 text-left">
          <div className="flex justify-between items-center">
            <span className="text-xs font-mono font-bold text-white flex items-center gap-1.5">
              <span>💬 車友實測報告</span>
              <span className="text-[10px] text-white/40">
                ({selectedParking.chargingInfo?.userFeedbacks?.length || 0})
              </span>
            </span>

            <button
              type="button"
              onClick={() => setShowFeedbackForm(!showFeedbackForm)}
              className="text-xs font-mono font-bold text-[#d4ff00] hover:underline cursor-pointer"
            >
              {showFeedbackForm ? '收起表單' : '＋ 回報實測'}
            </button>
          </div>

          {showFeedbackForm && (
            <form onSubmit={handleFeedbackSubmit} className="p-3 rounded-xl bg-black/60 border border-white/10 space-y-3">
              <div className="text-xs font-mono font-bold text-white">回報充電實測</div>
              
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-white/50 block">實測功率 (kW)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    max="300"
                    placeholder="例如: 120"
                    value={feedbackKw}
                    onChange={(e) => setFeedbackKw(e.target.value)}
                    className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-[#d4ff00]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-white/50 block">協議相容評級</label>
                  <div className="flex gap-1 h-9 items-center bg-white/5 border border-white/15 rounded-xl px-2.5">
                    {[1, 2, 3, 4, 5].map(st => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setFeedbackRating(st)}
                        className={`text-base cursor-pointer transition-colors ${st <= feedbackRating ? "text-amber-400" : "text-white/20"}`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono text-white/50 block">實測心得 / 是否跳槍 (選填)</label>
                <input
                  type="text"
                  placeholder="例: 即插即充順暢，全程維持 110kW 以上"
                  value={feedbackNote}
                  onChange={(e) => setFeedbackNote(e.target.value)}
                  className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-[#d4ff00]"
                />
              </div>

              {feedbackError && <p className="text-xs text-red-400 font-mono">{feedbackError}</p>}
              {feedbackSuccess && <p className="text-xs text-[#d4ff00] font-mono">{feedbackSuccess}</p>}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2 bg-[#d4ff00] text-black font-mono font-bold text-xs rounded-xl shadow-[0_0_12px_rgba(212,255,0,0.3)] disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? '提交報告中...' : '確認發布實測大數據'}
              </button>
            </form>
          )}

          {/* 回報清單渲染 */}
          {selectedParking.chargingInfo?.userFeedbacks && selectedParking.chargingInfo.userFeedbacks.length > 0 ? (
            <div className="space-y-2">
              {selectedParking.chargingInfo.userFeedbacks.map((fb, idx) => {
                const feedbackId = `${selectedParking.id}_fb_${idx}`;
                const likes = (fb as any).likes || 0 + (likedFeedbacks[feedbackId] || 0);

                return (
                  <div key={idx} className="p-3 rounded-xl bg-white/[0.02] border border-white/5 space-y-1.5 text-xs font-mono">
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-white">
                          {fb.userDisplayName || `車友 #${fb.userId?.substring(0, 5) || '852'}`}
                        </span>
                        <span className="text-amber-400">
                          {'★'.repeat(fb.rating || 5)}
                        </span>
                      </div>
                      <span className="text-[#d4ff00] font-bold">
                        實測 {fb.realKw} kW
                      </span>
                    </div>

                    {fb.note && (
                      <p className="text-white/70 text-[11px] font-sans m-0 leading-relaxed">
                        {fb.note}
                      </p>
                    )}

                    <div className="flex justify-between items-center pt-1 text-[10px] text-white/30 border-t border-white/5">
                      <span>實測分享</span>
                      <button
                        type="button"
                        onClick={() => handleLikeFeedback(feedbackId)}
                        className="flex items-center gap-1 text-white/50 hover:text-[#d4ff00] transition-colors cursor-pointer"
                      >
                        <ThumbsUp size={11} />
                        <span>{likes > 0 ? likes : '實用'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-4 text-center text-xs font-mono text-white/30 bg-white/[0.01] rounded-xl border border-white/5">
              尚無車友回報實測紀錄，歡迎率先提供第一筆數據！
            </div>
          )}
        </div>
      </div>
    );
  }

  // B0. 咪錶列表模式 (未選中特定咪錶)
  if (activeMapMode === 'meter') {
    return (
      <div className="space-y-3 pb-8 text-left">
        {/* 咪錶搜尋列 */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/30" size={15} />
          <input
            type="text"
            placeholder="搜尋路段名稱、如「士丹利街」、「謝斐道」、「沙田」..."
            value={meterSearch}
            onChange={(e) => setMeterSearch(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-2xl pl-10 pr-9 py-2.5 text-xs text-white placeholder:text-white/30 font-mono focus:outline-none focus:border-[#d4ff00] transition-all"
          />
          {meterSearch && (
            <button
              type="button"
              onClick={() => setMeterSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white text-xs cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        {/* 分區快速篩選膠囊與刷新 */}
        <div className="flex items-center justify-between gap-2 overflow-x-auto scrollbar-hide py-0.5">
          <div className="flex gap-1.5">
            {(['all', '港島', '九龍', '新界'] as const).map(reg => (
              <button
                key={reg}
                type="button"
                onClick={() => setMeterRegion(reg)}
                className={`px-3 py-1 rounded-full text-xs font-mono font-bold whitespace-nowrap transition-all cursor-pointer ${
                  meterRegion === reg
                    ? 'bg-[#d4ff00] text-black shadow-[0_0_8px_rgba(212,255,0,0.3)]'
                    : 'bg-white/5 text-white/60 hover:text-white hover:bg-white/10'
                }`}
              >
                {reg === 'all' ? '全部區域' : reg}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => loadMeters(true)}
            disabled={isRefreshingMeters}
            className="px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 text-white/50 hover:text-white text-[11px] font-mono flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
            title="手動立即刷新全港咪錶空置"
          >
            <RefreshCw size={11} className={isRefreshingMeters ? "animate-spin text-[#d4ff00]" : ""} />
            <span>{isRefreshingMeters ? '更新中' : '刷新'}</span>
          </button>
        </div>

        {/* 咪錶匯總資訊小卡片 */}
        <div className="p-3 rounded-2xl bg-white/[0.02] border border-white/5 flex items-center justify-between text-xs font-mono">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#d4ff00] animate-pulse" />
            <span className="text-white/60">全港即時空置:</span>
            <span className="text-[#d4ff00] font-bold">{meterStats.totalVacant.toLocaleString()} 個</span>
          </div>
          <span className="text-white/30 text-[10px]">共 {meterStats.totalSpots.toLocaleString()} 咪錶位</span>
        </div>

        {/* 咪錶路段列表清單 */}
        <div className="space-y-2 pt-1">
          {filteredMeters.length > 0 ? (
            filteredMeters.slice(0, 40).map(meter => {
              const hasVacancy = meter.vacantSpaces > 0;
              return (
                <div
                  key={meter.meterId}
                  onClick={() => {
                    setSelectedMeter(meter);
                    setMapCenter([meter.lat, meter.lng]);
                    setMapZoom(16);
                    setFlyTrigger(prev => prev + 1);
                  }}
                  className="p-3 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/5 hover:border-[#d4ff00]/40 transition-all cursor-pointer flex items-center justify-between gap-3 text-left group"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[10px] font-mono text-white/50 mb-0.5">
                      <span className="text-cyber-green">{meter.district}</span>
                      <span>•</span>
                      <span>{meter.region}</span>
                    </div>
                    <div className="text-xs sm:text-[13px] font-bold text-white group-hover:text-[#d4ff00] transition-colors truncate">
                      {meter.streetName}
                    </div>
                    <div className="text-[10px] font-mono text-white/40 mt-0.5 truncate">
                      時段: {meter.chargingPeriod}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className={`px-2 py-0.5 rounded-md text-xs font-mono font-bold inline-block ${
                      hasVacancy
                        ? 'bg-[#d4ff00]/15 text-[#d4ff00] border border-[#d4ff00]/30 shadow-[0_0_8px_rgba(212,255,0,0.15)]'
                        : 'bg-zinc-800 text-zinc-400 border border-zinc-700'
                    }`}>
                      {hasVacancy ? `${meter.vacantSpaces} 空位` : '0 空位 (滿額)'}
                    </span>
                    <div className="text-[10px] font-mono text-white/30 mt-0.5">
                      共 {meter.totalSpaces} 位
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-8 text-center text-xs font-mono text-white/30">
              無符合條件之路旁咪錶
            </div>
          )}
        </div>
      </div>
    );
  }

  // B1. 實時路面 CCTV 快拍清單
  if (activeMapMode === 'cctv') {
    return (
      <div className="space-y-3 pb-8 text-left">
        {/* CCTV 搜尋列 */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/30" size={15} />
          <input
            type="text"
            placeholder="搜尋道路、行政區或鏡頭代號 (如 告士打道、紅隧、K101)..."
            value={cctvSearch}
            onChange={(e) => setCctvSearch(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-2xl pl-10 pr-9 py-2.5 text-xs text-white placeholder:text-white/30 font-mono focus:outline-none focus:border-red-500 transition-all"
          />
          {cctvSearch && (
            <button
              type="button"
              onClick={() => setCctvSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white text-xs cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        {/* CCTV 分區快速篩選膠囊 */}
        <div className="flex gap-1.5 overflow-x-auto scrollbar-hide py-0.5">
          {(['all', '香港島', '九龍', '新界'] as const).map(reg => (
            <button
              key={reg}
              type="button"
              onClick={() => setCctvRegion(reg)}
              className={`px-3 py-1.5 rounded-xl text-[10px] font-mono font-bold uppercase transition-all whitespace-nowrap cursor-pointer ${
                cctvRegion === reg
                  ? 'bg-red-500 text-white shadow-[0_0_12px_rgba(239,68,68,0.4)]'
                  : 'bg-white/5 text-white/50 hover:bg-white/10'
              }`}
            >
              {reg === 'all' ? '全部區域' : reg}
            </button>
          ))}
        </div>

        {/* CCTV 鏡頭列表 */}
        <div className="space-y-2 pt-1">
          <div className="text-[10px] font-mono text-white/40 uppercase tracking-widest flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
              <span>即時路面快拍鏡頭 ({filteredCctvCameras.length})</span>
            </span>
            <span>點擊查看即時截圖</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {filteredCctvCameras.slice(0, 30).map(cam => (
              <div
                key={cam.key}
                onClick={() => {
                  setSelectedCamera(cam);
                  setMapCenter([cam.lat, cam.lng]);
                  setMapZoom(16);
                  setFlyTrigger(prev => prev + 1);
                }}
                className="p-3 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/5 hover:border-red-500/40 transition-all cursor-pointer flex items-center justify-between gap-3 text-left group"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
                    <span className="font-bold text-xs sm:text-sm text-white group-hover:text-red-400 transition-colors truncate">
                      {cam.description}
                    </span>
                  </div>
                  <div className="text-[10px] text-white/40 font-mono mt-0.5 flex items-center gap-1.5">
                    <span>{cam.region} · {cam.district}</span>
                    <span className="text-white/20">│</span>
                    <span className="text-white/30">{cam.key}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedCamera(cam);
                    setMapCenter([cam.lat, cam.lng]);
                    setMapZoom(16);
                    setFlyTrigger(prev => prev + 1);
                  }}
                  className="px-2.5 py-1 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 hover:bg-red-500 hover:text-white font-mono font-bold text-[10px] flex items-center gap-1 transition-all shrink-0 cursor-pointer"
                >
                  <Video size={11} />
                  <span>看畫面</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // B2. 停車場難度庫列表模式
  return (
    <div className="space-y-3 pb-8 text-left">
      {/* 搜尋列 */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/30" size={15} />
        <input
          type="text"
          placeholder="搜尋停車場名稱、商場或地址..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-white/5 border border-white/10 rounded-2xl pl-10 pr-9 py-2.5 text-xs text-white placeholder:text-white/30 font-mono focus:outline-none focus:border-[#d4ff00] transition-all"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white text-xs cursor-pointer"
          >
            ✕
          </button>
        )}
      </div>

      {/* 分區快速篩選膠囊 */}
      <div className="flex gap-1.5 overflow-x-auto scrollbar-hide py-0.5">
        {(['all', '港島', '九龍', '新界'] as const).map(reg => (
          <button
            key={reg}
            type="button"
            onClick={() => setRegionFilter(reg)}
            className={`px-3 py-1.5 rounded-xl text-[10px] font-mono font-bold uppercase transition-all whitespace-nowrap cursor-pointer ${
              regionFilter === reg
                ? 'bg-[#d4ff00] text-black shadow-[0_0_12px_rgba(212,255,0,0.4)]'
                : 'bg-white/5 text-white/50 hover:bg-white/10'
            }`}
          >
            {reg === 'all' ? '全部區域' : reg}
          </button>
        ))}
      </div>

      {/* 難度標籤次級篩選 */}
      <div className="flex gap-1.5 overflow-x-auto scrollbar-hide py-0.5">
        {(['all', '輕易', '中等', '地獄', '不可能的任務'] as const).map(diff => (
          <button
            key={diff}
            type="button"
            onClick={() => setDifficultyFilter(diff)}
            className={`px-2.5 py-1 rounded-lg text-[9px] font-mono transition-all whitespace-nowrap cursor-pointer ${
              difficultyFilter === diff
                ? 'bg-white/20 text-white font-bold border border-white/30'
                : 'bg-white/5 text-white/40 hover:text-white'
            }`}
          >
            {diff === 'all' ? '全部難度' : diff}
          </button>
        ))}

        <button
          type="button"
          onClick={() => setOnlyChargingFilter(!onlyChargingFilter)}
          className={`px-2.5 py-1 rounded-lg text-[9px] font-mono transition-all whitespace-nowrap flex items-center gap-1 cursor-pointer ${
            onlyChargingFilter
              ? 'bg-[#d4ff00]/20 border border-[#d4ff00] text-[#d4ff00] font-bold'
              : 'bg-white/5 text-white/40 hover:text-white'
          }`}
        >
          <Zap size={10} />
          <span>附設充電</span>
        </button>

        <button
          type="button"
          onClick={() => setOnlyVideoFilter(!onlyVideoFilter)}
          className={`px-2.5 py-1 rounded-lg text-[9px] font-mono transition-all whitespace-nowrap flex items-center gap-1 cursor-pointer ${
            onlyVideoFilter
              ? 'bg-red-500/20 border border-red-500 text-red-400 font-bold'
              : 'bg-white/5 text-white/40 hover:text-white'
          }`}
        >
          <Youtube size={10} />
          <span>附影片</span>
        </button>
      </div>

      {/* 停車場列表 */}
      <div className="space-y-2 pt-1">
        <div className="text-[10px] font-mono text-white/40 uppercase tracking-widest flex items-center justify-between">
          <span>停車場清單 ({filteredLots.length})</span>
          <span>點選查看詳細</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {filteredLots.slice(0, 30).map(lot => (
            <div
              key={lot.id}
              onClick={() => handleSelectLot(lot)}
              className="p-3 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/5 hover:border-[#d4ff00]/40 transition-all cursor-pointer flex items-center justify-between gap-3 text-left group"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-bold text-xs sm:text-sm text-white group-hover:text-[#d4ff00] transition-colors truncate">
                    {lot.name}
                  </span>
                  {lot.difficultyTag && lot.difficultyTag !== '未有回報' && (
                    <span 
                      style={{
                        fontSize: '9px',
                        padding: '1px 5px',
                        borderRadius: '4px',
                        backgroundColor: lot.difficultyTag === '地獄' 
                          ? '#ff3b30' 
                          : lot.difficultyTag === '中等' 
                            ? '#eab308' 
                            : lot.difficultyTag === '不可能的任務' 
                              ? '#a855f7' 
                              : '#d4ff00',
                        color: (lot.difficultyTag === '地獄' || lot.difficultyTag === '不可能的任務') ? '#fff' : '#000',
                        fontWeight: 'bold'
                      }}
                    >
                      {lot.difficultyTag}
                    </span>
                  )}
                </div>

                <div className="text-[10px] font-mono mt-1 flex items-center gap-2">
                  <span className="text-white/40">{lot.region}</span>
                  {lot.hasCharging && (
                    <span className="text-[#d4ff00] font-bold">
                      ⚡ {lot.chargingInfo?.realKw || lot.chargingInfo?.officialKw || lot.maxKw || ''}kW
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openNavigation(lot.lat, lot.lng, lot.name);
                }}
                className="px-2 py-0.5 rounded-lg bg-[#d4ff00] text-black font-bold text-[9px] flex items-center gap-1 hover:bg-[#b0f000] transition-all cursor-pointer shadow-sm shrink-0"
                title="一鍵導航"
              >
                <Navigation size={9} />
                <span>導航</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
