import React, { useState, useMemo, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Navigation, 
  ArrowLeft, 
  Zap, 
  Video, 
  Layers, 
  Compass, 
  AlertTriangle
} from 'lucide-react';
import { ParkingLot, ParkingMeter } from '../types';
import { CCTV_CAMERAS, TrafficCamera } from '../data/cctvCameras';
import { TrafficCCTVModal } from './TrafficCCTVModal';
import { TunnelDashboard } from './TunnelDashboard';
import { TrafficNewsModal } from './TrafficNewsModal';
import { fetchParkingMeterVacancy, aggregateMetersBySection } from '../utils/parkingMeterApi';
import { CyberMarkerClusterLayer, ClusterMarkerItem } from './CyberMarkerClusterLayer';
import { useScreenLayout } from '../hooks/useScreenLayout';
import { ParkingDetailPane } from './ParkingDetailPane';

interface ParkingLeafletMapProps {
  parkingLots: ParkingLot[];
  onAddChargingFeedback?: (
    lotId: string, 
    kw: number, 
    rating: number, 
    note: string, 
    gunType?: string
  ) => Promise<void>;
  onClose?: () => void;
  isEmbedded?: boolean;
}

// 香港中心基準座標
const HK_CENTER: [number, number] = [22.3193, 114.1694];

// 動態平滑平移控制組件
function MapController({ 
  center, 
  zoom, 
  flyTrigger 
}: { 
  center: [number, number]; 
  zoom: number; 
  flyTrigger: number;
}) {
  const map = useMap();
  useEffect(() => {
    if (flyTrigger > 0) {
      map.flyTo(center, zoom, {
        animate: true,
        duration: 1.0,
        easeLinearity: 0.25
      });
    }
  }, [center, zoom, flyTrigger, map]);
  return null;
}

export const ParkingLeafletMap: React.FC<ParkingLeafletMapProps> = ({ 
  parkingLots = [], 
  onAddChargingFeedback,
  onClose,
  isEmbedded = false
}) => {
  // --- 狀態管理 ---
  const [selectedParking, setSelectedParking] = useState<ParkingLot | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<'all' | '港島' | '九龍' | '新界'>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | '輕易' | '中等' | '地獄' | '不可能的任務'>('all');
  const [onlyChargingFilter, setOnlyChargingFilter] = useState<boolean>(false);
  const [onlyVideoFilter, setOnlyVideoFilter] = useState<boolean>(false);

  // 模式切換：'parking' (停車場難度) | 'cctv' (實時路面快拍) | 'meter' (實時咪錶空置)
  const [activeMapMode, setActiveMapMode] = useState<'parking' | 'cctv' | 'meter'>('parking');
  const [selectedCamera, setSelectedCamera] = useState<TrafficCamera | null>(null);
  const [showTunnelModal, setShowTunnelModal] = useState<boolean>(false);
  const [showNewsModal, setShowNewsModal] = useState<boolean>(false);

  // 🌟 雙螢幕／摺疊展開設備自適應 Hook
  const { isDualOrExpanded } = useScreenLayout();
  const [cctvTimestamp, setCctvTimestamp] = useState<number>(() => Date.now());

  useEffect(() => {
    if (selectedCamera) {
      const timer = setInterval(() => {
        setCctvTimestamp(Date.now());
      }, 10000);
      return () => clearInterval(timer);
    }
  }, [selectedCamera]);

  // 實時停車收費錶 (咪錶) 狀態
  const [meters, setMeters] = useState<ParkingMeter[]>([]);
  const [selectedMeter, setSelectedMeter] = useState<ParkingMeter | null>(null);
  const [meterSearch, setMeterSearch] = useState<string>('');
  const [meterRegion, setMeterRegion] = useState<'all' | '港島' | '九龍' | '新界'>('all');
  const [metersLoading, setMetersLoading] = useState<boolean>(true);
  const [metersLastUpdated, setMetersLastUpdated] = useState<string>('');
  const [meterStats, setMeterStats] = useState<{ totalSpots: number; totalVacant: number }>({ totalSpots: 0, totalVacant: 0 });
  const [isRefreshingMeters, setIsRefreshingMeters] = useState<boolean>(false);

  // 抓取與定期自動更新咪錶
  const loadMeters = async (isManual = false) => {
    if (isManual) setIsRefreshingMeters(true);
    try {
      const res = await fetchParkingMeterVacancy();
      setMeters(res.meters);
      setMetersLastUpdated(res.lastUpdated);
      setMeterStats({ totalSpots: res.totalSpots, totalVacant: res.totalVacant });
    } catch (e) {
      console.warn('Meter vacancy load fallback:', e);
    } finally {
      setMetersLoading(false);
      if (isManual) setTimeout(() => setIsRefreshingMeters(false), 500);
    }
  };

  useEffect(() => {
    loadMeters();
    const timer = setInterval(() => {
      loadMeters();
    }, 45000);
    return () => clearInterval(timer);
  }, []);

  // CCTV 專屬搜尋與分區
  const [cctvSearch, setCctvSearch] = useState<string>('');
  const [cctvRegion, setCctvRegion] = useState<'all' | '香港島' | '九龍' | '新界'>('all');

  // 底圖風格: 'osm_dark' | 'carto_voyager' | 'carto_dark'
  const [mapTileStyle, setMapTileStyle] = useState<'osm_dark' | 'carto_voyager' | 'carto_dark'>('osm_dark');

  // 地圖視角
  const [mapCenter, setMapCenter] = useState<[number, number]>(HK_CENTER);
  const [mapZoom, setMapZoom] = useState<number>(11.5);
  const [flyTrigger, setFlyTrigger] = useState<number>(0);

  // 三段式底部滑動抽屜 (Snap Points: 'collapsed' 130px | 'half' 55vh | 'full' 90vh)
  const [sheetStage, setSheetStage] = useState<'collapsed' | 'half' | 'full'>('collapsed');

  // 車友點讚本地記錄
  const [likedFeedbacks, setLikedFeedbacks] = useState<Record<string, number>>({});

  // 回報實測表單狀態
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);
  const [feedbackKw, setFeedbackKw] = useState('');
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackNote, setFeedbackNote] = useState('');
  const [selectedTestedGun, setSelectedTestedGun] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');
  const [feedbackSuccess, setFeedbackSuccess] = useState('');

  // 抽屜拖拽觸控處理
  const touchStartY = useRef<number | null>(null);
  const sheetContentRef = useRef<HTMLDivElement>(null);

  // 顏色輔助
  const getDifficultyColor = (tag?: ParkingLot['difficultyTag'], hasDifficulty?: boolean) => {
    if (hasDifficulty === false || !tag || tag === '未有回報' || tag === 'pending') return '#71717a';
    switch (tag) {
      case '輕易': return '#d4ff00';
      case '中等': return '#FFD700';
      case '地獄': return '#ff3b30';
      case '不可能的任務': return '#E000FF';
      default: return '#71717a';
    }
  };

  // 篩選 CCTV 攝影機
  const filteredCctvCameras = useMemo(() => {
    return CCTV_CAMERAS.filter(cam => {
      const matchRegion = cctvRegion === 'all' || cam.region === cctvRegion;
      const matchSearch = !cctvSearch || 
        cam.description.toLowerCase().includes(cctvSearch.toLowerCase()) ||
        cam.district.toLowerCase().includes(cctvSearch.toLowerCase()) ||
        cam.key.toLowerCase().includes(cctvSearch.toLowerCase());
      return matchRegion && matchSearch;
    });
  }, [cctvRegion, cctvSearch]);

  const visibleCctvMarkers = filteredCctvCameras;

  // 實裝路段級別聚合邏輯
  const sectionMeters = useMemo(() => {
    return aggregateMetersBySection(meters);
  }, [meters]);

  // 篩選路旁停車收費錶 (咪錶)
  const filteredMeters = useMemo(() => {
    return sectionMeters.filter(m => {
      const matchRegion = meterRegion === 'all' || m.region === meterRegion;
      const matchSearch = !meterSearch || 
        m.streetName.toLowerCase().includes(meterSearch.toLowerCase()) ||
        m.district.toLowerCase().includes(meterSearch.toLowerCase());
      return matchRegion && matchSearch;
    });
  }, [sectionMeters, meterRegion, meterSearch]);

  // 自定義路旁咪錶 Marker 圖標
  const createMeterMarkerIcon = (meter: ParkingMeter, isSelected: boolean) => {
    const hasVacancy = meter.vacantSpaces > 0;
    const ringColor = hasVacancy ? 'rgba(212, 255, 0, 0.9)' : 'rgba(113, 113, 122, 0.7)';
    const glow = hasVacancy ? '0 0 10px rgba(212, 255, 0, 0.5)' : 'none';
    const badgeBg = hasVacancy ? '#0a0a0c' : '#18181b';
    const pBg = hasVacancy ? '#d4ff00' : '#3f3f46';
    const pText = hasVacancy ? '#000000' : '#a1a1aa';
    const textColor = hasVacancy ? '#d4ff00' : '#a1a1aa';
    const badgeText = hasVacancy ? `${meter.vacantSpaces}空位` : '0空位';

    const html = `
      <div class="meter-pill-box relative flex items-center justify-center cursor-pointer select-none transition-transform duration-200 ${isSelected ? 'scale-110 z-50 ring-2 ring-[#d4ff00]' : 'hover:scale-105'}"
           style="width: 70px; height: 24px;">
        <div class="w-full h-full px-1.5 py-0.5 rounded-full flex items-center justify-center gap-1 shadow-[0_2px_8px_rgba(0,0,0,0.85)] border text-[10px] font-mono font-bold whitespace-nowrap"
             style="background-color: ${badgeBg}; border-color: ${isSelected ? '#ffffff' : ringColor}; color: ${textColor}; box-shadow: ${glow};">
          <span class="w-3.5 h-3.5 rounded-full flex items-center justify-center text-[8px] font-black shrink-0"
                style="background-color: ${pBg}; color: ${pText};">P</span>
          <span class="truncate">${badgeText}</span>
        </div>
      </div>
    `;

    return L.divIcon({
      className: 'custom-meter-marker',
      html,
      iconSize: [70, 24],
      iconAnchor: [35, 12],
      popupAnchor: [0, -12]
    });
  };

  // 自定義 CCTV Marker 圖標
  const createCCTVMarkerIcon = (cam: TrafficCamera, isSelected: boolean) => {
    const html = `
      <div style="width: 64px; height: 44px; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; user-select: none;"
           class="transform transition-transform duration-200 ${isSelected ? 'scale-125 z-50' : 'hover:scale-110'}">
        <div class="px-2 py-0.5 rounded-full flex items-center gap-1 shadow-[0_2px_8px_rgba(0,0,0,0.85)] border text-[10px] font-mono font-bold whitespace-nowrap mb-0.5"
             style="background-color: #09090b; border-color: ${isSelected ? '#ff3b30' : 'rgba(239,68,68,0.5)'}; color: #ffffff;">
          <span class="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"></span>
          <span class="max-w-[48px] truncate">${cam.key}</span>
        </div>
        <div class="w-5 h-5 rounded-full flex items-center justify-center shadow-md border-2"
             style="background-color: ${isSelected ? '#ff3b30' : '#dc2626'}; border-color: #ffffff; color: #ffffff;">
          <span style="font-size: 9px;">📹</span>
        </div>
        <div class="w-0 h-0 border-l-[3px] border-l-transparent border-r-[3px] border-r-transparent border-t-[4px] mx-auto -mt-0.5"
             style="border-top-color: #dc2626;"></div>
      </div>
    `;

    return L.divIcon({
      html,
      className: 'custom-leaflet-cctv-marker',
      iconSize: [64, 44],
      iconAnchor: [32, 44],
      popupAnchor: [0, -44]
    });
  };

  // 自定義 Leaflet Marker 圖標
  const createMarkerIcon = (lot: ParkingLot, isSelected: boolean) => {
    const diffColor = getDifficultyColor(lot.difficultyTag, lot.hasDifficulty);
    const hasCharging = lot.hasCharging;

    let priceText = 'P';
    if (lot.hourlyRateWeekday && Number(lot.hourlyRateWeekday) > 0) {
      priceText = `$${lot.hourlyRateWeekday}`;
    } else if (lot.hourlyRateWeekend && Number(lot.hourlyRateWeekend) > 0) {
      priceText = `$${lot.hourlyRateWeekend}`;
    } else if (lot.name.includes('咪錶') || (lot.address && lot.address.includes('咪錶'))) {
      priceText = '咪錶';
    }

    const html = `
      <div style="width: 60px; height: 46px; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; user-select: none;"
           class="transform transition-transform duration-200 ${isSelected ? 'scale-125 z-50' : 'hover:scale-110'}">
        <div class="px-2 py-0.5 rounded-full flex items-center gap-1 shadow-[0_2px_8px_rgba(0,0,0,0.85)] border text-[10px] font-mono font-bold whitespace-nowrap mb-0.5"
             style="background-color: #09090b; border-color: ${isSelected ? '#d4ff00' : 'rgba(255,255,255,0.2)'}; color: ${isSelected ? '#d4ff00' : '#ffffff'};">
          ${hasCharging ? `<span style="color: #d4ff00; font-size: 9px;">⚡</span>` : ''}
          <span>${priceText}</span>
        </div>

        <div class="relative flex items-center justify-center">
          ${isSelected ? `<div class="absolute -inset-1.5 rounded-full animate-ping opacity-60" style="background-color: ${diffColor};"></div>` : ''}
          <div class="w-5 h-5 rounded-full flex items-center justify-center shadow-md border-2"
               style="background-color: ${isSelected ? '#0284c7' : '#007aff'}; border-color: ${isSelected ? '#d4ff00' : '#ffffff'}; color: #ffffff;">
            <span style="font-size: 10px; font-weight: 900; font-family: monospace;">P</span>
          </div>
        </div>

        <div class="w-0 h-0 border-l-[3px] border-l-transparent border-r-[3px] border-r-transparent border-t-[4px] mx-auto -mt-0.5"
             style="border-top-color: ${isSelected ? '#d4ff00' : '#007aff'};"></div>
      </div>
    `;

    return L.divIcon({
      html,
      className: 'custom-leaflet-marker',
      iconSize: [60, 46],
      iconAnchor: [30, 46],
      popupAnchor: [0, -46]
    });
  };

  // 一鍵喚起原生導航
  const openNavigation = (lat: number, lng: number, name: string) => {
    const isApple = typeof navigator !== 'undefined' && /Mac|iPhone|iPod|iPad/i.test(navigator.userAgent);
    const destination = `${lat},${lng}`;
    const url = isApple
      ? `http://maps.apple.com/?daddr=${destination}&dirflg=d`
      : `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
    window.open(url, '_blank');
  };

  // 當選中停車場時
  const handleSelectLot = (lot: ParkingLot) => {
    setSelectedParking(lot);
    setSelectedCamera(null);
    setSelectedMeter(null);
    setMapCenter([lot.lat, lot.lng]);
    setMapZoom(16);
    setFlyTrigger(prev => prev + 1);
    setSheetStage('half');

    setShowFeedbackForm(false);
    setFeedbackError('');
    setFeedbackSuccess('');
    setFeedbackKw('');
    setFeedbackRating(5);
    setFeedbackNote('');
    setSelectedTestedGun('');

    if (sheetContentRef.current) {
      sheetContentRef.current.scrollTop = 0;
    }
  };

  // 關閉選中停車場
  const handleCloseSelected = () => {
    setSelectedParking(null);
    setSheetStage('collapsed');
    setShowFeedbackForm(false);
  };

  // 抽屜觸控滑動手勢
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartY.current === null) return;
    const touchEndY = e.changedTouches[0].clientY;
    const deltaY = touchEndY - touchStartY.current;
    touchStartY.current = null;

    if (deltaY < -40) {
      if (sheetStage === 'collapsed') {
        setSheetStage('half');
      } else if (sheetStage === 'half') {
        setSheetStage('full');
      }
    } else if (deltaY > 40) {
      if (sheetStage === 'full') {
        setSheetStage('half');
      } else if (sheetStage === 'half') {
        setSheetStage('collapsed');
      }
    }
  };

  // 切換抽屜階段
  const toggleSheetStage = () => {
    if (sheetStage === 'collapsed') {
      setSheetStage('half');
    } else if (sheetStage === 'half') {
      setSheetStage('full');
    } else {
      setSheetStage('half');
    }
  };

  // 篩選停車場清單
  const filteredLots = useMemo(() => {
    return parkingLots.filter(lot => {
      const matchSearch = lot.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (lot.address && lot.address.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchRegion = regionFilter === 'all' || lot.region === regionFilter;
      const matchDifficulty = difficultyFilter === 'all' || lot.difficultyTag === difficultyFilter;
      const matchCharging = !onlyChargingFilter || lot.hasCharging === true;
      const matchVideo = !onlyVideoFilter || Boolean(lot.videoGuide);
      return matchSearch && matchRegion && matchDifficulty && matchCharging && matchVideo;
    });
  }, [parkingLots, searchQuery, regionFilter, difficultyFilter, onlyChargingFilter, onlyVideoFilter]);

  // 聚合點位列表 - 停車場
  const parkingClusterItems = useMemo<ClusterMarkerItem[]>(() => {
    return filteredLots.map(lot => {
      let lat = Number(lot.lat);
      let lng = Number(lot.lng);
      if (lat > 100 && lng < 30) {
        const temp = lat;
        lat = lng;
        lng = temp;
      }
      return {
        id: lot.id,
        lat,
        lng,
        region: lot.region,
        icon: createMarkerIcon(lot, selectedParking?.id === lot.id),
        onClick: () => handleSelectLot(lot)
      };
    });
  }, [filteredLots, selectedParking]);

  // 聚合點位列表 - 交通快拍 CCTV
  const cctvClusterItems = useMemo<ClusterMarkerItem[]>(() => {
    return visibleCctvMarkers.map(cam => {
      let lat = Number(cam.lat);
      let lng = Number(cam.lng);
      if (lat > 100 && lng < 30) {
        const temp = lat;
        lat = lng;
        lng = temp;
      }
      return {
        id: cam.key,
        lat,
        lng,
        region: cam.region,
        icon: createCCTVMarkerIcon(cam, selectedCamera?.key === cam.key),
        onClick: () => {
          setSelectedCamera(cam);
          setSelectedParking(null);
          setSelectedMeter(null);
          setMapCenter([lat, lng]);
          setMapZoom(16);
          setFlyTrigger(prev => prev + 1);
        }
      };
    });
  }, [visibleCctvMarkers, selectedCamera]);

  // 聚合點位列表 - 實時停車收費錶
  const meterClusterItems = useMemo<ClusterMarkerItem[]>(() => {
    return filteredMeters.map(meter => {
      let lat = Number(meter.lat);
      let lng = Number(meter.lng);
      if (lat > 100 && lng < 30) {
        const temp = lat;
        lat = lng;
        lng = temp;
      }
      return {
        id: meter.meterId,
        lat,
        lng,
        region: meter.region,
        icon: createMeterMarkerIcon(meter, selectedMeter?.meterId === meter.meterId),
        onClick: () => {
          setSelectedMeter(meter);
          setSelectedParking(null);
          setSelectedCamera(null);
          setMapCenter([lat, lng]);
          setMapZoom(16);
          setFlyTrigger(prev => prev + 1);
          setSheetStage('half');
        }
      };
    });
  }, [filteredMeters, selectedMeter]);

  // 回報實測提交
  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddChargingFeedback || !selectedParking) return;

    const kwNum = parseInt(feedbackKw);
    if (!kwNum || kwNum <= 0) {
      setFeedbackError('請輸入有效的實測速度 (kW)！');
      return;
    }

    setIsSubmitting(true);
    setFeedbackError('');
    setFeedbackSuccess('');

    try {
      await onAddChargingFeedback(
        selectedParking.id,
        kwNum,
        feedbackRating,
        feedbackNote,
        selectedTestedGun || undefined
      );
      setFeedbackSuccess('🎉 感謝回報！充電實測大數據已同步更新！');
      setFeedbackKw('');
      setFeedbackNote('');
      setFeedbackRating(5);
      setSelectedTestedGun('');
      setTimeout(() => {
        setShowFeedbackForm(false);
        setFeedbackSuccess('');
      }, 2500);
    } catch (err: any) {
      setFeedbackError(err.message || '提交失敗，請重試！');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 車友點讚
  const handleLikeFeedback = (feedbackId: string) => {
    setLikedFeedbacks(prev => ({
      ...prev,
      [feedbackId]: (prev[feedbackId] || 0) + 1
    }));
  };

  // 高度設定映射 (Snap Points)
  const getSheetHeight = () => {
    switch (sheetStage) {
      case 'collapsed': return isEmbedded ? '130px' : '135px';
      case 'half': return isEmbedded ? '60%' : '55vh';
      case 'full': return isEmbedded ? '92%' : '90vh';
      default: return '135px';
    }
  };

  const paneProps = {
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
  };

  const containerClasses = isEmbedded 
    ? 'relative w-full h-full overflow-hidden bg-[#0a0a0a] rounded-3xl'
    : 'fixed inset-0 w-screen h-screen overflow-hidden bg-[#0a0a0a] z-[120]';

  // 1. 地圖渲染主體
  const mapElement = (
    <MapContainer
      center={HK_CENTER}
      zoom={11.5}
      style={{ width: '100%', height: '100%', background: '#0a0a0a' }}
      zoomControl={false}
      attributionControl={false}
    >
      {mapTileStyle === 'osm_dark' ? (
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          className="map-tiles-dark"
          maxZoom={19}
        />
      ) : mapTileStyle === 'carto_voyager' ? (
        <TileLayer
          attribution='&copy; OpenStreetMap &copy; CARTO'
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
          maxZoom={19}
        />
      ) : (
        <TileLayer
          attribution='&copy; OpenStreetMap &copy; CARTO'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          maxZoom={19}
        />
      )}

      <MapController center={mapCenter} zoom={mapZoom} flyTrigger={flyTrigger} />

      {activeMapMode === 'parking' && (
        <CyberMarkerClusterLayer
          items={parkingClusterItems}
          mode="parking"
          maxClusterRadius={38}
        />
      )}

      {activeMapMode === 'cctv' && (
        <CyberMarkerClusterLayer
          items={cctvClusterItems}
          mode="cctv"
          maxClusterRadius={38}
        />
      )}

      {activeMapMode === 'meter' && (
        <CyberMarkerClusterLayer
          items={meterClusterItems}
          mode="meter"
          maxClusterRadius={38}
        />
      )}
    </MapContainer>
  );

  // 2. 頂部浮動控制膠囊
  const topPillElement = (
    <div className="absolute top-3 sm:top-5 left-1/2 -translate-x-1/2 z-[500] w-[calc(100%-20px)] max-w-2xl pointer-events-auto">
      <div className="bg-black/85 backdrop-blur-xl border border-white/15 rounded-full px-2.5 py-1.5 shadow-[0_8px_32px_rgba(0,0,0,0.7)] flex items-center justify-between gap-1.5">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-colors cursor-pointer shrink-0"
            title="返回設定 / 主選單"
          >
            <ArrowLeft size={18} />
          </button>
        )}

        <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide py-0.5">
          <button
            type="button"
            onClick={() => {
              setActiveMapMode('parking');
              setOnlyChargingFilter(false);
              setSelectedCamera(null);
              setSelectedMeter(null);
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-mono font-bold transition-all flex items-center gap-1 whitespace-nowrap cursor-pointer ${
              activeMapMode === 'parking' && !onlyChargingFilter && !selectedMeter
                ? 'bg-[#d4ff00] text-black shadow-[0_0_12px_rgba(212,255,0,0.4)]'
                : 'bg-white/5 text-white/70 hover:text-white hover:bg-white/10'
            }`}
          >
            <span>全部</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveMapMode('parking');
              setSelectedCamera(null);
              setSelectedMeter(null);
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-mono font-bold transition-all flex items-center gap-1 whitespace-nowrap cursor-pointer ${
              activeMapMode === 'parking'
                ? 'bg-[#d4ff00]/20 border border-[#d4ff00] text-[#d4ff00]'
                : 'bg-white/5 text-white/70 hover:text-white hover:bg-white/10'
            }`}
          >
            <span>🅿️ 地圖難度</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveMapMode('parking');
              setOnlyChargingFilter(prev => !prev);
              setSelectedCamera(null);
              setSelectedMeter(null);
            }}
            className={`px-2.5 py-1.5 rounded-full text-xs font-mono font-bold transition-all flex items-center gap-1 whitespace-nowrap cursor-pointer ${
              onlyChargingFilter && activeMapMode === 'parking'
                ? 'bg-[#d4ff00] text-black shadow-[0_0_12px_rgba(212,255,0,0.4)]'
                : 'bg-white/5 text-white/70 hover:text-white hover:bg-white/10'
            }`}
            title="僅看設有充電之停車場"
          >
            <Zap size={11} className={onlyChargingFilter && activeMapMode === 'parking' ? "text-black" : "text-[#d4ff00]"} />
            <span>充電</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (activeMapMode === 'meter') {
                setActiveMapMode('parking');
                setSelectedMeter(null);
              } else {
                setActiveMapMode('meter');
                setSelectedParking(null);
                setSelectedCamera(null);
                setSheetStage('half');
              }
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-mono font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeMapMode === 'meter'
                ? 'bg-[#d4ff00] text-black shadow-[0_0_12px_rgba(212,255,0,0.4)]'
                : 'bg-white/5 text-white/70 hover:text-white hover:bg-white/10'
            }`}
            title="香港運輸署實時路旁停車收費錶空置資訊"
          >
            <span>🅿️ 咪錶</span>
            <span className={`w-1.5 h-1.5 rounded-full ${activeMapMode === 'meter' ? 'bg-black' : 'bg-[#d4ff00]'} animate-pulse`} />
          </button>

          <span className="text-white/20 select-none">│</span>

          <button
            type="button"
            onClick={() => {
              setActiveMapMode('cctv');
              setSelectedParking(null);
              setSelectedMeter(null);
              setSheetStage('half');
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-mono font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeMapMode === 'cctv'
                ? 'bg-red-500 text-white shadow-[0_0_12px_rgba(239,68,68,0.4)]'
                : 'bg-white/5 text-white/70 hover:text-white hover:bg-white/10'
            }`}
          >
            <Video size={13} className={activeMapMode === 'cctv' ? 'text-white' : 'text-red-400'} />
            <span>快拍</span>
          </button>

          <button
            type="button"
            onClick={() => setShowTunnelModal(true)}
            className="px-3 py-1.5 rounded-full text-xs font-mono font-bold transition-all flex items-center gap-1 whitespace-nowrap cursor-pointer bg-white/5 text-white/70 hover:text-white hover:bg-white/10"
            title="查看三隧分流即時收費與過海行車時間"
          >
            <Navigation size={13} className="text-sky-400" />
            <span>三隧分流</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNewsModal(true)}
            className="px-3 py-1.5 rounded-full text-xs font-mono font-bold transition-all flex items-center gap-1 whitespace-nowrap cursor-pointer bg-white/5 text-white/70 hover:text-white hover:bg-white/10"
            title="查看香港特別交通消息通告"
          >
            <AlertTriangle size={13} className="text-amber-400" />
            <span>特別消息</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            const styles: Array<typeof mapTileStyle> = ['osm_dark', 'carto_voyager', 'carto_dark'];
            const nextIdx = (styles.indexOf(mapTileStyle) + 1) % styles.length;
            setMapTileStyle(styles[nextIdx]);
          }}
          className="p-2 text-white/60 hover:text-[#d4ff00] hover:bg-white/10 rounded-full transition-colors cursor-pointer shrink-0"
          title={`當前底圖: ${mapTileStyle} (點擊切換)`}
        >
          <Layers size={17} />
        </button>
      </div>
    </div>
  );

  // 3. 地圖懸浮功能按鍵
  const mapControlsElement = (
    <div className="absolute right-3.5 top-20 z-[400] flex flex-col gap-2 pointer-events-auto">
      <button
        type="button"
        onClick={() => {
          setMapCenter(HK_CENTER);
          setMapZoom(11.5);
          setFlyTrigger(prev => prev + 1);
        }}
        className="w-10 h-10 rounded-2xl bg-black/80 backdrop-blur-md border border-white/15 text-white/80 hover:text-[#d4ff00] hover:border-[#d4ff00]/50 flex items-center justify-center transition-all shadow-xl cursor-pointer"
        title="回位全港中心"
      >
        <Compass size={18} />
      </button>

      <button
        type="button"
        onClick={() => {
          setMapZoom(prev => Math.min(prev + 1, 18));
          setFlyTrigger(prev => prev + 1);
        }}
        className="w-10 h-10 rounded-2xl bg-black/80 backdrop-blur-md border border-white/15 text-white/80 hover:text-white flex items-center justify-center text-lg font-bold transition-all shadow-xl cursor-pointer"
        title="放大地圖"
      >
        +
      </button>

      <button
        type="button"
        onClick={() => {
          setMapZoom(prev => Math.max(prev - 1, 10));
          setFlyTrigger(prev => prev + 1);
        }}
        className="w-10 h-10 rounded-2xl bg-black/80 backdrop-blur-md border border-white/15 text-white/80 hover:text-white flex items-center justify-center text-lg font-bold transition-all shadow-xl cursor-pointer"
        title="縮小地圖"
      >
        -
      </button>
    </div>
  );

  // 🌟 雙螢幕／摺疊展開設備自適應雙欄佈局 (Dual-Pane Layout)
  if (isDualOrExpanded) {
    return (
      <div className={isEmbedded ? "relative w-full h-full overflow-hidden bg-[#0a0a0a] rounded-3xl flex" : "parking-dual-container"}>
        {/* 左屏：地圖主視野 */}
        <div className="map-pane-left">
          <div className="absolute inset-0 w-full h-full z-0">
            {mapElement}
          </div>
          {topPillElement}
          {mapControlsElement}
        </div>

        {/* 右屏：資訊常駐詳情看板 */}
        <div className="detail-pane-right custom-scrollbar">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-white/10">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#d4ff00] animate-pulse" />
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-white">
                {selectedCamera 
                  ? '實時路面快拍 · CCTV LIVE' 
                  : selectedMeter 
                  ? '路旁停車收費錶 · METER INFO' 
                  : selectedParking 
                  ? '停車場詳情與難度 · LOT INFO' 
                  : activeMapMode === 'meter' 
                  ? '全港路旁咪錶 · METER DIRECTORY' 
                  : activeMapMode === 'cctv' 
                  ? '全港路面快拍 · CCTV DIRECTORY' 
                  : '全港難度與充電 · PARKING DIRECTORY'}
              </span>
            </div>
            <span className="text-[10px] font-mono text-cyber-green bg-cyber-green/10 border border-cyber-green/30 px-2.5 py-0.5 rounded-full font-bold">
              DUAL-PANE 雙聯屏
            </span>
          </div>

          <ParkingDetailPane {...paneProps} />
        </div>

        {/* 4. 過海三隧分流即時收費與時間面板 */}
        <AnimatePresence>
          {showTunnelModal && (
            <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowTunnelModal(false)}
                className="absolute inset-0 bg-black/85 backdrop-blur-md cursor-pointer"
              />
              <motion.div
                initial={{ y: '100%', opacity: 0.5 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: '100%', opacity: 0 }}
                transition={{ type: 'spring', damping: 28, stiffness: 300 }}
                className="relative w-full max-w-xl bg-[#141414] border-t sm:border border-white/15 rounded-t-[28px] sm:rounded-2xl shadow-3xl overflow-hidden z-10 p-4 sm:p-6 max-h-[90vh] overflow-y-auto custom-scrollbar"
              >
                <TunnelDashboard onClose={() => setShowTunnelModal(false)} />
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* 5. 道路事故與特別交通消息通告彈窗 */}
        <AnimatePresence>
          {showNewsModal && (
            <TrafficNewsModal onClose={() => setShowNewsModal(false)} />
          )}
        </AnimatePresence>
      </div>
    );
  }

  // 📱 單螢幕 iPhone 模式：維持原有一屏緊湊設計 (全螢幕底圖 ＋ 底部三段式拉動抽屜)
  return (
    <div className={containerClasses}>
      {/* 1. 全螢幕沉浸式地圖底圖 (Full-screen Map Canvas) */}
      <div className="absolute inset-0 w-full h-full z-0">
        {mapElement}
      </div>

      {/* 2. 頂部浮動控制膠囊 */}
      {topPillElement}

      {/* 3. 地圖懸浮功能按鍵 */}
      {mapControlsElement}

      {/* 4. 遮罩層 (當抽屜在 Full 階段時可點擊收合) */}
      <AnimatePresence>
        {sheetStage === 'full' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSheetStage('half')}
            className="absolute inset-0 bg-black/50 backdrop-blur-[2px] z-[550] cursor-pointer"
          />
        )}
      </AnimatePresence>

      {/* 5. 三段式底部滑動抽屜 (Bottom Sheet) */}
      <motion.div
        animate={{ height: getSheetHeight() }}
        transition={{ type: 'spring', damping: 28, stiffness: 260 }}
        className="absolute bottom-0 left-0 right-0 z-[600] bg-[#141414] border-t border-white/15 rounded-t-[28px] shadow-[0_-8px_32px_rgba(0,0,0,0.85)] flex flex-col pointer-events-auto"
        style={{
          boxShadow: '0 -10px 40px rgba(0,0,0,0.9), 0 -1px 0 rgba(212,255,0,0.15)'
        }}
      >
        {/* 抽屜頂部手柄 (Drag Handle) */}
        <div 
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onClick={toggleSheetStage}
          className="pt-2.5 pb-2 px-4 cursor-grab active:cursor-grabbing select-none shrink-0"
        >
          <div className="w-11 h-1.5 rounded-full bg-white/25 hover:bg-white/40 transition-colors mx-auto" />
          
          <div className="flex items-center justify-between mt-1 text-[10px] font-mono text-white/40">
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#d4ff00]"></span>
              {selectedMeter
                ? '選中路旁咪錶'
                : selectedParking 
                ? '選中停車場詳情' 
                : activeMapMode === 'meter'
                ? `香港路旁咪錶 (${filteredMeters.length} 處)`
                : activeMapMode === 'cctv'
                ? `交通快拍鏡頭 (${filteredCctvCameras.length} 處)`
                : `全港難度庫 (${filteredLots.length} 場)`}
            </span>
            <span className="text-[#d4ff00] hover:underline flex items-center gap-0.5">
              {sheetStage === 'collapsed' ? '向上展開 ⌃' : sheetStage === 'half' ? '完整詳情 ⌃' : '向下收合 ⌄'}
            </span>
          </div>
        </div>

        {/* 抽屜可滾動主體 */}
        <div 
          ref={sheetContentRef}
          className="flex-1 overflow-y-auto overflow-x-hidden px-4 custom-scrollbar"
          style={{
            WebkitOverflowScrolling: 'touch',
            paddingBottom: 'env(safe-area-inset-bottom, 30px)'
          }}
        >
          <ParkingDetailPane {...paneProps} />
        </div>
      </motion.div>

      {/* 6. 實時路面交通快拍 CCTV 彈窗 (僅在單螢幕模式下彈出，雙螢幕模式下常駐於右側看板) */}
      <AnimatePresence>
        {!isDualOrExpanded && selectedCamera && (
          <TrafficCCTVModal
            camera={selectedCamera}
            onClose={() => setSelectedCamera(null)}
            onSelectCamera={(cam) => {
              setSelectedCamera(cam);
              setMapCenter([cam.lat, cam.lng]);
              setMapZoom(16);
              setFlyTrigger(prev => prev + 1);
            }}
          />
        )}
      </AnimatePresence>

      {/* 7. 過海三隧分流即時收費與時間面板 */}
      <AnimatePresence>
        {showTunnelModal && (
          <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowTunnelModal(false)}
              className="absolute inset-0 bg-black/85 backdrop-blur-md cursor-pointer"
            />
            <motion.div
              initial={{ y: '100%', opacity: 0.5 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="relative w-full max-w-xl bg-[#141414] border-t sm:border border-white/15 rounded-t-[28px] sm:rounded-2xl shadow-3xl overflow-hidden z-10 p-4 sm:p-6 max-h-[90vh] overflow-y-auto custom-scrollbar"
            >
              <TunnelDashboard onClose={() => setShowTunnelModal(false)} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 8. 道路事故與特別交通消息通告彈窗 */}
      <AnimatePresence>
        {showNewsModal && (
          <TrafficNewsModal onClose={() => setShowNewsModal(false)} />
        )}
      </AnimatePresence>
    </div>
  );
};
