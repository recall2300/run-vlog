#!/bin/bash
# 3단 VLOG 에디터 통합 실행 스크립트
# 맥에서 이 파일을 더블 클릭하면 백엔드와 프론트엔드가 동시에 실행됩니다.

# 스크립트가 위치한 디렉토리로 이동
cd "$(dirname "$0")"

echo "======================================"
echo "    3단 VLOG 시스템을 시작합니다...   "
echo "======================================"

# 기존에 켜져 있을 수 있는 포트 강제 종료 (8001, 3000)
lsof -ti :8001 | xargs kill -9 2>/dev/null
lsof -ti :3000 | xargs kill -9 2>/dev/null

# 백엔드 서버 백그라운드 실행
echo "🚀 백엔드 서버 (FastAPI) 시작 중..."
cd backend
python3 main.py &
BACKEND_PID=$!
cd ..

# 프론트엔드 서버 빌드 및 운영 모드(Production) 백그라운드 실행
echo "🚀 프론트엔드 최적화 빌드 및 서버 (Next.js) 시작 중 (잠시만 기다려주세요)..."
cd frontend
npm run build
npm start &
FRONTEND_PID=$!
cd ..

# 서버가 뜰 때까지 약간 대기
echo "⏳ 서버 준비를 기다리는 중 (5초)..."
sleep 5

# 브라우저 열기 (http://localhost:3000)
echo "🌐 브라우저를 엽니다..."
open http://localhost:3000

echo "======================================"
echo "✅ 실행이 완료되었습니다!"
echo "종료하려면 이 터미널 창을 닫거나 (Cmd + Q), Ctrl + C 를 누르세요."
echo "======================================"

# 이 터미널 세션이 닫힐 때 백그라운드 프로세스도 함께 죽도록 트랩 설정
trap 'kill $BACKEND_PID $FRONTEND_PID; exit' SIGINT SIGTERM EXIT

# 프로세스 유지
wait
