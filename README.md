# 📱 Skinote V3.0

> 피부 시술 기록 앱 - 스마트한 관리의 시작

![Version](https://img.shields.io/badge/version-3.0.0-purple)
![Status](https://img.shields.io/badge/status-production-success)
![Platform](https://img.shields.io/badge/platform-Vercel+Supabase-blue)

---

## 🎯 프로젝트 개요

**Skinote**는 피부과 시술을 체계적으로 기록하고 관리하는 웹 애플리케이션입니다.

### 💡 핵심 가치

- **간편함**: OCR로 영수증 촬영만 하면 자동 입력
- **신뢰도**: 구글 경고 메시지 없는 전문 웹앱
- **성장**: 추천 시스템으로 커뮤니티 확장
- **분석**: 데이터 기반 피부 관리 히스토리

---

## ✨ 주요 기능

### 1. 📸 **OCR 영수증 인식** (신규!)
```
카메라 버튼 클릭 → 영수증 촬영
→ AI가 자동 인식:
  ✅ 시술명 (보톡스, 필러 등)
  ✅ 금액 (350,000원)
  ✅ 병원명
  ✅ 날짜
→ 폼에 자동 입력 → 확인만 하고 저장!

입력 시간: 30초 → 5초로 단축! 🚀
```

### 2. 🔗 **추천 링크 추적** (신규!)
```
더보기 → 친구 초대
→ 개인 전용 추천 코드 발급
→ 친구가 내 링크로 가입하면:
  ✅ "추천한 친구" 카운트 증가
  ✅ 공유 통계 실시간 분석
  ✅ 전환율 확인 가능

예시: https://skinote.vercel.app?ref=limhang123
```

### 3. ✍️ **시술 기록 관리**
- 날짜, 시술명, 병원, 비용 입력
- 부위, 메모 등 상세 정보
- 기록 목록 조회/삭제

### 4. 📊 **통계 & 차트**
- 올해 총 지출 금액
- 월별 지출 막대 그래프
- 레벨/경험치 시스템
- 스트릭 (연속 기록 일수)

### 5. 🎯 **게임화 요소**
- 기록할 때마다 경험치 획득
- 100 EXP당 1레벨 상승
- 연속 기록 시 스트릭 증가

---

## 🏗️ 기술 스택

### Frontend
- **HTML5** - 시맨틱 마크업
- **CSS3** - 그라디언트, 애니메이션
- **Vanilla JavaScript** - 프레임워크 없이 순수 JS
- **Chart.js 4.4.0** - 데이터 시각화
- **Material Symbols** - 구글 아이콘
- **Pretendard Font** - 한글 최적화

### Backend
- **Vercel Serverless Functions** - Node.js 백엔드
- **Supabase** - PostgreSQL 데이터베이스
- **Gemini Vision API** - OCR 이미지 인식
- **bcrypt** - 비밀번호 해싱

### Infrastructure
- **Vercel** - 호스팅 & CDN
- **Supabase** - BaaS (Backend as a Service)
- **GitHub** - 버전 관리

---

## 📐 데이터베이스 스키마

### Users (사용자)
```sql
- id: UUID (PK)
- username: TEXT (UNIQUE)
- password: TEXT (bcrypt 해시)
- referral_code: TEXT (추천 코드)
- referred_by: TEXT (추천인)
- level: INTEGER (레벨)
- experience: INTEGER (경험치)
- streak: INTEGER (스트릭)
- share_count: INTEGER (공유 횟수)
```

### Records (시술 기록)
```sql
- id: UUID (PK)
- user_id: UUID (FK → users)
- record_date: DATE (시술 날짜)
- procedure_name: TEXT (시술명)
- procedure_detail: TEXT (세부정보)
- body_part: TEXT (부위)
- hospital: TEXT (병원)
- cost: INTEGER (비용, 만원 단위)
- memo: TEXT (메모)
```

### Referrals (추천 추적)
```sql
- id: UUID (PK)
- referrer_username: TEXT (추천한 사람)
- referred_username: TEXT (가입한 사람)
- referral_code: TEXT (추천 코드)
- created_at: TIMESTAMP
```

### Analytics (분석 로그)
```sql
- id: UUID (PK)
- user_id: UUID (FK)
- action: TEXT (login, add_record, share_clicked 등)
- details: JSONB (상세 정보)
- created_at: TIMESTAMP
```

---

## 🚀 로컬 개발 환경 설정

### 1. 저장소 클론
```bash
git clone https://github.com/YOUR_USERNAME/skinote.git
cd skinote
```

### 2. 환경 변수 설정
`.env` 파일 생성:
```env
SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_SERVICE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
GEMINI_API_KEY=AIzaSyB...
```

### 3. 의존성 설치
```bash
npm install
```

### 4. 개발 서버 실행
```bash
npm run dev
```

→ http://localhost:3000 접속

---

## 📦 배포

### Vercel로 자동 배포

1. GitHub 저장소 푸시
2. Vercel에서 Import
3. 환경 변수 3개 설정
4. Deploy 버튼 클릭
5. 완료! 🎉

자세한 내용은 **[DEPLOY_GUIDE.md](DEPLOY_GUIDE.md)** 참조

---

## 📂 프로젝트 구조

```
skinote/
├── api/                      # Vercel Serverless Functions
│   ├── auth.js              # 로그인/회원가입
│   ├── records.js           # 시술 기록 CRUD
│   ├── ocr.js               # OCR 영수증 인식
│   ├── stats.js             # 통계 조회
│   ├── referral.js          # 추천 링크 추적
│   └── community.js         # 커뮤니티 게시판
├── public/
│   └── index.html           # 프론트엔드 (SPA)
├── supabase-schema.sql      # 데이터베이스 스키마
├── package.json             # NPM 설정
├── vercel.json              # Vercel 배포 설정
├── DEPLOY_GUIDE.md          # 배포 가이드
└── README.md                # 이 파일
```

---

## 🎨 화면 구성

### 🏠 홈 (입력)
- OCR 카메라 버튼 (큰 빨간 버튼)
- 시술 정보 입력 폼
- 저장 버튼

### 📅 기록
- 시술 기록 목록 (최신순)
- 각 기록 카드 (날짜, 시술, 병원, 비용)
- 삭제 버튼

### 📊 통계
- 사용자 정보 (레벨, 경험치 바)
- 올해 총 지출
- 월별 지출 차트 (막대 그래프)

### ⚙️ 더보기
- 친구 초대 (추천 코드 + 통계)
- 공유 링크 생성 버튼
- 앱 정보

---

## 🔮 향후 개발 계획

### Phase 1: 기능 확장 (단기)
- [ ] 커뮤니티 게시판 (4개 채널)
- [ ] 병원 템플릿 (즐겨찾기)
- [ ] 사진 업로드 (Before/After)
- [ ] 검색 & 필터링

### Phase 2: 분석 고도화 (중기)
- [ ] 시술별 효과 분석
- [ ] 병원 가격 비교
- [ ] AI 추천 시스템
- [ ] PDF 리포트 출력

### Phase 3: 비즈니스 확장 (장기)
- [ ] 화장품 연동 (쇼핑몰)
- [ ] 병원용 버전 (프랜차이즈)
- [ ] 다국어 지원 (두바이 진출)
- [ ] 구독 모델 (프리미엄)

---

## 🐛 알려진 이슈

### 현재 제한사항
1. **커뮤니티 기능**: API는 있지만 프론트엔드 미구현
2. **OCR 정확도**: 손글씨나 특수 양식은 인식률 낮음
3. **모바일 카메라**: iOS Safari에서 권한 문제 가능

### 해결 예정
- 커뮤니티 UI 추가
- OCR 프롬프트 개선
- 크로스 브라우저 테스트

---

## 💰 비용 (무료!)

| 서비스 | 무료 제공 | 예상 사용자 |
|--------|-----------|-------------|
| Vercel | 100GB 트래픽/월 | ~1,000명 |
| Supabase | 500MB DB | ~10,000건 기록 |
| Gemini API | 15 RPM | ~1,000회 OCR/일 |

**→ 사용자 수백 명까지 완전 무료!**

---

## 🙏 감사의 말

- **Chart.js** - 아름다운 차트
- **Supabase** - 강력한 BaaS
- **Vercel** - 빠른 배포
- **Google Gemini** - 무료 OCR
- **Pretendard** - 한글 폰트

---

## 👨‍⚕️ 개발자

**임항** - 강남 피부과 원장 & 헬스케어 혁신가

- 🏥 피부과 전문의
- 💻 컴퓨터공학 전공
- 🚀 의료 × 기술 융합
- 🌏 글로벌 프랜차이즈 준비 중

---

## 📄 라이선스

이 프로젝트는 상업적 목적으로 제작되었습니다.

---

## 📞 문의

프로젝트 협업 제안: 앱 내 "건의하기" 또는 GitHub Issues

---

<div align="center">

**Made with ❤️ for better skin care**

Skinote V3.0 © 2025

[🚀 배포 가이드](DEPLOY_GUIDE.md) | [📊 데이터 스키마](supabase-schema.sql)

</div>
