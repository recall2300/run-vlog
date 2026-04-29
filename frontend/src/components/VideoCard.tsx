"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { 
  GripVertical, Trash2, RotateCw, Clock, 
  Monitor, HardDrive, Volume2, VolumeX
} from "lucide-react";

interface VideoClip {
  id: string;
  filename: string;
  duration: number;
  width: number;
  height: number;
  fps: number;
  size: number;
  url: string;
  rotation: number;
  start: number;
  end: number;
}

interface VideoCardProps {
  clip: VideoClip;
  isDarkMode: boolean;
  onUpdate: (id: string, start: number, end: number, rotation?: number) => void;
  onRemove: (id: string) => void;
}

export default function VideoCard({ clip, isDarkMode, onUpdate, onRemove }: VideoCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: clip.id });

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(clip.start);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const sliderRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 0,
  };

  const handleRotate = () => {
    const nextRotation = (clip.rotation + 90) % 360;
    onUpdate(clip.id, clip.start, clip.end, nextRotation);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = (seconds % 60).toFixed(1);
    return `${mins}:${secs.padStart(4, "0")}`;
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  const updateLoop = useCallback(() => {
    const video = videoRef.current;
    if (!video || !isPlaying) return;

    setCurrentTime(video.currentTime);

    if (video.currentTime >= clip.end - 0.05) {
      video.currentTime = clip.start;
      if (video.paused) video.play().catch(() => {});
    }

    rafRef.current = requestAnimationFrame(updateLoop);
  }, [clip.start, clip.end, isPlaying]);

  useEffect(() => {
    if (isPlaying) {
      rafRef.current = requestAnimationFrame(updateLoop);
    } else {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    }
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, updateLoop]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      video.currentTime = clip.start;
      video.play().catch(() => {});
    };
    
    video.currentTime = clip.start;

    return () => {
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('ended', onEnded);
    };
  }, [clip.start]);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current) {
      if (isPlaying) videoRef.current.pause();
      else {
        setIsMuted(false);
        videoRef.current.muted = false;
        videoRef.current.play().catch(() => {});
      }
    }
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current) {
      const newMuted = !isMuted;
      setIsMuted(newMuted);
      videoRef.current.muted = newMuted;
    }
  };

  const handleSliderClick = (e: React.MouseEvent | React.TouchEvent, type: 'start' | 'end') => {
    if (!sliderRef.current) return;
    const moveHandler = (moveEvent: MouseEvent | TouchEvent) => {
      if (!sliderRef.current) return;
      const rect = sliderRef.current.getBoundingClientRect();
      const clientX = 'touches' in moveEvent ? moveEvent.touches[0].clientX : (moveEvent as MouseEvent).clientX;
      const pos = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const time = parseFloat((pos * clip.duration).toFixed(1));
      if (type === 'start') onUpdate(clip.id, Math.min(time, clip.end - 0.1), clip.end);
      else onUpdate(clip.id, clip.start, Math.max(time, clip.start + 0.1));
    };
    const upHandler = () => {
      document.removeEventListener('mousemove', moveHandler);
      document.removeEventListener('mouseup', upHandler);
      document.removeEventListener('touchmove', moveHandler);
      document.removeEventListener('touchend', upHandler);
    };
    document.addEventListener('mousemove', moveHandler);
    document.addEventListener('mouseup', upHandler);
    document.addEventListener('touchmove', moveHandler);
    document.addEventListener('touchend', upHandler);
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group relative rounded-[28px] mb-4 overflow-hidden border transition-all duration-300 ${
        isDragging ? "opacity-50 scale-95" : ""
      } ${
        isDarkMode 
          ? "bg-white/[0.02] border-white/5" 
          : "bg-white border-slate-100 shadow-md"
      }`}
    >
      <div className="flex items-stretch h-40">
        {/* Left: Drag Handle */}
        <div {...attributes} {...listeners} className={`w-8 flex items-center justify-center cursor-grab active:cursor-grabbing border-r transition-colors ${isDarkMode ? "bg-white/[0.01] border-white/5 text-white/5 hover:text-white/20" : "bg-slate-50 border-slate-50 text-slate-200 hover:text-slate-400"}`}>
          <GripVertical size={14} />
        </div>

        {/* Middle: Video Preview (Compact) */}
        <div 
          onClick={togglePlay}
          className={`relative w-32 flex-shrink-0 bg-black cursor-pointer overflow-hidden flex items-center justify-center`}
        >
          <video
            ref={videoRef}
            src={clip.url}
            muted={isMuted}
            playsInline
            className="w-full h-full object-contain"
            style={{ transform: `rotate(${clip.rotation}deg)` }}
          />
          <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors" />
          <button onClick={toggleMute} className="absolute bottom-2 right-2 p-1.5 bg-black/40 backdrop-blur-md rounded-full text-white/70 hover:text-white transition-all z-20">
             {isMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
          </button>
        </div>

        {/* Right: Content & Controls */}
        <div className="flex-1 p-4 flex flex-col justify-between min-w-0">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h3 className={`text-sm font-black truncate mb-1.5 ${isDarkMode ? "text-white/90" : "text-slate-800"}`}>
                {clip.filename}
              </h3>
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${isDarkMode ? "bg-white/5 text-white/40" : "bg-slate-100 text-slate-500"}`}>
                  {clip.width}x{clip.height}
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${isDarkMode ? "bg-indigo-500/10 text-indigo-400" : "bg-indigo-50 text-indigo-600"}`}>
                  {formatSize(clip.size)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
               <button onClick={handleRotate} title="회전" className={`p-2 rounded-xl border transition-all ${isDarkMode ? "bg-white/5 border-white/5 text-white/30 hover:text-indigo-400" : "bg-slate-50 border-slate-50 text-slate-300 hover:text-indigo-600"}`}>
                 <RotateCw size={14} />
               </button>
               <button onClick={() => onRemove(clip.id)} title="삭제" className={`p-2 rounded-xl border transition-all ${isDarkMode ? "bg-white/5 border-white/5 text-white/30 hover:text-red-400" : "bg-slate-50 border-slate-50 text-slate-300 hover:text-red-500"}`}>
                 <Trash2 size={14} />
               </button>
            </div>
          </div>

          <div className={`mt-2 p-3 rounded-2xl ${isDarkMode ? "bg-white/[0.01]" : "bg-slate-50/50"}`}>
            <div className="flex justify-between items-center mb-3">
              <div className="flex items-center gap-1.5 text-[10px] font-black tracking-widest text-indigo-500/60">
                 <Clock size={10} />
                 <span>구간 설정</span>
              </div>
              <div className="flex items-center gap-2 text-[10px] font-black">
                 <span className="text-indigo-500">{formatTime(clip.start)}</span>
                 <span className={isDarkMode ? "text-white/10" : "text-slate-300"}>/</span>
                 <span className="text-indigo-500">{formatTime(clip.end)}</span>
              </div>
            </div>

            <div className="relative h-6 flex items-center px-1">
              <div ref={sliderRef} className={`absolute inset-x-1 h-1 rounded-full ${isDarkMode ? "bg-white/5" : "bg-slate-200"}`}>
                 <div className="absolute h-full bg-indigo-500/40 rounded-full" style={{ left: `${(clip.start / clip.duration) * 100}%`, width: `${((clip.end - clip.start) / clip.duration) * 100}%` }} />
              </div>
              <div onMouseDown={(e) => handleSliderClick(e, 'start')} className="absolute w-5 h-5 bg-white border-2 border-indigo-500 rounded-lg shadow-lg cursor-ew-resize z-10 flex items-center justify-center transition-transform active:scale-125" style={{ left: `calc(${(clip.start / clip.duration) * 100}% - 4px)` }}>
                 <div className="w-[1px] h-2 bg-indigo-500/30" />
              </div>
              <div onMouseDown={(e) => handleSliderClick(e, 'end')} className="absolute w-5 h-5 bg-white border-2 border-indigo-500 rounded-lg shadow-lg cursor-ew-resize z-10 flex items-center justify-center transition-transform active:scale-125" style={{ left: `calc(${(clip.end / clip.duration) * 100}% - 16px)` }}>
                 <div className="w-[1px] h-2 bg-indigo-500/30" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
