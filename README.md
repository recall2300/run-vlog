# 🎬 Ultra Video Editor Pro

고품질 9:16 세로형 영상을 위한 스마트 3단 시퀀스 편집기입니다. Apple Silicon 하드웨어 가속과 정밀 컬러 보정 기술을 결합하여 프로급 결과물을 제공합니다.

## ✨ 핵심 기능
- **Smart Sequence**: [중-상-중-하] 자동 레이아웃 배치 엔진.
- **Cinematic Overlap**: 클립 간 1초 부드러운 겹침 전환.
- **Absolute Color**: Mac/iOS 완벽 대응 NCLC 컬러 태그 및 하이브리드 정규화.
- **High-Density UI**: 한눈에 들어오는 가로형 슬림 타임라인 디자인.
- **Full Persistence**: 새로고침해도 작업 상태 100% 보존.

## 🚀 시작하기

### 1. 요구 사항
- FFmpeg (Apple Silicon 가속 지원 버전 권장)
- Python 3.9+
- Node.js 18+

### 2. 백엔드 실행 (FastAPI)
```bash
cd backend
pip install fastapi uvicorn pydantic python-multipart
python3 main.py
```

### 3. 프론트엔드 실행 (Next.js)
```bash
cd frontend
npm install
npm run dev
```

## 🛠️ 기술 사양
- **Frontend**: Next.js 14, TailwindCSS, Lucide React, dnd-kit
- **Backend**: FastAPI, FFmpeg (libx265 & hevc_videotoolbox)
- **Encoding**: 60 FPS, BT.709, CRF 10, hvc1 Tag

## 📂 프로젝트 구조
- `/backend`: FFmpeg 명령 조합 및 인코딩 엔진
- `/frontend`: 고밀도 편집 UI 및 상태 관리
- `/uploads`: 원본 영상 저장소
- `/outputs`: 최종 마스터 영상 저장소

---
*Developed with Ultra Precision by Antigravity.*
