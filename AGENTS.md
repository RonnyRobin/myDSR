# AGENTS.md — 개발 및 유지보수 가이드

이 저장소를 수정하는 AI 에이전트와 개발자는 아래 아키텍처 원칙과 검증 절차를 준수해야 합니다.

## 1. 디렉터리 구조와 책임 분리

- `src/regulations/`
  - `types.ts`, `krBankingRegulations.ts`: 법령·행정지도 상수, 출처 URL, 시행일·만료일, 검증 상태 메타데이터만 보관합니다.
  - **규제 수치 변경 시 반드시 `src/regulations/krBankingRegulations.ts`와 `docs/REGULATIONS.md`를 함께 갱신하세요.** 계산 로직(`src/engine/`)에 규제 상수를 하드코딩하지 마세요.
- `src/engine/`
  - `amortization.ts`, `stressDsr.ts`, `existingDebt.ts`, `ltvCollateral.ts`, `eligibility.ts`, `reverseAndCompare.ts`, `presets.ts`, `format.ts`, `types.ts`
  - 순수 TypeScript 모듈로 유지하며 DOM·React·브라우저 API에 의존하지 않도록 합니다.
- `src/storage/`
  - `scenarios.ts`: `LocalStorage` CRUD, JSON 스키마 검증, UTF-8 BOM CSV 빌더.
- `src/components/` & `src/styles/`
  - 반응형 한국어 대시보드 UI 및 라이트/다크 CSS 변수 테마.

## 2. 개인정보 및 데이터 원칙

- 실제 개인 금융정보, 실주소, 실제 대출 계좌 데이터를 코드·테스트·커밋 히스토리·정적 에셋에 절대 포함하지 마세요.
- `src/engine/presets.ts`와 `src/engine/__tests__/`에는 가상의 합성(Synthetic) 수치만 사용합니다.
- 외부 네트워크 호출, 분석 트래커, 백엔드 연동 코드를 추가하지 마세요.

## 3. 규제 검증 및 은행권 기준 주의

- 본 프로젝트는 보험업권(`보험업감독규정`, DSR 50%)이 아니라 **시중은행(`은행업감독규정` DSR 40%, `은행업감독업무시행세칙` 별표 18)** 기준입니다.
- 검증되지 않은 미래 정책 수치를 임의로 확정값처럼 표기하지 말고 `VerificationStatus`(`verified`, `temporary_extension`, `unconfirmed_future`, `bank_discretion`)로 명시하세요.

## 4. 변경 후 필수 검증 명령

```bash
npm run lint
npm test
npm run build
```

GitHub Pages 배포용 워크플로(`.github/workflows/deploy.yml`) 및 `vite.config.ts`(`base: './'`)를 유지하며, 사용자의 명시적 승인 전에는 원격 저장소 푸시나 퍼블리시를 실행하지 마세요.
