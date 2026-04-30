# 3단 VLOG (인스타 업로드용 3단편집기)

## 🚀 빠른 시작 (한 번에 실행하기)

맥(Mac) 환경에서 터미널을 열고 프로젝트 루트 디렉토리에서 다음 명령어를 입력하세요:

```bash
./start_editor.command
```

또는 파인더(Finder)에서 프로젝트 폴더 내의 **`start_editor.command`** 파일을 **마우스로 더블 클릭**하기만 하면 백엔드와 프론트엔드가 자동으로 실행되고 브라우저가 열립니다.

---

이 프로젝트는 다수의 짧은 영상을 모바일 환경(9:16 비율)에 맞게 3단 분할하여 하나의 마스터 영상으로 렌더링해주는 웹 기반 비디오 에디터입니다. 최신 스마트폰(아이폰 등)에서 촬영된 10-bit HDR 영상의 색감을 손실 없이 보존하며 하드웨어 가속(Apple VideoToolbox 등)을 통해 빠르게 인코딩합니다.

## 시스템 요구사항
- Node.js (v18+)
- Python (3.9+)
- FFmpeg (버전 6.0 이상 권장, 하드웨어 인코딩 지원 필요)

## 디렉토리 구조
- `/frontend`: Next.js (React 19, Tailwind CSS) 기반의 웹 UI. 드래그앤드롭 및 타임라인, 시스템 다크모드 대응 기능 포함.
- `/backend`: FastAPI 기반의 영상 처리 서버. FFmpeg를 통해 10-bit HDR 색상 유지(overlay/setparams) 및 백그라운드 렌더링 처리.

## 설치 및 실행 방법

### Backend (서버)
```bash
cd backend
pip install -r requirements.txt
python main.py
# (서버는 http://0.0.0.0:8001 에서 실행됩니다)
```

### Frontend (클라이언트)
```bash
cd frontend
npm install
npm run dev
# (클라이언트는 http://localhost:3000 에서 실행됩니다)
```

## 기술적 특징 (Architecture)
- **자원 활용 위치 (Client vs Server)**:
  - 현재 시스템은 영상 병합 및 필터 렌더링이라는 무거운 연산을 **서버(Backend)의 자원**을 활용하여 수행합니다.
  - 모바일 기기(아이폰, 갤럭시) 브라우저에서 직접 영상을 인코딩(WebAssembly 등 활용)할 수도 있으나, 고화질 10-bit HEVC 영상 3개를 동시에 합성하는 작업은 모바일의 RAM/CPU 발열 한계를 초과하여 브라우저가 크래시될 위험이 큽니다.
  - 따라서 모바일에서의 안정적인 작업(최우선 순위)을 위해 렌더링 부하를 서버에 위임하도록 설계되었습니다. (단, 서버 사양에 따라 다중 사용자 접속 시 부하 관리가 필요합니다.)

## 개발 규칙
- **UI/UX**: 언제나 모바일 화면(모바일-퍼스트)과 데스크톱 화면 모두를 한 화면 내에 스크롤 없이 보여주도록 레이아웃을 작성해야 합니다. (`h-screen`, `flex-1 min-h-0` 등 활용)
- **비디오 처리**: `backend/main.py`의 `FFmpegEngine` 필터를 수정할 때는 반드시 10-bit HDR(`yuv420p10le`, `bt2020nc`) 색상 정보가 소실되지 않도록 `setparams`와 `out_color_matrix` 규칙을 준수해야 합니다.
