#!/bin/bash
# 3단 VLOG 에디터 통합 실행 스크립트 (Mac 전용)
# 이 파일을 더블 클릭하거나 'sh start_editor.command'로 실행하세요.

# 1. 스크립트가 위치한 디렉토리로 이동
cd "$(dirname "$0")"
PROJECT_ROOT=$(pwd)

echo "===================================================="
echo "    ✨ 3단 VLOG 비디오 에디터 시스템 시작 ✨    "
echo "===================================================="

# 2. 기존 프로세스 정리 (포트 8001, 3000)
echo "🧹 기존에 실행 중인 프로세스를 정리합니다..."
lsof -ti:8001 | xargs kill -9 2>/dev/null
lsof -ti:3000 | xargs kill -9 2>/dev/null

# 3. 백엔드 서버 실행
echo "🚀 [1/2] 백엔드 서버(FastAPI) 가동 중..."
cd "$PROJECT_ROOT/backend"
# 가상환경이 있다면 활성화 (선택 사항)
# source venv/bin/activate 2>/dev/null
python3 main.py > ../backend.log 2>&1 &
BACKEND_PID=$!

# 4. 프론트엔드 서버 실행
cd "$PROJECT_ROOT/frontend"
if [ ! -d ".next" ]; then
    echo "📦 [2/2] 프론트엔드 첫 빌드 진행 중 (최초 1회, 약 1분 소요)..."
    npm run build
else
    echo "📦 [2/2] 프론트엔드 서버(Next.js) 가동 중..."
fi

npm start > ../frontend.log 2>&1 &
FRONTEND_PID=$!

# 5. 접속 대기 및 자동 열기
echo "⏳ 시스템 준비 중입니다... (약 5초)"
sleep 5

# 백엔드 생존 여부 확인
if ps -p $BACKEND_PID > /dev/null; then
    echo "✅ 백엔드: 정상 작동 중 (Port: 8001)"
else
    echo "❌ 백엔드: 시작 실패. backend.log를 확인하세요."
fi

# 프론트엔드 생존 여부 확인
if ps -p $FRONTEND_PID > /dev/null; then
    echo "✅ 프론트엔드: 정상 작동 중 (Port: 3000)"
    echo "🌐 브라우저를 엽니다: http://localhost:3000"
    open http://localhost:3000
else
    echo "❌ 프론트엔드: 시작 실패. frontend.log를 확인하세요."
fi

echo "===================================================="
echo "💡 종료하려면 이 터미널 창을 닫거나 Ctrl+C를 누르세요."
echo "===================================================="

# 종료 시 백그라운드 프로세스 자동 살해
trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" SIGINT SIGTERM EXIT

# 프로세스 유지
wait
