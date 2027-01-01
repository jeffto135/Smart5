export interface SyncVehicleStateOptions {
  logsList?: any[];
  vehicleId?: string;
  updateVehicle?: (vehicleId: string, data: any) => Promise<void>;
}

const getRecordTimeMs = (item: any): number => {
  const raw = item?.recordDate ?? item?.timestamp ?? item?.date ?? item?.createdAt;
  if (!raw) return 0;
  if (typeof raw?.toMillis === 'function') return raw.toMillis();
  if (typeof raw?.toDate === 'function') return raw.toDate().getTime();
  if (typeof raw === 'object' && typeof raw.seconds === 'number') {
    return raw.seconds * 1000 + Math.floor((raw.nanoseconds || 0) / 1e6);
  }
  const ms = new Date(raw).getTime();
  return isNaN(ms) ? 0 : ms;
};

const getRecordOdo = (item: any): number => {
  const raw = item?.odoKM ?? item?.totalKM ?? item?.mileage ?? item?.odometer ?? item?.odo;
  const num = Number(raw);
  return !isNaN(num) && num > 0 ? num : 0;
};

const isOdoEligibleRecord = (r: any): boolean => {
  if (!r) return false;
  if (r.odoKM !== undefined && r.odoKM !== null && Number(r.odoKM) > 0) return true;
  if (r.totalKM !== undefined && r.totalKM !== null && Number(r.totalKM) > 0) return true;
  if (r.mileage !== undefined && r.mileage !== null && Number(r.mileage) > 0) return true;
  const t = String(r.type || '').toLowerCase();
  if (!t || t === 'driving' || t === 'charging' || t === 'drive' || t === 'charge' || t === 'maintenance') {
    return getRecordOdo(r) > 0;
  }
  return false;
};

const extractSocValue = (r: any): number | null => {
  if (!r) return null;
  const t = String(r.type || '').toLowerCase();
  const isCharging = t === 'charging' || t === 'charge' || r.isCharging === true;
  const isDriving = t === 'driving' || t === 'drive' || !t;

  const hasExplicitSoc =
    r.afterSOC !== undefined ||
    r.currentSOC !== undefined ||
    r.endSoc !== undefined ||
    r.soc !== undefined ||
    r.battery !== undefined ||
    r.batteryPercent !== undefined;

  if (!hasExplicitSoc) return null;

  // For non-driving / non-charging expense records (e.g., parking / accessory / other),
  // ignore placeholder battery/endSoc unless an explicit afterSOC/currentSOC was saved.
  if (!isCharging && !isDriving) {
    const explicit = r.afterSOC ?? r.currentSOC;
    if (explicit === undefined || explicit === null || explicit === '') return null;
    const num = Number(explicit);
    return !isNaN(num) ? Math.min(100, Math.max(0, num)) : null;
  }

  const raw = isCharging
    ? (r.afterSOC ?? r.endSoc ?? r.currentSOC ?? r.soc ?? r.battery ?? r.batteryPercent)
    : (r.afterSOC ?? r.currentSOC ?? r.soc ?? r.battery ?? r.batteryPercent ?? r.endSoc);

  if (raw === undefined || raw === null || raw === '') return null;
  const num = Number(raw);
  return !isNaN(num) ? Math.min(100, Math.max(0, num)) : null;
};

/**
 * 合併 recordsList 與未重複的 legacy logsList，確保任何時候都能取得完整的時間序列狀態。
 */
const mergeRecordsAndLogs = (recordsList: any[], logsList?: any[]): any[] => {
  const normalizedRecords = [...(recordsList || [])];
  if (!logsList || logsList.length === 0) return normalizedRecords;

  const seenMinutes = new Set<number>();
  const seenDateOdos = new Set<string>();
  const seenTimeWindows: number[] = [];

  normalizedRecords.forEach(r => {
    const ms = getRecordTimeMs(r);
    if (ms > 0) {
      seenMinutes.add(Math.floor(ms / 60000));
      seenTimeWindows.push(ms);
      const d = new Date(ms);
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const odo = getRecordOdo(r);
      if (odo > 0) {
        seenDateOdos.add(`${dateStr}_${odo}`);
      }
    }
  });

  logsList.forEach(l => {
    const ms = getRecordTimeMs(l);
    const lOdo = Number(l?.odo ?? l?.odometer ?? 0);
    const lDate =
      l?.date ||
      (ms > 0
        ? (() => {
            const d = new Date(ms);
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          })()
        : '');

    // Skip mirrored logs already represented in recordsList
    if (ms > 0 && seenTimeWindows.some(t => Math.abs(t - ms) <= 2000)) return;
    if (lDate && lOdo > 0 && seenDateOdos.has(`${lDate}_${lOdo}`)) return;
    if (ms > 0 && seenMinutes.has(Math.floor(ms / 60000))) return;

    const isCharge = l?.isCharging || l?.type === 'charge';
    normalizedRecords.push({
      ...l,
      type: isCharge ? 'charging' : 'driving',
      odoKM: lOdo > 0 ? lOdo : undefined,
      afterSOC: isCharge ? (l?.endSoc ?? l?.soc ?? l?.batteryPercent) : undefined,
      currentSOC: l?.soc ?? l?.batteryPercent,
      recordDate: l?.timestamp || l?.date || l?.createdAt
    });
  });

  return normalizedRecords;
};

/**
 * 每次執行完「新增、編輯、刪除」記錄後，重新計算最新一筆有效總里程 (ODO) 與電量 (SOC %)，
 * 並同步寫回資料庫與前端全域狀態，確保首頁數據隨時準確回退或更新。
 */
export const syncLatestVehicleState = async (
  recordsList: any[],
  updateUserProfile: (data: any) => Promise<void>,
  options?: SyncVehicleStateOptions
): Promise<{ nextODO: number; nextSOC: number }> => {
  const combined = mergeRecordsAndLogs(recordsList, options?.logsList);

  // 1. 確保記錄按日期與建立時間由新到舊排序 (最新在最前)
  const sorted = [...combined].sort((a, b) => {
    const timeDiff = getRecordTimeMs(b) - getRecordTimeMs(a);
    if (timeDiff !== 0) return timeDiff;
    return getRecordOdo(b) - getRecordOdo(a);
  });

  // 2. 找出剩餘記錄中「最新一筆有效總里程 (ODO)」
  const latestOdoRecord = sorted.find(isOdoEligibleRecord);
  const nextODO = latestOdoRecord ? getRecordOdo(latestOdoRecord) : 0;

  // 3. 找出剩餘記錄中「最新一筆有效電量 (SOC %)」
  // 注意：若是充電記錄，應取充電後的電量 (afterSOC || endSoc || soc)；若是行車記錄，取剩餘電量 (currentSOC || soc)
  let nextSOC = 100;
  for (const rec of sorted) {
    const socVal = extractSocValue(rec);
    if (socVal !== null) {
      nextSOC = socVal;
      break;
    }
  }

  // 4. 寫回資料庫 (userProfiles/{uid} & users/{uid}) 並即時更新前端全域 State
  await updateUserProfile({
    currentODO: nextODO,
    baseSOC: nextSOC,
    currentSOC: nextSOC,
    lastUpdated: new Date().toISOString()
  });

  // 5. 若有綁定車輛，同步更新車輛主檔的 lastOdometer 與 lastBatteryPercent
  if (options?.vehicleId && options?.updateVehicle) {
    await options.updateVehicle(options.vehicleId, {
      lastOdometer: nextODO,
      lastBatteryPercent: nextSOC
    });
  }

  return { nextODO, nextSOC };
};
