"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { 
  GripVertical, Trash2, RotateCw, Clock, 
  Monitor, HardDrive, Volume2, VolumeX, Calendar, Activity
} from "lucide-react";

interface VideoClip {
  id: string;
  filename: string;
  duration: number;
  width: number;
  height: number;
  fps?: number;
  size: number;
  creation_time?: string;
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
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const sliderRef = useRef<HTMLDivElement>(null);

  const style = {
    transform: CSS.Translate.toString(transform),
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

  const formatDate = (dateString?: string) => {
    if (!dateString) return "";
    const d = new Date(dateString);
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    
    // 타임라인 마지막 바의 설정(clip.end)을 따르도록 이벤트 루프 적용
    const onTimeUpdate = () => {
      // 0.05초 오차를 두어 부드럽게 루프되도록 처리
      if (video.currentTime >= clip.end - 0.05) {
        video.currentTime = clip.start;
        if (!video.paused) {
          video.play().catch(() => {});
        }
      }
    };
    
    // 구간 시작점 변경시 비디오도 해당 구간으로 이동
    if (video.currentTime < clip.start || video.currentTime > clip.end) {
      video.currentTime = clip.start;
    }

    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('timeupdate', onTimeUpdate);

    return () => {
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('timeupdate', onTimeUpdate);
    };
  }, [clip.start, clip.end]);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current) {
      // 재생 중이면 일시정지, 멈춰있으면 재생하도록 정확하게 제어
      if (!videoRef.current.paused) {
        videoRef.current.pause();
        setIsPlaying(false);
      } else {
        setIsMuted(false);
        videoRef.current.muted = false;
        videoRef.current.play().catch(() => {});
        setIsPlaying(true);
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
      className={`group relative rounded-[28px] mb-4 overflow-hidden border transition-colors duration-300 ${
        isDragging ? "opacity-70 scale-100 shadow-2xl border-indigo-500 z-50 relative" : ""
      } ${
        isDarkMode 
          ? "bg-white/[0.02] border-white/5" 
          : "bg-white border-slate-200 shadow-sm"
      }`}
    >
      <div className="flex flex-col sm:flex-row items-stretch sm:h-40">
        {/* Drag Handle */}
        <div {...attributes} {...listeners} className={`touch-none h-8 sm:h-auto sm:w-8 flex items-center justify-center cursor-grab active:cursor-grabbing border-b sm:border-b-0 sm:border-r transition-colors ${isDarkMode ? "bg-white/[0.01] border-white/5 text-white/5 hover:text-white/20" : "bg-slate-50 border-slate-100 text-slate-300 hover:text-slate-500"}`}>
          <GripVertical size={14} className="rotate-90 sm:rotate-0" />
        </div>

        {/* Video Preview */}
        <div 
          onClick={togglePlay}
          className={`relative w-full sm:w-36 h-32 sm:h-auto flex-shrink-0 bg-black cursor-pointer overflow-hidden flex items-center justify-center`}
        >
          <video
            ref={videoRef}
            src={clip.url}
            muted={isMuted}
            playsInline
            className="w-full h-full object-contain"
            style={{ transform: `rotate(${clip.rotation}deg)` }}
          />
          <div className={`absolute inset-0 transition-colors ${isPlaying ? "bg-transparent" : "bg-black/30 group-hover:bg-black/10"}`} />
          {!isPlaying && (
            <div className="absolute inset-0 flex items-center justify-center text-white/70">
              <div className="w-8 h-8 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center pl-0.5">
                 <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
              </div>
            </div>
          )}
          <button onClick={toggleMute} className="absolute bottom-2 right-2 p-1.5 bg-black/40 backdrop-blur-md rounded-full text-white/70 hover:text-white transition-all z-20">
             {isMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
          </button>
        </div>

        {/* Content & Controls */}
        <div className="flex-1 p-4 flex flex-col justify-between min-w-0">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <h3 className={`text-sm font-black truncate mb-2 ${isDarkMode ? "text-white/90" : "text-slate-800"}`}>
                {clip.filename}
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${isDarkMode ? "bg-white/5 text-white/40" : "bg-slate-100 text-slate-500"}`}>
                  <Monitor size={10} />
                  {clip.width}x{clip.height}
                </span>
                <span className={`flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${isDarkMode ? "bg-white/5 text-white/40" : "bg-slate-100 text-slate-500"}`}>
                  <Activity size={10} />
                  {clip.fps ? `${Math.round(clip.fps)} FPS` : '60 FPS'}
                </span>
                <span className={`flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${isDarkMode ? "bg-indigo-500/10 text-indigo-400" : "bg-indigo-50 text-indigo-600"}`}>
                  <HardDrive size={10} />
                  {formatSize(clip.size)}
                </span>
                {clip.creation_time && (
                  <span className={`flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${isDarkMode ? "bg-white/5 text-white/40" : "bg-slate-100 text-slate-500"}`}>
                    <Calendar size={10} />
                    {formatDate(clip.creation_time)}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
               <button onClick={handleRotate} title="회전" className={`p-2 rounded-xl border transition-all ${isDarkMode ? "bg-white/5 border-white/5 text-white/30 hover:text-indigo-400" : "bg-white border-slate-200 text-slate-400 hover:text-indigo-600 hover:bg-slate-50"}`}>
                 <RotateCw size={14} />
               </button>
               <button onClick={() => onRemove(clip.id)} title="삭제" className={`p-2 rounded-xl border transition-all ${isDarkMode ? "bg-white/5 border-white/5 text-white/30 hover:text-red-400" : "bg-white border-slate-200 text-slate-400 hover:text-red-500 hover:bg-red-50"}`}>
                 <Trash2 size={14} />
               </button>
            </div>
          </div>

          <div className={`mt-3 sm:mt-2 p-3 rounded-2xl ${isDarkMode ? "bg-white/[0.01]" : "bg-slate-50"}`}>
            <div className="flex justify-between items-center mb-3">
              <div className="flex items-center gap-1.5 text-[10px] font-black tracking-widest text-indigo-500">
                 <Clock size={10} />
                 <span>구간 설정</span>
              </div>
              <div className="flex items-center gap-2 text-[10px] font-black">
                 <span className="text-indigo-500">{formatTime(clip.start)}</span>
                 <span className={isDarkMode ? "text-white/10" : "text-slate-300"}>/</span>
                 <span className="text-indigo-500">{formatTime(clip.end)}</span>
              </div>
            </div>

            <div className="relative h-6 flex items-center px-2">
              <div ref={sliderRef} className={`absolute inset-x-2 h-1 rounded-full ${isDarkMode ? "bg-white/5" : "bg-slate-200"}`}>
                 <div className="absolute h-full bg-indigo-500/40 rounded-full" style={{ left: `${(clip.start / clip.duration) * 100}%`, width: `${((clip.end - clip.start) / clip.duration) * 100}%` }} />
              </div>
              <div onMouseDown={(e) => handleSliderClick(e, 'start')} onTouchStart={(e) => handleSliderClick(e, 'start')} className="absolute w-5 h-5 bg-white border-2 border-indigo-500 rounded-lg shadow-lg cursor-ew-resize z-10 flex items-center justify-center transition-transform active:scale-125" style={{ left: `calc(${(clip.start / clip.duration) * 100}% - 4px)` }}>
                 <div className="w-[1px] h-2 bg-indigo-500/30" />
              </div>
              <div onMouseDown={(e) => handleSliderClick(e, 'end')} onTouchStart={(e) => handleSliderClick(e, 'end')} className="absolute w-5 h-5 bg-white border-2 border-indigo-500 rounded-lg shadow-lg cursor-ew-resize z-10 flex items-center justify-center transition-transform active:scale-125" style={{ left: `calc(${(clip.end / clip.duration) * 100}% - 16px)` }}>
                 <div className="w-[1px] h-2 bg-indigo-500/30" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
