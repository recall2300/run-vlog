# 개발 및 테스트 가이드 (Development & Testing Guide)

이 문서는 프로젝트의 안정적인 실행과 반복적인 환경 문제 방지를 위한 가이드를 제공합니다.

## 1. 최근 문제 분석: Babel Transform Error
`Cannot find module 'react-native-worklets/plugin'` 오류는 다음과 같은 이유로 발생했습니다:
- **불일치**: `react-native-worklets-core`가 설치되었으나 Babel 설정에서 이를 참조하지 않았거나, 구버전 이름으로 참조됨.
- **설정 누락**: `reanimated`와 `worklets`는 필수적으로 Babel 플러그인 설정이 필요합니다.

## 2. 체계적인 환경 체크리스트
새로운 기능을 추가하거나 라이브러리를 설치할 때 다음을 확인하세요.

### A. Babel 설정 동기화
네이티브 모듈(특히 Reanimated, Worklets, Vision Camera 등)을 설치하면 `babel.config.js`의 `plugins` 배열에 해당 플러그인이 포함되어 있는지 확인하십시오.
> [!IMPORTANT]
> `react-native-reanimated/plugin`은 항상 플러그인 목록의 **가장 마지막**에 위치해야 합니다.

### B. Expo Go vs Development Build
- **Expo Go**: `expo-av`, `expo-file-system` 등 표준 Expo SDK 라이브러리만 지원합니다.
- **Development Build**: `ffmpeg-kit-react-native`, `react-native-worklets-core`와 같은 커스텀 네이티브 모듈을 실행하려면 반드시 `npx expo run:android` 또는 `npx expo run:ios`를 통해 빌드된 앱을 사용해야 합니다.

## 3. 환경 초기화 및 재시작 절차 (Troubleshooting)
번들링 오류나 캐시 문제가 발생하면 다음 순서대로 실행하세요.

1. **개발 서버 캐시 삭제**:
   ```bash
   npm run start:clean
   ```
2. **의존성 완전 재설치 (최후의 수단)**:
   ```bash
   npm run clean
   ```

## 4. 자동화된 환경 검사 (제안)
매번 수동으로 확인하는 대신, `index.ts` 상단에서 주요 네이티브 모듈의 로드 여부를 체크하는 로직을 유지하십시오. (현재 `FFmpegService.ts`에 구현된 `try-catch` 방식 추천)

## 5. 정기 테스트 절차
1. **의존성 검사**: `npm outdated`를 통해 중요한 보안 업데이트나 버전 불일치를 확인합니다.
2. **번들링 테스트**: 실제 기기 연결 전 `npx expo export`를 실행하여 정적 번들링 과정에서 오류가 없는지 사전 점검합니다.
3. **네이티브 기능 체크**: UI만 테스트할 때는 Expo Go를 사용하고, 실제 렌더링(FFmpeg) 테스트 시에는 개발 빌드 환경을 유지합니다.
