import os
import uuid
import json
import asyncio
import re
from typing import List, Optional, Dict
from fastapi import FastAPI, UploadFile, File, BackgroundTasks, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from fastapi.staticfiles import StaticFiles

# --- Constants & Config ---
UPLOAD_DIR = "uploads"
OUTPUT_DIR = "outputs"
FPS = 60

app = FastAPI(title="울트라 비디오 에디터 API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")
app.mount("/outputs", StaticFiles(directory=OUTPUT_DIR), name="outputs")

# --- State Management ---
jobs = {}

# --- Models ---
class ClipInfo(BaseModel):
    id: str
    filename: str
    start_time: float
    end_time: float
    order: int
    rotation: int

class ProcessRequest(BaseModel):
    clips: List[ClipInfo]
    quality: Optional[str] = "original"
    fps: int = 60
    overlap_time: float = 1.0

# --- Helper Functions ---
async def get_video_info(path: str) -> Dict:
    cmd = ["ffprobe", "-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", path]
    process = await asyncio.create_subprocess_exec(
        *cmd, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE
    )
    stdout, _ = await process.communicate()
    return json.loads(stdout)

class FFmpegEngine:
    def __init__(self, clips: List[ClipInfo], target_w: int, target_h: int, color_meta: Dict, overlap_time: float = 1.0):
        self.clips = sorted(clips, key=lambda x: x.order)
        self.target_w = target_w
        self.target_h = target_h
        self.color_meta = color_meta
        self.overlap_time = overlap_time
        self.segment_h = target_h // 3
        if self.segment_h % 2 != 0: self.segment_h -= 1
        
        self.inputs = []
        self.clip_timings = self._calculate_timings()
        self.total_duration = self.clip_timings[-1]["end"]

    def _calculate_timings(self) -> List[Dict]:
        timings = []
        current_start = 0.0
        for clip in self.clips:
            duration = clip.end_time - clip.start_time
            end = current_start + duration
            timings.append({"start": current_start, "end": end, "duration": duration})
            current_start = max(0, end - self.overlap_time)
        return timings

    def build_filter_complex(self) -> str:
        pix_fmt = self.color_meta.get("pix_fmt", "yuv420p")
        out_pix_fmt = "yuv420p10le" if "10" in pix_fmt or "p10" in pix_fmt else "yuv420p"
        
        c_space = self.color_meta.get("color_space", "bt709")
        c_prim = self.color_meta.get("color_primaries", "bt709")
        c_trc = self.color_meta.get("color_transfer", "bt709")
        c_range = self.color_meta.get("color_range", "tv")
        
        c_space = c_space if c_space and c_space != 'unknown' else 'bt709'
        c_prim = c_prim if c_prim and c_prim != 'unknown' else 'bt709'
        c_trc = c_trc if c_trc and c_trc != 'unknown' else 'bt709'
        c_range = c_range if c_range and c_range != 'unknown' else 'tv'

        # 베이스 캔버스: 원본의 색공간과 픽셀 포맷(8bit/10bit)에 맞춰 생성 + setparams 추가
        # color=c=black은 기본적으로 SDR(bt601/bt709) 기반이므로, 합성 과정에서 HDR이 손실되지 않도록 setparams로 태그를 부여합니다.
        filters = [
            f"color=c=black:s={self.target_w}x{self.target_h}:d={self.total_duration}:r={FPS},"
            f"setparams=color_primaries={c_prim}:color_trc={c_trc}:colorspace={c_space}:range={c_range},"
            f"format={out_pix_fmt}[base]"
        ]
        
        # overlay 필터는 명시하지 않으면 자동으로 8-bit(yuv420)로 강등시킵니다. 10-bit 화질 유지를 위해 명시.
        overlay_fmt = "yuv420p10" if "10" in out_pix_fmt else "yuv420"

        for i, (clip, timing) in enumerate(zip(self.clips, self.clip_timings)):
            path = os.path.join(UPLOAD_DIR, clip.filename)
            self.inputs.extend(["-ss", str(clip.start_time), "-t", str(timing["duration"]), "-i", path])
            rem = i % 4
            y_pos = self.segment_h if rem in [0, 2] else (0 if rem == 1 else 2 * self.segment_h)
            rot = {90: "transpose=1,", 180: "transpose=2,transpose=2,", 270: "transpose=2,"}.get(clip.rotation, "")
            
            # 원본 메타데이터에 맞춰 scale 필터의 out_color_matrix, out_range 동적 할당
            filters.append(
                f"[{i}:v]{rot}scale={self.target_w}:{self.segment_h}:force_original_aspect_ratio=increase:"
                f"out_color_matrix={c_space}:out_range={c_range},"
                f"crop={self.target_w}:{self.segment_h},setsar=1,fps={FPS},setpts=PTS-STARTPTS+{timing['start']}/TB,"
                f"format={out_pix_fmt}[v{i}_sync]"
            )
            
            # overlay 합성 시 10-bit HDR인 경우 포맷 유지
            prev = "base" if i == 0 else f"ov{i-1}"
            filters.append(f"[{prev}][v{i}_sync]overlay=0:{y_pos}:format={overlay_fmt}:enable='between(t,{timing['start']},{timing['end']})'[ov{i}]")
            
            delay = int(timing["start"] * 1000)
            filters.append(f"[{i}:a]aresample=async=1,adelay={delay}|{delay}[a{i}_sync]")

        a_labels = "".join([f"[a{i}_sync]" for i in range(len(self.clips))])
        filters.append(f"{a_labels}amix=inputs={len(self.clips)}:duration=longest[outa]")
        return ";".join(filters)

    def get_output_params(self, output_path: str) -> List[str]:
        last_v = f"ov{len(self.clips)-1}"
        pix_fmt = self.color_meta.get("pix_fmt", "yuv420p")
        out_pix_fmt = "yuv420p10le" if "10" in pix_fmt or "p10" in pix_fmt else "yuv420p"

        c_space = self.color_meta.get("color_space", "bt709")
        c_prim = self.color_meta.get("color_primaries", "bt709")
        c_trc = self.color_meta.get("color_transfer", "bt709")
        c_range = self.color_meta.get("color_range", "tv")

        c_space = c_space if c_space and c_space != 'unknown' else 'bt709'
        c_prim = c_prim if c_prim and c_prim != 'unknown' else 'bt709'
        c_trc = c_trc if c_trc and c_trc != 'unknown' else 'bt709'
        c_range = c_range if c_range and c_range != 'unknown' else 'tv'

        return [
            "-map", f"[{last_v}]", "-map", "[outa]",
            "-c:v", "hevc_videotoolbox", 
            "-b:v", "15M", 
            "-pix_fmt", out_pix_fmt, 
            "-color_range", c_range,
            "-color_primaries", c_prim,
            "-color_trc", c_trc,
            "-colorspace", c_space,
            "-tag:v", "hvc1",
            "-c:a", "aac", "-b:a", "256k",
            "-r", str(FPS),
            "-movflags", "+faststart+write_colr",
            output_path
        ]

async def run_render(job_id: str, request: ProcessRequest):
    try:
        jobs[job_id].update({"status": "processing", "progress": 1, "message": "하드웨어 엔진 최적화 중..."})
        
        first_clip = sorted(request.clips, key=lambda x: x.order)[0]
        info = await get_video_info(os.path.join(UPLOAD_DIR, first_clip.filename))
        v = next(s for s in info['streams'] if s['codec_type'] == 'video')
        
        orig_h = int(v['height']) if first_clip.rotation not in [90, 270] else int(v['width'])
        target_h = orig_h if orig_h % 2 == 0 else orig_h - 1
        target_w = int(target_h * 9 / 16)
        if target_w % 2 != 0: target_w -= 1

        color_meta = {
            "color_range": v.get("color_range"),
            "color_space": v.get("color_space"),
            "color_transfer": v.get("color_transfer"),
            "color_primaries": v.get("color_primaries"),
            "pix_fmt": v.get("pix_fmt")
        }

        engine = FFmpegEngine(request.clips, target_w, target_h, color_meta, request.overlap_time)
        filter_complex = engine.build_filter_complex()
        output_filename = f"master_{job_id}_final.mp4"
        output_path = os.path.join(OUTPUT_DIR, output_filename)
        
        ffmpeg_cmd = ["ffmpeg", "-y"] + engine.inputs + ["-filter_complex", filter_complex] + engine.get_output_params(output_path)

        process = await asyncio.create_subprocess_exec(
            *ffmpeg_cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )
        
        time_pattern = re.compile(r"time=(\d+):(\d+):(\d+\.\d+)")
        buffer = ""
        error_logs = []
        
        while True:
            char = await process.stderr.read(1)
            if not char: break
            char_str = char.decode(errors='ignore')
            
            if char_str in ['\r', '\n']:
                if buffer and "time=" not in buffer:
                    error_logs.append(buffer)
                    if len(error_logs) > 20: error_logs.pop(0)

                match = time_pattern.search(buffer)
                if match:
                    h, m, s = map(float, match.groups())
                    curr_time = h * 3600 + m * 60 + s
                    progress = min(99, int((curr_time / engine.total_duration) * 100))
                    jobs[job_id].update({
                        "progress": max(1, progress), 
                        "message": f"마스터링 중... ({progress}%)"
                    })
                buffer = ""
            else:
                buffer += char_str

        await process.wait()
        if process.returncode == 0:
            jobs[job_id].update({
                "status": "completed", "progress": 100, "message": "제작 완료!",
                "output_url": f"/outputs/{output_filename}"
            })
        else:
            detailed_error = "\n".join(error_logs[-8:])
            jobs[job_id].update({
                "status": "failed", 
                "error": detailed_error,
                "message": f"제작 실패 (에러: {process.returncode}). 장치 호환성 문제가 발생했습니다."
            })

    except Exception as e:
        jobs[job_id].update({"status": "failed", "error": str(e), "message": "제작 실패: 시스템 내부 오류"})

@app.post("/upload")
async def upload_video(file: UploadFile = File(...)):
    file_id = str(uuid.uuid4())
    filename = f"{file_id}{os.path.splitext(file.filename)[1]}"
    path = os.path.join(UPLOAD_DIR, filename)
    
    # 비동기 파일 저장 (루프 블로킹 방지)
    content = await file.read()
    await asyncio.to_thread(lambda: open(path, "wb").write(content))
    
    info = await get_video_info(path)
    v = next((s for s in info['streams'] if s['codec_type'] == 'video'), None)
    if not v: raise HTTPException(status_code=400, detail="Invalid video")
    
    fps_str = v.get('r_frame_rate', '0/1')
    try:
        num, den = map(int, fps_str.split('/'))
        fps = num / den if den != 0 else 0
    except Exception:
        fps = 0

    tags = v.get('tags', info['format'].get('tags', {}))
    creation_time = tags.get('creation_time', '')

    return {
        "filename": filename, "duration": float(v.get('duration', info['format'].get('duration', 0))),
        "width": int(v.get('width', 0)), "height": int(v.get('height', 0)),
        "fps": fps, "size": int(info['format'].get('size', 0)),
        "creation_time": creation_time,
        "url": f"/uploads/{filename}"
    }

@app.post("/process")
async def process_video(request: ProcessRequest, background_tasks: BackgroundTasks):
    job_id = str(uuid.uuid4())
    jobs[job_id] = {"status": "queued", "progress": 0, "message": "대기 중..."}
    background_tasks.add_task(run_render, job_id, request)
    return {"job_id": job_id}

@app.get("/status/{job_id}")
async def get_status(job_id: str):
    return jobs.get(job_id, {"status": "not_found"})

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
