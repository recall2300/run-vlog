"use client";

import React, { useState, useEffect } from "react";
import { 
  Upload, Scissors, Play, CheckCircle2, AlertCircle, 
  Settings2, Download, Video, History, MousePointer2
} from "lucide-react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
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
  fps: number;
  size: number;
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

export default function Home() {
  const [clips, setClips] = useState<VideoClip[]>([]);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [job, setJob] = useState<RenderingJob | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    const savedClips = localStorage.getItem("ultra-video-editor-clips");
    if (savedClips) {
      try {
        setClips(JSON.parse(savedClips));
      } catch (e) {
        console.error("데이터 복구 실패:", e);
      }
    }
    setIsInitialized(true);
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
        const res = await fetch("http://localhost:8000/upload", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        setClips((prev) => [
          ...prev,
          {
            id: Math.random().toString(36).substr(2, 9),
            ...data,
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
      const res = await fetch("http://localhost:8000/process", {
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
          fps: 60
        }),
      });
      const data = await res.json();
      setJob({ job_id: data.job_id, status: "queued", progress: 0, message: "대기 중..." });
    } catch (err) {
      console.error("렌더링 시작 실패:", err);
    }
  };

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (job && (job.status === "processing" || job.status === "queued")) {
      interval = setInterval(async () => {
        try {
          const res = await fetch(`http://localhost:8000/status/${job.job_id}`);
          const data = await res.json();
          setJob((prev) => ({ ...prev!, ...data }));
        } catch (err) {
          console.error("상태 확인 실패:", err);
        }
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [job]);

  return (
    <main className={`min-h-screen transition-colors duration-700 ${isDarkMode ? "bg-[#050505] text-white" : "bg-slate-50 text-slate-900"}`}>
      {/* Header */}
      <nav className={`sticky top-0 z-50 border-b backdrop-blur-2xl px-8 py-5 flex justify-between items-center ${isDarkMode ? "border-white/5 bg-black/40" : "border-slate-200 bg-white/80"}`}>
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-2xl shadow-indigo-500/40">
             <Video size={24} className="text-white" />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tighter">울트라 비디오 에디터</h1>
            <p className={`text-[10px] font-bold tracking-widest uppercase ${isDarkMode ? "text-white/30" : "text-slate-400"}`}>3단 프로 시스템</p>
          </div>
        </div>
        
        <div className="flex items-center gap-6">
           <button onClick={() => { if(confirm("모든 작업을 초기화하시겠습니까?")) { localStorage.removeItem("ultra-video-editor-clips"); setClips([]); } }} className={`text-[10px] font-bold px-4 py-2 rounded-xl transition-all ${isDarkMode ? "bg-white/5 text-white/30 hover:bg-red-500/10 hover:text-red-400" : "bg-slate-100 text-slate-400 hover:bg-red-50 hover:text-red-500"}`}>
              프로젝트 초기화
           </button>
           <button onClick={() => setIsDarkMode(!isDarkMode)} className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${isDarkMode ? "bg-white/5 text-white/40 hover:bg-white/10" : "bg-slate-100 text-slate-400 hover:bg-slate-200"}`}>
              {isDarkMode ? "☾" : "☀"}
           </button>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-12">
        {/* Left Column: Timeline */}
        <div className="lg:col-span-7 space-y-8">
          <div className="flex justify-between items-end mb-4">
             <div>
                <h2 className="text-3xl font-black mb-2">타임라인</h2>
                <p className={`text-sm font-medium ${isDarkMode ? "text-white/40" : "text-slate-500"}`}>편집 상태가 실시간으로 자동 저장됩니다</p>
             </div>
             
             <label className="group relative cursor-pointer active:scale-95 transition-all">
                <input type="file" multiple accept="video/*" onChange={handleFileUpload} className="hidden" />
                <div className="flex items-center gap-3 px-8 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-[24px] font-bold shadow-xl shadow-indigo-600/20 transition-all">
                   {isUploading ? (
                     <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                   ) : (
                     <Upload size={20} />
                   )}
                   <span>{isUploading ? "업로드 중..." : "미디어 추가"}</span>
                </div>
             </label>
          </div>

          {clips.length === 0 ? (
            <div className={`h-96 rounded-[48px] border-2 border-dashed flex flex-col items-center justify-center gap-6 transition-colors ${isDarkMode ? "border-white/5 bg-white/[0.01]" : "border-slate-200 bg-slate-50/50"}`}>
               <div className={`w-20 h-20 rounded-3xl flex items-center justify-center ${isDarkMode ? "bg-white/5 text-white/20" : "bg-slate-100 text-slate-300"}`}>
                  <MousePointer2 size={32} />
               </div>
               <p className={`font-bold text-center ${isDarkMode ? "text-white/20" : "text-slate-400"}`}>
                 파일을 이 영역에 드래그하거나<br/>미디어 추가 버튼을 눌러주세요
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

        {/* Right Column: Export Settings & Preview */}
        <div className="lg:col-span-5">
           <div className={`sticky top-32 p-8 rounded-[48px] border ${isDarkMode ? "bg-white/[0.02] border-white/5" : "bg-white border-slate-200 shadow-2xl shadow-slate-200/50"}`}>
              <div className="flex items-center gap-4 mb-10">
                 <div className="w-12 h-12 bg-indigo-500/10 rounded-2xl flex items-center justify-center">
                    <Settings2 className="text-indigo-500" />
                 </div>
                 <h2 className="text-2xl font-black">출력 설정 및 미리보기</h2>
              </div>

              {job && job.status === "completed" && job.output_url ? (
                <div className="space-y-6 mb-10">
                   <div className={`relative aspect-[9/16] w-full max-h-[500px] rounded-[32px] overflow-hidden bg-black border ${isDarkMode ? "border-white/10" : "border-slate-200"}`}>
                      <video 
                        src={job.output_url} 
                        controls 
                        autoPlay 
                        className="w-full h-full object-contain"
                      />
                   </div>
                   <div className="flex flex-col gap-3">
                      <a href={job.output_url} download className="flex items-center justify-center gap-3 w-full py-5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-[24px] font-black shadow-lg shadow-indigo-600/20 transition-all">
                         <Download size={20} />
                         <span>마스터 영상 다운로드</span>
                      </a>
                      <button onClick={() => setJob(null)} className={`w-full py-4 rounded-[24px] font-bold text-sm ${isDarkMode ? "bg-white/5 text-white/40 hover:bg-white/10" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}>
                         새로운 영상 만들기
                      </button>
                   </div>
                </div>
              ) : (
                <div className="space-y-8 mb-10">
                   <div className={`p-6 rounded-[32px] border ${isDarkMode ? "bg-white/[0.01] border-white/5" : "bg-slate-50/50 border-slate-100"}`}>
                      <div className="flex items-center justify-between mb-2">
                         <span className={`text-[10px] font-black uppercase tracking-widest ${isDarkMode ? "text-white/30" : "text-slate-500"}`}>출력 규격</span>
                         <span className="text-[10px] font-black text-indigo-500">자동 최적화됨</span>
                      </div>
                      <div className="flex items-center gap-3">
                         <History size={16} className="text-indigo-500" />
                         <span className="text-sm font-bold">원본 해상도 & 60 FPS 유지</span>
                      </div>
                   </div>

                   {job ? (
                    <div className={`p-8 rounded-[32px] border ${isDarkMode ? "bg-white/[0.01] border-white/5" : "bg-indigo-500/5"}`}>
                       <div className="flex justify-between items-center mb-4">
                          <span className="text-sm font-black text-indigo-500">{job.message}</span>
                          <span className="text-sm font-black">{job.progress}%</span>
                       </div>
                       <div className={`h-2.5 w-full rounded-full overflow-hidden ${isDarkMode ? "bg-white/10" : "bg-slate-200"}`}>
                          <div className="h-full bg-indigo-500 transition-all duration-500" style={{ width: `${job.progress}%` }} />
                       </div>
                    </div>
                   ) : (
                    <button 
                      onClick={startRendering}
                      disabled={clips.length === 0}
                      className={`w-full py-6 rounded-[32px] font-black text-lg shadow-2xl transition-all active:scale-95 flex items-center justify-center gap-3 ${
                        clips.length > 0 
                          ? "bg-indigo-600 text-white shadow-indigo-600/20 hover:bg-indigo-500" 
                          : "bg-white/5 text-white/10 cursor-not-allowed border border-white/5"
                      }`}
                    >
                       <Play size={20} fill="currentColor" />
                       <span>마스터 영상 제작하기</span>
                    </button>
                   )}
                </div>
              )}
              
              <div className={`p-6 rounded-[32px] border ${isDarkMode ? "bg-white/[0.01] border-white/5" : "bg-slate-50/50 border-slate-100"}`}>
                 <span className={`text-[10px] font-black uppercase tracking-widest ${isDarkMode ? "text-white/30" : "text-slate-500"} block mb-4`}>렌더링 요약</span>
                 <div className="space-y-4">
                    <div className="flex justify-between text-sm">
                       <span className={isDarkMode ? "text-white/40" : "text-slate-500"}>전체 클립 수</span>
                       <span className="font-black">{clips.length}개</span>
                    </div>
                    <div className="flex justify-between text-sm">
                       <span className={isDarkMode ? "text-white/40" : "text-slate-500"}>시퀀스 모드</span>
                       <span className="font-black text-indigo-500 italic">중-상-중-하 배치</span>
                    </div>
                 </div>
              </div>
           </div>
        </div>
      </div>
    </main>
  );
}
