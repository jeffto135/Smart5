import { useState, useEffect } from 'react';

/**
 * 雙螢幕／摺疊展開設備自適應佈局偵測 Hook
 * 1. 支援現代雙視窗 Web 標準查詢 (horizontal-viewport-segments: 2, vertical-viewport-segments: 2)
 * 2. 寬度大於 640px (展開螢幕/寬螢幕/平板/雙聯中控屏)
 */
export const useScreenLayout = () => {
  const [isDualOrExpanded, setIsDualOrExpanded] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const hasDualSegments = 
        (window.matchMedia && window.matchMedia('(horizontal-viewport-segments: 2)').matches) ||
        (window.matchMedia && window.matchMedia('(vertical-viewport-segments: 2)').matches);
      const isExpandedWidth = window.innerWidth >= 640;
      return Boolean(hasDualSegments || isExpandedWidth);
    } catch {
      return window.innerWidth >= 640;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const checkLayout = () => {
      try {
        // 1. 支援現代雙視窗標準查詢 (horizontal-viewport-segments: 2)
        const hasDualH = window.matchMedia && window.matchMedia('(horizontal-viewport-segments: 2)').matches;
        const hasDualV = window.matchMedia && window.matchMedia('(vertical-viewport-segments: 2)').matches;
        // 2. 寬度大於 640px 且寬高比合理 (展開折疊屏、平板或寬屏中控台)
        const isExpandedWidth = window.innerWidth >= 640;

        setIsDualOrExpanded(Boolean(hasDualH || hasDualV || isExpandedWidth));
      } catch {
        setIsDualOrExpanded(window.innerWidth >= 640);
      }
    };

    checkLayout();

    window.addEventListener('resize', checkLayout);
    window.addEventListener('orientationchange', checkLayout);

    return () => {
      window.removeEventListener('resize', checkLayout);
      window.removeEventListener('orientationchange', checkLayout);
    };
  }, []);

  return { isDualOrExpanded };
};
