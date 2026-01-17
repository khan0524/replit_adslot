# 홍보구좌 예약 시스템 (Promo Slot Reservation System)

## Overview
홍보구좌를 예약하고 조회할 수 있는 서비스입니다. 팀에서 기본구좌를 예약하고, 부족할 때 마케팅팀에 추가구좌를 신청할 수 있습니다.

## Features
- 캘린더 기반 슬롯 예약/조회
- 추가구좌 신청 및 관리
- 마케팅팀 관리자 기능 (슬롯 생성, 추가구좌 승인/거절)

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

## Tech Stack
- **Frontend**: React, TanStack Query, Wouter, Tailwind CSS, shadcn/ui
- **Backend**: Express.js, In-Memory Storage
- **Language**: TypeScript

## Project Structure
```
├── client/src/
│   ├── components/       # Reusable components
│   ├── pages/            # Page components
│   └── lib/              # Utilities
├── server/
│   ├── routes.ts         # API endpoints
│   └── storage.ts        # Data storage
└── shared/
    └── schema.ts         # Shared types and schemas
```

## API Endpoints
- `GET /api/slots` - Get slots by date range
- `POST /api/slots` - Create slot
- `POST /api/slots/generate` - Generate default slots for month
- `POST /api/slots/reserve` - Reserve a slot
- `POST /api/slots/:id/cancel` - Cancel reservation
- `DELETE /api/slots/:id` - Delete slot
- `GET /api/additional-requests` - Get additional slot requests
- `POST /api/additional-requests` - Create additional slot request
- `POST /api/additional-requests/:id/approve` - Approve request
- `POST /api/additional-requests/:id/reject` - Reject request

## Running the App
The app runs on port 5000. Use `npm run dev` to start.
