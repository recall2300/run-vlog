"use client";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { Loader2, CheckCircle2, Download, Video, Zap, Share2, ArrowLeft } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function RenderPage() {
  const params = useParams();
  const jobId = params.jobId as string;
  
  const [status, setStatus] = useState<string>("queued");
  const [progress, setProgress] = useState(0);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!jobId) return;

    const interval = setInterval(async () => {
      try {
        const response = await fetch(`http://localhost:8000/status/${jobId}`);
        const data = await response.json();
        
        setStatus(data.status);
        setProgress(data.progress || 0);
        
        if (data.status === "completed") {
          setOutputUrl(data.output_url);
          clearInterval(interval);
        } else if (data.status === "failed") {
          setError(data.error);
          clearInterval(interval);
        }
      } catch (e) {
        console.error("상태 확인 실패", e);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [jobId]);

  return (
    <div className="min-h-screen bg-[#050505] text-white flex flex-col font-sans selection:bg-indigo-500/30 overflow-hidden">
      {/* 상단 바 */}
      <header className="h-14 border-b border-white/5 flex items-center justify-between px-6 bg-black/50 backdrop-blur-xl sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-indigo-600 rounded-lg flex items-center justify-center">
            <Video size={14} className="text-white" />
          </div>
          <span className="text-[11px] font-black uppercase tracking-widest text-white/80">Render Status</span>
        </div>
        <div className="flex items-center gap-2">
          <div className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-tighter ${status === 'completed' ? 'bg-green-500/10 text-green-400' : 'bg-indigo-500/10 text-indigo-400'}`}>
            {status}
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-6 relative">
        <AnimatePresence mode="wait">
          {status === "completed" && outputUrl ? (
            <motion.div 
              key="completed"
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="w-full max-w-[280px] flex flex-col items-center"
            >
              {/* 비디오 카드 */}
              <div className="relative w-full group">
                <div className="absolute -inset-1 bg-gradient-to-b from-indigo-500/20 to-purple-500/20 rounded-[28px] blur-xl opacity-50 group-hover:opacity-100 transition-opacity" />
                <div className="relative bg-[#0a0a0a] rounded-[24px] border border-white/10 overflow-hidden shadow-2xl shadow-black">
                   <video 
                     src={outputUrl} 
                     controls 
                     autoPlay 
                     className="w-full aspect-[9/16] bg-black"
                   />
                </div>
              </div>

              {/* 하단 액션 바 */}
              <div className="w-full mt-6 space-y-3">
                <div className="flex items-center justify-center gap-2 text-green-400/80 mb-2">
                  <CheckCircle2 size={14} />
                  <span className="text-[11px] font-bold uppercase tracking-widest">Video Ready for use</span>
                </div>
                
                <div className="grid grid-cols-5 gap-2">
                  <a 
                    href={outputUrl} 
                    download={`output_${jobId}.mp4`}
                    className="col-span-4 flex items-center justify-center gap-2 h-11 bg-white text-black hover:bg-indigo-50 rounded-xl font-black text-[11px] transition-all active:scale-[0.98] uppercase"
                  >
                    <Download size={14} />
                    Download Master
                  </a>
                  <button className="flex items-center justify-center h-11 bg-white/5 hover:bg-white/10 text-white/60 rounded-xl transition-all border border-white/5">
                    <Share2 size={14} />
                  </button>
                </div>
              </div>
            </motion.div>
          ) : error ? (
            <motion.div 
              key="error"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center space-y-4"
            >
              <div className="w-12 h-12 bg-red-500/10 text-red-500 rounded-full flex items-center justify-center mx-auto border border-red-500/20">
                <Video size={24} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white/90">Rendering Failed</h3>
                <p className="text-[10px] text-white/30 mt-2 max-w-[200px] leading-relaxed uppercase">{error}</p>
              </div>
            </motion.div>
          ) : (
            <motion.div 
              key="processing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center w-full max-w-[240px]"
            >
              {/* 심플 프로그레스 서클 */}
              <div className="relative w-24 h-24 flex items-center justify-center mb-8">
                <svg className="w-full h-full transform -rotate-90">
                  <circle
                    cx="48"
                    cy="48"
                    r="40"
                    stroke="currentColor"
                    strokeWidth="4"
                    fill="transparent"
                    className="text-white/5"
                  />
                  <motion.circle
                    cx="48"
                    cy="48"
                    r="40"
                    stroke="currentColor"
                    strokeWidth="4"
                    fill="transparent"
                    strokeDasharray={251.2}
                    animate={{ strokeDashoffset: 251.2 - (251.2 * progress) / 100 }}
                    className="text-indigo-500"
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-black tracking-tighter">{progress}%</span>
                </div>
              </div>

              <div className="text-center space-y-4">
                <div className="flex items-center justify-center gap-2">
                   <Zap size={14} className="text-indigo-400 animate-pulse" />
                   <span className="text-[11px] font-black uppercase tracking-[0.2em] text-white/80">Encoding</span>
                </div>
                <div className="flex flex-col gap-1.5">
                   <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden">
                      <motion.div 
                        className="h-full bg-indigo-500"
                        animate={{ width: `${progress}%` }}
                      />
                   </div>
                   <p className="text-[9px] text-white/20 font-bold uppercase tracking-widest leading-relaxed">
                     Hardware accelerated rendering <br/> is currently in progress.
                   </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* 하단 푸터 */}
      <footer className="p-6 pt-0 flex flex-col items-center">
         <div className="h-px w-8 bg-white/10 mb-4" />
         <p className="text-[9px] text-white/20 font-medium uppercase tracking-[0.2em]">Job: {jobId.slice(0, 8)}</p>
      </footer>
    </div>
  );
}
