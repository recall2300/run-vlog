"use client";

import React, { useState, useEffect, useRef } from "react";
import { 
  Upload, Play, Download, Video, MousePointer2, Settings2, History
} from "lucide-react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import VideoCard from "@/components/VideoCard";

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

interface RenderingJob {
  job_id: string;
  status: string;
  progress: number;
  message: string;
  output_url?: string;
}

const API_BASE_URL = typeof window !== "undefined" ? `${window.location.protocol}//${window.location.hostname}:8001` : "http://localhost:8001";

export default function Home() {
  const [clips, setClips] = useState<VideoClip[]>([]);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [job, setJob] = useState<RenderingJob | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [activeTab, setActiveTab] = useState<'timeline' | 'preview'>('timeline');
  const [overlapTime, setOverlapTime] = useState<number>(1.0);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 200,
        tolerance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    // 시스템 모드 감지
    if (typeof window !== "undefined") {
      const matchMedia = window.matchMedia("(prefers-color-scheme: dark)");
      setIsDarkMode(matchMedia.matches);
      
      const listener = (e: MediaQueryListEvent) => setIsDarkMode(e.matches);
      matchMedia.addEventListener("change", listener);
      
      const savedClips = localStorage.getItem("ultra-video-editor-clips");
      if (savedClips) {
        try {
          setClips(JSON.parse(savedClips));
        } catch (e) {
          console.error("데이터 복구 실패:", e);
        }
      }
      setIsInitialized(true);
      
      return () => matchMedia.removeEventListener("change", listener);
    }
  }, []);

  useEffect(() => {
    if (isInitialized) {
      localStorage.setItem("ultra-video-editor-clips", JSON.stringify(clips));
    }
  }, [clips, isInitialized]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    setIsUploading(true);
    const files = Array.from(e.target.files);

    for (const file of files) {
      const formData = new FormData();
      formData.append("file", file);

      try {
        const res = await fetch(`${API_BASE_URL}/upload`, {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        setClips((prev) => [
          ...prev,
          {
            id: Math.random().toString(36).substr(2, 9),
            ...data,
            url: data.url.startsWith('http') ? data.url : `${API_BASE_URL}${data.url}`,
            rotation: 0,
            start: 0,
            end: data.duration,
          },
        ]);
      } catch (err) {
        console.error("업로드 실패:", err);
      }
    }
    setIsUploading(false);
    // 리셋 input
    e.target.value = '';
  };

  const handleUpdateClip = (id: string, start: number, end: number, rotation?: number) => {
    setClips((prev) =>
      prev.map((c) => (c.id === id ? { ...c, start, end, rotation: rotation ?? c.rotation } : c))
    );
  };

  const handleRemoveClip = (id: string) => {
    setClips((prev) => prev.filter((c) => c.id !== id));
  };

  const handleDragEnd = (event: any) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setClips((items) => {
        const oldIndex = items.findIndex((i) => i.id === active.id);
        const newIndex = items.findIndex((i) => i.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const startRendering = async () => {
    if (clips.length === 0) return;

    try {
      const res = await fetch(`${API_BASE_URL}/process`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clips: clips.map((c, i) => ({
            id: c.id,
            filename: c.filename,
            start_time: c.start,
            end_time: c.end,
            order: i,
            rotation: c.rotation
          })),
          quality: "original",
          fps: 60,
          overlap_time: overlapTime
        }),
      });
      const data = await res.json();
      setJob({ job_id: data.job_id, status: "queued", progress: 0, message: "대기 중..." });
    } catch (err) {
      console.error("렌더링 시작 실패:", err);
    }
  };

  const handleDownload = async (url: string) => {
    if (!url) return;
    setIsDownloading(true);
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `3dan_vlog_${Date.now()}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error("다운로드 에러:", err);
      window.open(url, "_blank"); // Fallback
    } finally {
      setIsDownloading(false);
    }
  };

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (job && (job.status === "processing" || job.status === "queued")) {
      interval = setInterval(async () => {
        try {
          const res = await fetch(`${API_BASE_URL}/status/${job.job_id}`);
          const data = await res.json();
          setJob((prev) => ({ ...prev!, ...data }));
          
          if (data.status === "completed") {
            setActiveTab('preview');
          }
        } catch (err) {
          console.error("상태 확인 실패:", err);
        }
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [job]);

  return (
    <main className={`h-screen overflow-hidden flex flex-col transition-colors duration-500 ${isDarkMode ? "bg-[#0a0a0a] text-white" : "bg-slate-50 text-slate-900"}`}>
      {/* Header */}
      <nav className={`shrink-0 z-50 border-b backdrop-blur-2xl px-6 py-4 flex justify-between items-center ${isDarkMode ? "border-white/5 bg-black/40" : "border-slate-200 bg-white/80"}`}>
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/30">
             <Video size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black tracking-tighter">3단 VLOG</h1>
            <p className={`text-[10px] font-bold tracking-widest ${isDarkMode ? "text-white/40" : "text-slate-500"}`}>인스타 업로드용 3단편집기</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
           <button onClick={() => { if(confirm("모든 작업을 초기화하시겠습니까?")) { localStorage.removeItem("ultra-video-editor-clips"); setClips([]); setJob(null); } }} className={`text-xs font-bold px-4 py-2 rounded-lg transition-all ${isDarkMode ? "bg-white/5 text-white/40 hover:bg-red-500/10 hover:text-red-400" : "bg-slate-100 text-slate-500 hover:bg-red-50 hover:text-red-500"}`}>
              프로젝트 초기화
           </button>
           <button onClick={() => setIsDarkMode(!isDarkMode)} className={`w-9 h-9 rounded-full flex items-center justify-center transition-all ${isDarkMode ? "bg-white/5 text-white/50 hover:bg-white/10" : "bg-slate-200 text-slate-600 hover:bg-slate-300"}`}>
              {isDarkMode ? "☾" : "☀"}
           </button>
        </div>
      </nav>

      {/* Mobile Tabs */}
      <div className="lg:hidden px-4 pt-4 shrink-0">
         <div className="flex bg-slate-100 dark:bg-white/5 p-1 rounded-[16px]">
           <button 
             onClick={() => setActiveTab('timeline')} 
             className={`flex-1 py-2.5 text-sm font-black rounded-[12px] transition-all ${activeTab === 'timeline' ? 'bg-white text-indigo-600 shadow-sm dark:bg-white/10 dark:text-indigo-400' : 'text-slate-500 dark:text-white/40'}`}
           >
             타임라인 ({clips.length})
           </button>
           <button 
             onClick={() => setActiveTab('preview')} 
             className={`flex-1 py-2.5 text-sm font-black rounded-[12px] transition-all ${activeTab === 'preview' ? 'bg-white text-indigo-600 shadow-sm dark:bg-white/10 dark:text-indigo-400' : 'text-slate-500 dark:text-white/40'}`}
           >
             미리보기 및 렌더링
           </button>
         </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 max-w-screen-2xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 h-full overflow-hidden">
        
        {/* Left Column: Timeline */}
        <div className={`${activeTab === 'timeline' ? 'flex' : 'hidden'} lg:flex lg:col-span-7 flex-col h-full overflow-hidden`}>
          <div className="flex justify-between items-end mb-4 shrink-0 px-2">
             <div>
                <h2 className="text-2xl font-black mb-1">타임라인</h2>
                <p className={`text-xs font-medium ${isDarkMode ? "text-white/40" : "text-slate-500"}`}>순서를 드래그하여 변경하고 구간을 설정하세요.</p>
             </div>
             
             <div>
                <input ref={fileInputRef} type="file" multiple accept="video/*" onChange={handleFileUpload} className="hidden" />
                <button 
                   onClick={() => fileInputRef.current?.click()}
                   className="flex items-center gap-2 px-5 py-3 bg-indigo-600 text-white rounded-[16px] font-bold shadow-md shadow-indigo-600/20 active:scale-95 transition-transform text-sm"
                >
                   {isUploading ? (
                     <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                   ) : (
                     <Upload size={16} />
                   )}
                   <span>{isUploading ? "업로드 중..." : "미디어 추가"}</span>
                </button>
             </div>
          </div>

          <div className="flex-1 overflow-y-auto pr-2 pb-10 scrollbar-hide">
            {clips.length === 0 ? (
              <div className={`h-64 rounded-[32px] border-2 border-dashed flex flex-col items-center justify-center gap-4 transition-colors ${isDarkMode ? "border-white/5 bg-white/[0.01]" : "border-slate-200 bg-slate-50"}`}>
                 <div className={`w-16 h-16 rounded-2xl flex items-center justify-center ${isDarkMode ? "bg-white/5 text-white/20" : "bg-white shadow-sm text-slate-300"}`}>
                    <MousePointer2 size={24} />
                 </div>
                 <p className={`text-sm font-bold text-center ${isDarkMode ? "text-white/30" : "text-slate-400"}`}>
                   파일을 이 영역에 드래그하거나<br/>버튼을 눌러 미디어를 추가하세요
                 </p>
              </div>
            ) : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                <SortableContext items={clips.map(c => c.id)} strategy={verticalListSortingStrategy}>
                  {clips.map((clip) => (
                    <VideoCard
                      key={clip.id}
                      clip={clip}
                      isDarkMode={isDarkMode}
                      onUpdate={handleUpdateClip}
                      onRemove={handleRemoveClip}
                    />
                  ))}
                </SortableContext>
              </DndContext>
            )}
          </div>
        </div>

        {/* Right Column: Export Settings & Preview */}
        <div className={`${activeTab === 'preview' ? 'flex' : 'hidden'} lg:flex lg:col-span-5 h-full overflow-hidden flex-col`}>
           <div className={`flex flex-col h-full p-6 rounded-[32px] border ${isDarkMode ? "bg-white/[0.02] border-white/5" : "bg-white border-slate-200 shadow-xl shadow-slate-200/40"}`}>
              
              <div className="flex items-center gap-3 mb-6 shrink-0">
                 <div className="w-10 h-10 bg-indigo-500/10 rounded-xl flex items-center justify-center">
                    <Settings2 className="text-indigo-500" size={20} />
                 </div>
                 <div>
                   <h2 className="text-xl font-black">출력 미리보기</h2>
                   <p className={`text-xs font-bold ${isDarkMode ? "text-white/40" : "text-slate-500"}`}>전체 {clips.length}개 클립 선택됨</p>
                 </div>
              </div>

              <div className="flex-1 flex flex-col overflow-y-auto scrollbar-hide min-h-0">
                {job && job.status === "completed" && job.output_url ? (
                  <div className="flex-1 flex flex-col items-center justify-between min-h-0 h-full">
                     <div className={`relative flex-1 min-h-0 w-full max-w-[280px] rounded-[20px] overflow-hidden bg-black border mb-4 shrink ${isDarkMode ? "border-white/10" : "border-slate-200 shadow-inner"}`}>
                        <video 
                          src={`${API_BASE_URL}${job.output_url}`} 
                          controls 
                          autoPlay 
                          className="absolute inset-0 w-full h-full object-contain"
                        />
                     </div>
                     <div className="flex flex-col gap-2 w-full shrink-0">
                        <button 
                          onClick={() => handleDownload(`${API_BASE_URL}${job.output_url}`)}
                          disabled={isDownloading}
                          className="flex items-center justify-center gap-2 w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-[16px] font-bold shadow-lg shadow-indigo-600/20 transition-all active:scale-95 disabled:opacity-50"
                        >
                           {isDownloading ? (
                             <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                           ) : (
                             <Download size={18} />
                           )}
                           <span>{isDownloading ? "다운로드 중..." : "마스터 영상 다운로드"}</span>
                        </button>
                        <button onClick={() => setJob(null)} className={`w-full py-2.5 rounded-[16px] font-bold text-sm ${isDarkMode ? "bg-white/5 text-white/50 hover:bg-white/10" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
                           새로운 영상 만들기
                        </button>
                     </div>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col">
                     <div className="flex flex-col gap-4 mb-4 shrink-0">
                        <div className={`p-4 rounded-[16px] border ${isDarkMode ? "bg-white/[0.01] border-white/5" : "bg-slate-50 border-slate-100"}`}>
                           <div className="flex items-center justify-between mb-2">
                              <span className={`text-[10px] font-black uppercase tracking-widest ${isDarkMode ? "text-white/40" : "text-slate-400"}`}>출력 규격</span>
                              <span className="text-[10px] font-black text-indigo-500 bg-indigo-500/10 px-2 py-0.5 rounded-md">자동 최적화</span>
                           </div>
                           <div className="flex items-center gap-2 text-sm font-bold">
                              <History size={16} className="text-indigo-500" />
                              <span>원본 10-bit 색감 및 해상도 유지</span>
                           </div>
                        </div>

                        <div className={`p-4 rounded-[16px] border ${isDarkMode ? "bg-white/[0.01] border-white/5" : "bg-slate-50 border-slate-100"}`}>
                           <div className="flex items-center justify-between mb-2">
                              <span className={`text-[10px] font-black uppercase tracking-widest ${isDarkMode ? "text-white/40" : "text-slate-400"}`}>영상 오버랩 시간</span>
                              <span className="text-[10px] font-black text-indigo-500 bg-indigo-500/10 px-2 py-0.5 rounded-md">{overlapTime.toFixed(1)}초</span>
                           </div>
                           <input 
                             type="range" 
                             min="0" 
                             max="3" 
                             step="0.1" 
                             value={overlapTime} 
                             onChange={(e) => setOverlapTime(parseFloat(e.target.value))}
                             className="w-full accent-indigo-500" 
                           />
                        </div>

                        {job ? (
                           <div className={`p-5 rounded-[16px] border ${isDarkMode ? "bg-white/[0.01] border-white/5" : "bg-indigo-50 border-indigo-100"}`}>
                              <div className="flex justify-between items-center mb-3">
                                 <span className="text-sm font-black text-indigo-500">{job.message}</span>
                                 <span className="text-sm font-black">{job.progress}%</span>
                              </div>
                              <div className={`h-2 w-full rounded-full overflow-hidden ${isDarkMode ? "bg-white/10" : "bg-indigo-200"}`}>
                                 <div className="h-full bg-indigo-500 transition-all duration-500" style={{ width: `${job.progress}%` }} />
                              </div>
                           </div>
                        ) : (
                           <button 
                             onClick={startRendering}
                             disabled={clips.length === 0}
                             className={`w-full py-4 rounded-[16px] font-black text-base shadow-xl transition-all active:scale-95 flex items-center justify-center gap-2 ${
                               clips.length > 0 
                                 ? "bg-indigo-600 text-white shadow-indigo-600/20 hover:bg-indigo-500" 
                                 : "bg-slate-200 text-slate-400 cursor-not-allowed dark:bg-white/5 dark:text-white/20 dark:border-white/5"
                             }`}
                           >
                              <Play size={18} fill="currentColor" />
                              <span>마스터 영상 제작하기</span>
                           </button>
                        )}
                     </div>
                     <div className="flex-1"></div>
                  </div>
                )}
              </div>
           </div>
        </div>
      </div>
    </main>
  );
}
