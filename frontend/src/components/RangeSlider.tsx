"use client";

import React, { useCallback, useEffect, useState, useRef } from "react";

interface RangeSliderProps {
  min: number;
  max: number;
  start: number;
  end: number;
  onChange: (start: number, end: number) => void;
}

const RangeSlider: React.FC<RangeSliderProps> = ({
  min,
  max,
  start,
  end,
  onChange,
}) => {
  const [minVal, setMinVal] = useState(start);
  const [maxVal, setMaxVal] = useState(end);
  const minValRef = useRef(start);
  const maxValRef = useRef(end);
  const range = useRef<HTMLDivElement>(null);

  const getPercent = useCallback(
    (value: number) => Math.round(((value - min) / (max - min)) * 100),
    [min, max]
  );

  useEffect(() => {
    setMinVal(start);
    minValRef.current = start;
  }, [start]);

  useEffect(() => {
    setMaxVal(end);
    maxValRef.current = end;
  }, [end]);

  useEffect(() => {
    const minPercent = getPercent(minVal);
    const maxPercent = getPercent(maxVal);

    if (range.current) {
      range.current.style.left = `${minPercent}%`;
      range.current.style.width = `${maxPercent - minPercent}%`;
    }
  }, [minVal, maxVal, getPercent]);

  const formatTime = (time: number) => {
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="relative w-full h-12 flex items-center group/slider">
      {/* 슬라이더 트랙 */}
      <div className="absolute w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
        <div ref={range} className="absolute h-full bg-indigo-500/40" />
      </div>

      <input
        type="range"
        min={min}
        max={max}
        step={0.1}
        value={minVal}
        onChange={(event) => {
          const value = Math.min(Number(event.target.value), maxVal - 0.5);
          setMinVal(value);
          minValRef.current = value;
          onChange(value, maxVal);
        }}
        className="absolute w-full pointer-events-none appearance-none bg-transparent z-30"
      />
      <input
        type="range"
        min={min}
        max={max}
        step={0.1}
        value={maxVal}
        onChange={(event) => {
          const value = Math.max(Number(event.target.value), minVal + 0.5);
          setMaxVal(value);
          maxValRef.current = value;
          onChange(minVal, value);
        }}
        className="absolute w-full pointer-events-none appearance-none bg-transparent z-30"
      />

      {/* 핸들 라벨 (툴팁) */}
      <div 
        className="absolute pointer-events-none text-[9px] font-bold text-indigo-400 -top-4 transition-opacity opacity-0 group-hover/slider:opacity-100"
        style={{ left: `${getPercent(minVal)}%`, transform: 'translateX(-50%)' }}
      >
        {formatTime(minVal)}
      </div>
      <div 
        className="absolute pointer-events-none text-[9px] font-bold text-indigo-400 -top-4 transition-opacity opacity-0 group-hover/slider:opacity-100"
        style={{ left: `${getPercent(maxVal)}%`, transform: 'translateX(-50%)' }}
      >
        {formatTime(maxVal)}
      </div>

      <style jsx global>{`
        input[type="range"]::-webkit-slider-thumb {
          pointer-events: all;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          border: 2px solid #6366f1;
          background: #ffffff;
          cursor: pointer;
          appearance: none;
          box-shadow: 0 0 10px rgba(99, 102, 241, 0.4);
          transition: transform 0.1s ease;
        }
        input[type="range"]::-webkit-slider-thumb:active {
          transform: scale(1.2);
        }
        input[type="range"]::-moz-range-thumb {
          pointer-events: all;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          border: 2px solid #6366f1;
          background: #ffffff;
          cursor: pointer;
          box-shadow: 0 0 10px rgba(99, 102, 241, 0.4);
        }
      `}</style>
    </div>
  );
};

export default RangeSlider;
