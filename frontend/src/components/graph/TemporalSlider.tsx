// ==============================================================================
// Project ARGUS-INT - Temporal Slider Component (4D Graph Travel)
// ==============================================================================

'use client';

import { useMemo, useState } from 'react';
import { useAppStore } from '@/lib/store';

export function TemporalSlider() {
  const nodes = useAppStore((state) => state.nodes);
  const graphFilter = useAppStore((state) => state.graphFilter);
  const setGraphFilter = useAppStore((state) => state.setGraphFilter);
  const [fallbackMax] = useState(() => Date.now());

  const timeBoundaries = useMemo(() => {
    const timestamps = nodes
      .map((node) => (node.first_seen ? new Date(node.first_seen).getTime() : null))
      .filter((timestamp): timestamp is number => timestamp !== null);

    if (timestamps.length === 0) {
      return { min: fallbackMax - 86_400_000, max: fallbackMax };
    }

    return {
      min: Math.min(...timestamps),
      max: Math.max(...timestamps),
    };
  }, [fallbackMax, nodes]);

  const sliderValue = Math.min(
    timeBoundaries.max,
    Math.max(timeBoundaries.min, graphFilter.timeRange?.[1] ?? timeBoundaries.max)
  );

  const handleSliderChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setGraphFilter({
      timeRange: [timeBoundaries.min, Number(event.target.value)],
    });
  };

  const formatDate = (timestamp: number) => `${new Date(timestamp).toISOString().replace('T', ' ').slice(0, 19)} Z`;

  return (
    <div className="temporal-slider animate-in">
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-xs)', color: 'var(--accent-primary)' }}>
        <svg fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" width="16" height="16">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span style={{ fontWeight: 600, fontSize: '11px', textTransform: 'uppercase' }}>4D Time Travel</span>
      </div>

      <input
        type="range"
        min={timeBoundaries.min}
        max={timeBoundaries.max}
        value={sliderValue}
        onChange={handleSliderChange}
      />

      <div className="temporal-label">{formatDate(sliderValue)}</div>
    </div>
  );
}

export default TemporalSlider;
