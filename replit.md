# 홍보구좌 예약 시스템 (Promo Slot Reservation System)

## Overview
홍보구좌를 예약하고 조회할 수 있는 서비스입니다. 팀에서 기본구좌를 예약하고, 부족할 때 마케팅팀에 추가구좌를 신청할 수 있습니다.

## Features
- 캘린더 기반 슬롯 예약/조회
- PID 기반 프로젝트 정보 조회 (외부 API 연동 준비)
- 카테고리, 아웃리치 패키지 선택
- 요청자/담당자 관리
- 추가구좌 신청 및 관리
- 마케팅팀 관리자 기능 (슬롯 생성, 추가구좌 승인/거절)
- 인원 관리 (요청자, 담당자 CRUD)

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
- `DELETE /api/slots/:id` - Delete slot

### Additional Requests
- `GET /api/additional-requests` - Get additional slot requests
- `POST /api/additional-requests` - Create additional slot request
- `POST /api/additional-requests/:id/approve` - Approve request
- `POST /api/additional-requests/:id/reject` - Reject request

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
- Default slots are auto-generated for current and next month on server startup
