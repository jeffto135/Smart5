import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Trash2, Save, X } from 'lucide-react';
import { RecordItem, RecordType } from '../types';
import { format } from 'date-fns';
import { ConfirmationModal } from './ui/ConfirmationModal';

export type EditableRecordItem = RecordItem & {
  _source?: 'record' | 'log';
  source?: string;
  mileage?: number;
  km?: number;
  odo?: number;
  soc?: number;
  battery?: number;
  batteryPercent?: number;
  cost?: number;
  timestamp?: any;
  date?: string;
  isCharging?: boolean;
};

interface RecordEditModalProps {
  record: EditableRecordItem;
  onSave: (recordId: string, data: Partial<RecordItem>) => Promise<void>;
  onDelete: (recordId: string) => Promise<void>;
  onClose: () => void;
}

const VALID_RECORD_TYPES: RecordType[] = [
  'driving',
  'charging',
  'maintenance',
  'parking',
  'accessory',
  'other'
];

function formatSaveError(err: any): string {
  const raw = err?.message || String(err || '未知錯誤');
  try {
    const parsed = JSON.parse(raw);
    if (parsed && parsed.error) {
      if (String(parsed.error).includes('permission') || String(parsed.error).includes('PERMISSION_DENIED')) {
        return '權限不足，請重新登入後再試。';
      }
      return String(parsed.error);
    }
  } catch {
    // Plain error message
  }
  return raw;
}

function normalizeRecordForEdit(rec: EditableRecordItem) {
  let resolvedType: RecordType = 'driving';
  if (rec.type && VALID_RECORD_TYPES.includes(rec.type)) {
    resolvedType = rec.type;
  } else if ((rec.type as string) === 'charge' || rec.isCharging === true) {
    resolvedType = 'charging';
  } else if (rec.source === 'driving_log' || rec._source === 'log' || (rec.type as string) === 'drive' || !rec.type) {
    resolvedType = 'driving';
  }

  const rawOdo = rec.odoKM ?? rec.totalKM ?? rec.mileage ?? rec.odometer ?? rec.odo ?? rec.km;
  const odoStr = rawOdo !== undefined && rawOdo !== null && String(rawOdo) !== '' ? String(rawOdo) : '';

  const rawSoc = rec.afterSOC ?? rec.currentSOC ?? rec.endSoc ?? rec.soc ?? rec.battery ?? rec.batteryPercent;
  const socStr = rawSoc !== undefined && rawSoc !== null && String(rawSoc) !== '' ? String(rawSoc) : '';

  const rawLocation = (rec.location || '').trim();
  const locationStr = rawLocation === '日常行車' ? '' : rawLocation;

  const rawAmount = rec.amountHKD ?? rec.amount ?? rec.cost ?? 0;
  const rawKwh = rec.kwhAdded ?? rec.kwh ?? 0;

  const rawDate = rec.recordDate ?? rec.timestamp ?? rec.date;
  let dateObj = new Date();
  if (rawDate && typeof (rawDate as any).toDate === 'function') {
    dateObj = (rawDate as any).toDate();
  } else if (rawDate) {
    const parsed = new Date(rawDate as any);
    if (!isNaN(parsed.getTime())) {
      dateObj = parsed;
    }
  }

  return {
    type: resolvedType,
    amountHKD: String(rawAmount),
    kwhAdded: String(rawKwh),
    location: locationStr,
    notes: rec.notes || '',
    odoKM: odoStr,
    currentSOC: socStr,
    consumption: rec.consumption !== undefined && rec.consumption !== null ? String(rec.consumption) : '',
    dateObj,
    dateStr: format(dateObj, 'yyyy-MM-dd')
  };
}

export const RecordEditModal: React.FC<RecordEditModalProps> = ({
  record,
  onSave,
  onDelete,
  onClose
}) => {
  const initial = normalizeRecordForEdit(record);

  const [type, setType] = useState<RecordType>(initial.type);
  const [amountHKD, setAmountHKD] = useState<string>(initial.amountHKD);
  const [kwhAdded, setKwhAdded] = useState<string>(initial.kwhAdded);
  const [location, setLocation] = useState<string>(initial.location);
  const [notes, setNotes] = useState<string>(initial.notes);
  const [odoKM, setOdoKM] = useState<string>(initial.odoKM);
  const [currentSOC, setCurrentSOC] = useState<string>(initial.currentSOC);
  const [consumption, setConsumption] = useState<string>(initial.consumption);
  const [dateStr, setDateStr] = useState<string>(initial.dateStr);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const originalTime = format(initial.dateObj, 'HH:mm:ss');
      const combinedDate = new Date(`${dateStr}T${originalTime}`);
      const finalDate = isNaN(combinedDate.getTime()) ? new Date(dateStr) : combinedDate;
      const finalDateStr = format(finalDate, 'yyyy-MM-dd');

      const finalAmount = amountHKD !== '' && !isNaN(Number(amountHKD))
        ? Math.max(0, parseFloat(Number(amountHKD).toFixed(2)))
        : 0;
      const finalKwh = type === 'charging' && kwhAdded !== '' && !isNaN(Number(kwhAdded))
        ? Math.max(0, parseFloat(Number(kwhAdded).toFixed(2)))
        : 0;

      const updateData: Partial<RecordItem> = {
        collectionName: record.collectionName ?? (record._source === 'log' ? 'vehicleLogs' : 'records'),
        type,
        amountHKD: finalAmount,
        amount: finalAmount,
        cost: finalAmount,
        kwhAdded: finalKwh,
        kwh: finalKwh,
        location: location.trim(),
        notes: notes.trim(),
        date: finalDateStr,
        recordDate: finalDate as any,
        timestamp: finalDate as any
      };

      if (type === 'driving' || type === 'charging') {
        if (odoKM !== '' && !isNaN(Number(odoKM))) {
          const odoVal = Math.max(0, Number(odoKM));
          updateData.odoKM = odoVal;
          updateData.totalKM = odoVal;
          updateData.mileage = odoVal;
          updateData.odometer = odoVal;
          updateData.odo = odoVal;
        }
        if (currentSOC !== '' && !isNaN(Number(currentSOC))) {
          const socVal = Math.min(100, Math.max(0, Number(currentSOC)));
          updateData.currentSOC = socVal;
          updateData.soc = socVal;
          updateData.battery = socVal;
          updateData.afterSOC = socVal;
          updateData.endSoc = socVal;
          updateData.batteryPercent = socVal;
        }
        if (type === 'driving' && consumption !== '' && !isNaN(Number(consumption))) {
          updateData.consumption = Math.max(0, Number(consumption));
        }
      }

      await onSave(record.id, updateData);
      onClose();
    } catch (err: any) {
      setErrorMsg('儲存失敗：' + formatSaveError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await onDelete(record.id);
      setShowDeleteConfirm(false);
      onClose();
    } catch (err: any) {
      setShowDeleteConfirm(false);
      setErrorMsg('刪除失敗：' + formatSaveError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const parsedAmount = Number(amountHKD) || 0;
  const parsedKwh = Number(kwhAdded) || 0;
  const unitPrice = parsedKwh > 0 ? (parsedAmount / parsedKwh).toFixed(2) : null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 pb-[85px] sm:pb-6 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/85 backdrop-blur-sm"
        onClick={onClose}
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        className="glass-card w-full max-w-md p-6 relative z-10 border-cyber-green/30 space-y-5 max-h-[calc(100dvh-110px)] overflow-y-auto overscroll-contain custom-scrollbar my-auto"
      >
        <div className="flex justify-between items-center pb-3 border-b border-white/10">
          <div>
            <h3 className="text-lg font-mono font-bold uppercase text-cyber-green">編輯開支記錄</h3>
            <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">
              EDIT EXPENSE / CHARGING ENTRY
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/40 hover:text-white p-1 cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs font-mono">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Type Selector */}
          <div className="space-y-1">
            <label className="text-[10px] font-mono uppercase text-cyber-green/70">開支分類 / Category</label>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'driving', label: '🚗 日常行車' },
                { id: 'charging', label: '⚡ 充電' },
                { id: 'parking', label: '🅿️ 泊車' },
                { id: 'maintenance', label: '🛠️ 保養' },
                { id: 'accessory', label: '🛍️ 配件' },
                { id: 'other', label: '📝 其他' }
              ].map(cat => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setType(cat.id as RecordType)}
                  className={`py-2 px-1 text-xs font-mono rounded-xl border transition-all cursor-pointer ${
                    type === cat.id
                      ? 'bg-cyber-green/20 border-cyber-green text-cyber-green font-bold shadow-[0_0_10px_rgba(204,255,0,0.2)]'
                      : 'bg-white/5 border-white/10 text-white/50 hover:bg-white/10'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Amount & kWh in 2 columns */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[10px] font-mono uppercase text-cyber-green/70">金額 (HKD)</label>
              <div className="relative">
                <input
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0.0"
                  value={amountHKD}
                  onChange={(e) => setAmountHKD(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 font-mono text-white focus:outline-none focus:border-cyber-green text-sm"
                />
              </div>
            </div>

            {type === 'charging' ? (
              <div className="space-y-1">
                <label className="text-[10px] font-mono uppercase text-cyber-green/70">充入度數 (kWh)</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={kwhAdded}
                  onChange={(e) => setKwhAdded(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 font-mono text-white focus:outline-none focus:border-cyber-green text-sm"
                  placeholder="35.5"
                />
              </div>
            ) : (
              <div className="space-y-1">
                <label className="text-[10px] font-mono uppercase text-cyber-green/70">記錄日期</label>
                <input
                  type="date"
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 font-mono text-white focus:outline-none focus:border-cyber-green text-sm"
                  required
                />
              </div>
            )}
          </div>

          {/* If charging, calculate price badge & date */}
          {type === 'charging' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-cyber-green/10 border border-cyber-green/30 text-xs font-mono">
                <span className="text-white/60">⚡ 換算每度電單價:</span>
                <span className="text-cyber-green font-bold font-mono">
                  {unitPrice ? `HK$ ${unitPrice} / kWh` : '-- / kWh'}
                </span>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono uppercase text-cyber-green/70">充電日期</label>
                <input
                  type="date"
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 font-mono text-white focus:outline-none focus:border-cyber-green text-sm"
                  required
                />
              </div>
            </div>
          )}

          {/* If driving or charging, show ODO, SOC, and optional Consumption fields */}
          {(type === 'driving' || type === 'charging') && (
            <div className="p-3.5 rounded-xl bg-white/[0.02] border border-cyber-green/30 space-y-3">
              <span className="text-[10px] font-mono uppercase text-cyber-green font-bold block">
                {type === 'charging' ? '⚡ 充電車況數據 (CHARGING STATE)' : '🚗 日常行車數據 (DRIVING DATA)'}
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-white/70">總里程 (ODO KM)</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={odoKM}
                    onChange={(e) => setOdoKM(e.target.value)}
                    placeholder="例: 12500"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 font-mono text-white focus:outline-none focus:border-cyber-green text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-white/70">
                    {type === 'charging' ? '充後電量 (SOC %)' : '電量 (SOC %)'}
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    max="100"
                    value={currentSOC}
                    onChange={(e) => setCurrentSOC(e.target.value)}
                    placeholder={type === 'charging' ? '例: 90' : '例: 76'}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 font-mono text-white focus:outline-none focus:border-cyber-green text-sm"
                  />
                </div>
              </div>
              {type === 'driving' && (
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-white/70">平均能耗 (kWh/100km，選填)</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={consumption}
                    onChange={(e) => setConsumption(e.target.value)}
                    placeholder="例: 18.5"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 font-mono text-white focus:outline-none focus:border-cyber-green text-sm"
                  />
                </div>
              )}
            </div>
          )}

          {/* Location */}
          <div className="space-y-1">
            <label className="text-[10px] font-mono uppercase text-cyber-green/70">地點 / 商戶名稱</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="例：Evoasis / 又一城停車場 / 原廠"
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 font-mono text-white focus:outline-none focus:border-cyber-green text-sm"
            />
          </div>

          {/* Notes */}
          <div className="space-y-1">
            <label className="text-[10px] font-mono uppercase text-cyber-green/70">備忘備註 (選填)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="例如：夜間半價充電 / 免泊消費折抵"
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 font-mono text-white focus:outline-none focus:border-cyber-green text-xs resize-none"
            />
          </div>

          {/* Action Buttons */}
          <div className="pt-2 pb-1 flex gap-3">
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              disabled={isSubmitting}
              className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 transition-colors flex items-center justify-center cursor-pointer disabled:opacity-50"
              title="刪除此記錄"
            >
              <Trash2 size={18} />
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 py-3 px-4 rounded-xl bg-cyber-green text-black font-mono font-bold text-sm uppercase hover:bg-cyber-green/80 transition-all shadow-[0_0_20px_rgba(204,255,0,0.3)] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save size={18} />
              {isSubmitting ? '儲存中...' : '儲存修改'}
            </button>
          </div>
        </form>
      </motion.div>

      <ConfirmationModal
        isOpen={showDeleteConfirm}
        title="刪除記錄"
        message="此操作無法撤銷，確定要永久刪除此筆記錄嗎？"
        variant="danger"
        confirmText="永久刪除"
        isLoading={isSubmitting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </div>
  );
};
