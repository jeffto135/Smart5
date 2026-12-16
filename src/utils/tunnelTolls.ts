export interface TunnelTollResult {
  whc: number;
  cht: number;
  ehc: number;
  period: string;
}

export const getHKDate = (now: Date = new Date()): Date => {
  const hkDateStr = now.toLocaleString('en-US', { timeZone: 'Asia/Hong_Kong' });
  return new Date(hkDateStr);
};

export const calculateTunnelTolls = (now = new Date()): TunnelTollResult => {
  const day = now.getDay(); // 0 = 星期日, 1~6 = 星期一至六
  const mins = now.getHours() * 60 + now.getMinutes(); // 當天總分鐘數

  // 1️⃣ 星期日及公眾假期 (day === 0)
  if (day === 0) {
    // 非繁忙時段：19:30 - 10:00 (全線 $20)
    if (mins < 10 * 60 || mins >= 19 * 60 + 30) {
      return { whc: 20, cht: 20, ehc: 20, period: '非繁忙時段' };
    }
    // 早上過渡：10:00 - 10:15 (西隧 $20->$36, 紅/東隧 $20->$30，每2分鐘+$2)
    if (mins >= 10 * 60 && mins < 10 * 60 + 15) {
      const step = Math.floor((mins - 10 * 60) / 2) * 2;
      return {
        whc: Math.min(36, 20 + step),
        cht: Math.min(30, 20 + step),
        ehc: Math.min(30, 20 + step),
        period: '過渡時段'
      };
    }
    // 傍晚過渡：19:15 - 19:30 (西隧 $36->$20, 紅/東隧 $30->$20，每2分鐘-$2)
    if (mins >= 19 * 60 + 15 && mins < 19 * 60 + 30) {
      const step = Math.floor((mins - (19 * 60 + 15)) / 2) * 2;
      return {
        whc: Math.max(20, 36 - step),
        cht: Math.max(20, 30 - step),
        ehc: Math.max(20, 30 - step),
        period: '過渡時段'
      };
    }
    // 日間一般時段：10:15 - 19:15 (西隧 $36, 紅/東隧 $30)
    return { whc: 36, cht: 30, ehc: 30, period: '假日一般時段' };
  }

  // 2️⃣ 星期一至六 (day === 1 ~ 6，注意星期五和星期六都屬於此列！)
  // 非繁忙時段：19:30 - 07:30 (全線 $20)
  if (mins < 7 * 60 + 30 || mins >= 19 * 60 + 30) {
    return { whc: 20, cht: 20, ehc: 20, period: '非繁忙時段' };
  }
  // 早上過渡：07:30 - 08:08 (西隧 $20->$60, 紅/東隧 $20->$40，每2分鐘+$2)
  if (mins >= 7 * 60 + 30 && mins < 8 * 60 + 8) {
    const step = Math.floor((mins - (7 * 60 + 30)) / 2) * 2;
    return {
      whc: Math.min(60, 20 + step),
      cht: Math.min(40, 20 + step),
      ehc: Math.min(40, 20 + step),
      period: '早上過渡時段'
    };
  }
  // 早上繁忙：08:08 - 10:15 (西隧 $60, 紅/東隧 $40)
  if (mins >= 8 * 60 + 8 && mins < 10 * 60 + 15) {
    return { whc: 60, cht: 40, ehc: 40, period: '早上繁忙時段' };
  }
  // 午前過渡：10:15 - 10:43 (西隧 $60->$30, 紅/東隧 $40->$30，每2分鐘-$2)
  if (mins >= 10 * 60 + 15 && mins < 10 * 60 + 43) {
    const step = Math.floor((mins - (10 * 60 + 15)) / 2) * 2;
    return {
      whc: Math.max(30, 60 - step),
      cht: Math.max(30, 40 - step),
      ehc: Math.max(30, 40 - step),
      period: '一般過渡時段'
    };
  }
  // 日間一般時段：10:43 - 16:30 (三隧全線劃一 $30！)
  if (mins >= 10 * 60 + 43 && mins < 16 * 60 + 30) {
    return { whc: 30, cht: 30, ehc: 30, period: '一般時段' };
  }
  // 傍晚過渡：16:30 - 16:58 (西隧 $30->$60, 紅/東隧 $30->$40，每2分鐘+$2)
  if (mins >= 16 * 60 + 30 && mins < 16 * 60 + 58) {
    const step = Math.floor((mins - (16 * 60 + 30)) / 2) * 2;
    return {
      whc: Math.min(60, 30 + step),
      cht: Math.min(40, 30 + step),
      ehc: Math.min(40, 30 + step),
      period: '傍晚過渡時段'
    };
  }
  // 傍晚繁忙：16:58 - 19:00 (西隧 $60, 紅/東隧 $40)
  if (mins >= 16 * 60 + 58 && mins < 19 * 60) {
    return { whc: 60, cht: 40, ehc: 40, period: '傍晚繁忙時段' };
  }
  // 晚間過渡：19:00 - 19:30 (西隧 $60->$20, 紅/東隧 $40->$20，每2分鐘-$2)
  const step = Math.floor((mins - 19 * 60) / 2) * 2;
  return {
    whc: Math.max(20, 60 - step),
    cht: Math.max(20, 40 - step),
    ehc: Math.max(20, 40 - step),
    period: '晚間過渡時段'
  };
};
