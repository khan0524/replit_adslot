# 홍보구좌 예약 시스템 (Promo Slot Reservation System)

## Overview
홍보구좌를 예약하고 조회할 수 있는 서비스입니다. 팀에서 기본구좌를 예약하고, 부족할 때 마케팅팀에 추가구좌를 신청할 수 있습니다.

## Features
- 캘린더 기반 슬롯 예약/조회
- 프로젝트 이름 기반 예약 관리
- 카테고리, 아웃리치 패키지 선택
- 요청자/담당자 관리
- 추가구좌 신청 및 관리
- 마케팅팀 관리자 기능 (슬롯 생성, 추가구좌 승인/거절)
- 인원 관리 (요청자, 담당자 CRUD)
- 스마트 예약 (Smart Booking) - 프로젝트 일정 기반 자동 슬롯 추천
- 프로젝트 검색 - 프로젝트별 예약 조회/수정/복사

## Smart Booking (스마트 예약)
프로젝트 일정을 입력하면 최적의 홍보구좌를 자동으로 추천하는 3단계 마법사 형태의 예약 시스템입니다.

### Workflow
1. **Step 1**: 프로젝트 일정 입력 (공개예정 시작일(선택), 본펀딩 시작일*, 펀딩 종료일(선택))
2. **Step 2**: 자동 추천 슬롯 확인 및 편집 (슬롯 타입/날짜 변경, 삭제 가능) + 추가구좌 신청
3. **Step 3**: 예약 정보 입력 후 일괄 예약/신청

### Direct-to-Funding Support
- 공개예정 없이 바로 본펀딩으로 진행하는 프로젝트 지원
- 공개예정 시작일 미입력 시: 공개예정 리스트 추천 제외, 앱푸시는 본펀딩 기간만 대상

### Editable Recommendations (Step 2)
- 추천 슬롯을 수정 가능: 슬롯 타입 드롭다운, 날짜 선택기 제공
- 삭제 버튼으로 불필요한 추천 제거 가능
- 상태 관리: EditableRecommendation 인터페이스 사용

### Additional Slot Request (Step 2)
- 추천 외에 추가구좌 신청 가능
- 슬롯 타입 선택 시 캘린더에 날짜별 잔여 구좌 수 표시
- 날짜 선택 후 "(잔여 X개)" 또는 "(구좌 없음)" 표시
- 신청은 pending 상태로 저장되어 마케터 승인 필요

### Auto-Recommendation Logic
- **공개예정 리스트**: 공개예정 기간 중 월/수/금에 추천
- **주만프**: 본펀딩 시작일에 가장 가까운 월/금에 추천
- **앱푸시**: 공개예정 또는 본펀딩 기간 중 1회 추천

### Validation Rules
- 본펀딩 시작일 >= 공개예정 시작일
- 펀딩 종료일 >= 본펀딩 시작일
- 펀딩 종료일은 선택사항 (미입력시 본펀딩 시작일 + 30일 사용)

### Conflict Warning
- 동일 카테고리 프로젝트가 같은 슬롯에 이미 예약된 경우 "협의 필요" 경고 표시

### Thursday Deadline
- 목요일까지 다음주 이후 홍보 예약 필요 (안내 표시)

## Project Search (프로젝트 검색)
프로젝트 이름으로 예약된 구좌와 신청 내역을 조회하고 관리하는 기능입니다.

### Features
- 프로젝트 이름으로 검색
- 예약된 슬롯 목록 조회 (슬롯 타입, 날짜, 카테고리 표시)
- 추가구좌 신청 내역 조회 (상태: 대기중/승인/거절)
- 예약 수정 (슬롯 타입 변경, 날짜 변경)
- 예약 취소
- 대기중인 추가구좌 신청 취소
- 클립보드 복사 (예약 정보 텍스트로 복사)

## Slot Types & Policies
| 구좌 유형 | 정책 |
|----------|------|
| 주만프 (weekly_main_promo) | 월요일 4개, 금요일 4개 |
| 앱 메인 팝업 (app_main_popup) | 수요일 제외 매일 1개 |
| 앱 푸시 (app_push) | 일요일 제외 매일 1개 |
| 공개예정 리스트 (coming_soon_list) | 월,수,금 각 2개 |
| 홈리스트 (home_list) | 금요일만 5개 |
| SNS 인스타그램 (sns_instagram) | 월~금 각 1개 |
| SNS 트위터 (sns_twitter) | 월~금 각 1개 |

## Categories (카테고리)
| 코드 | 이름 |
|------|------|
| ip_webtoon | IP / 웹툰 · 만화 |
| boardgame_trpg | 보드게임 · TRPG / 디지털 게임 |
| home_living_tech | 홈 · 리빙 / 테크 · 가전 |
| fashion_beauty | 의류 / 잡화 / 주얼리 / 향수 · 뷰티 |
| design_character | 디자인 문구 / 캐릭터 · 굿즈 |
| etc | 기타 |
| publishing | 출판 |
| webtoon_resource | 웹툰 리소스 / 디자인 |
| food | 푸드 |

## Pricing Plans (요금제)
- START, RUN, BOOST, MOU

## Outreach Packages (아웃리치 패키지)
- FULL, FOCUS, GROWTH

## Default Personnel
### 요청자 (Requesters)
한진주, 신장훈, 이도경, 임경은, 박수은

### 담당자/마케터 (Managers)
정현중, 정지혜

## Tech Stack
- **Frontend**: React, TanStack Query, Wouter, Tailwind CSS, shadcn/ui
- **Backend**: Express.js, In-Memory Storage
- **Language**: TypeScript

## Project Structure
```
├── client/src/
│   ├── components/       # Reusable components
│   ├── pages/            # Page components
│   │   ├── home.tsx      # Main calendar view
│   │   ├── request.tsx   # Additional slot request
│   │   ├── smart-booking.tsx  # Smart booking wizard
│   │   ├── project-search.tsx # Project search and management
│   │   ├── admin-slots.tsx    # Admin slot management
│   │   ├── admin-requests.tsx # Admin request approval
│   │   └── admin-people.tsx   # Requester/Manager management
│   └── lib/              # Utilities
├── server/
│   ├── routes.ts         # API endpoints
│   └── storage.ts        # Data storage
└── shared/
    └── schema.ts         # Shared types and schemas
```

## API Endpoints
### Slots
- `GET /api/slots` - Get slots by date range
- `POST /api/slots` - Create slot
- `POST /api/slots/generate` - Generate default slots for month
- `POST /api/slots/reserve` - Reserve a slot
- `POST /api/slots/:id/cancel` - Cancel reservation
- `PATCH /api/slots/:id` - Update slot (type, date)
- `DELETE /api/slots/:id` - Delete slot

### Additional Requests
- `GET /api/additional-requests` - Get additional slot requests
- `POST /api/additional-requests` - Create additional slot request
- `POST /api/additional-requests/:id/approve` - Approve request
- `POST /api/additional-requests/:id/reject` - Reject request
- `DELETE /api/additional-requests/:id` - Cancel pending request

### Personnel Management
- `GET /api/requesters` - List active requesters
- `POST /api/requesters` - Create requester
- `DELETE /api/requesters/:id` - Soft delete requester
- `GET /api/managers` - List active managers
- `POST /api/managers` - Create manager
- `DELETE /api/managers/:id` - Soft delete manager

### PID Lookup
- `GET /api/pid/:pid` - Lookup project info by PID (placeholder for external API integration)

## Running the App
The app runs on port 5000. Use `npm run dev` to start.

## Notes
- PID API integration is prepared as a placeholder - awaiting external API endpoint URL and response format from backend team
- Default slots are auto-generated for 6 months (current month + 5 months) on server startup
- Admin slot management page is for creating additional slots only; base slots are auto-generated
