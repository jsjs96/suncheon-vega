# VEGA 자동 시험

실제 Firebase에는 접속하지 않고, 가짜 저장소로 앱을 띄워서 주요 기능을 눌러 보는 시험이에요.

- **자동 실행:** GitHub에 파일을 올리면 Actions 탭의 **앱 자동 시험**이 저절로 돌아요. 초록 ✓면 통과, 빨간 ✗면 어딘가 깨진 거예요.
- **직접 실행(개발용):** `tests` 폴더에서 `npm install`, `npx playwright install chromium`, `npm test`.
- 새 기능을 만들면 `run.js`에 확인 항목을 함께 넣어 주세요.
