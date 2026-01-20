# 홍보구좌 예약 시스템 - 디자인 가이드

이 문서는 프로젝트의 일관된 디자인을 유지하기 위한 가이드입니다.

---

## 1. 색상 시스템

### 1.1 기본 색상 변수 (index.css)

```css
/* 라이트 모드 */
--background: 210 20% 98%;      /* 페이지 배경 */
--foreground: 222 47% 11%;      /* 기본 텍스트 */
--primary: 221 83% 53%;         /* 주요 액션 (파란색) */
--muted-foreground: 220 9% 46%; /* 보조 텍스트 */
--destructive: 0 84% 60%;       /* 위험/삭제 (빨간색) */

/* 다크 모드 자동 지원 */
```

### 1.2 슬롯 타입별 색상

슬롯 타입을 시각적으로 구분하기 위해 일관된 색상 체계를 사용합니다:

```typescript
const slotTypeColors: Record<SlotType, string> = {
  weekly_main_promo: "bg-blue-500 dark:bg-blue-600",    // 주만프
  app_main_popup: "bg-purple-500 dark:bg-purple-600",   // 앱 메인 팝업
  app_push: "bg-green-500 dark:bg-green-600",           // 앱 푸시
  coming_soon_list: "bg-orange-500 dark:bg-orange-600", // 공개예정 리스트
  home_list: "bg-pink-500 dark:bg-pink-600",            // 홈리스트
  sns_instagram: "bg-rose-500 dark:bg-rose-600",        // SNS 인스타그램
  sns_twitter: "bg-sky-500 dark:bg-sky-600",            // SNS 트위터
};
```

---

## 2. 컴포넌트 사용 규칙

### 2.1 Button

```tsx
// 주요 액션
<Button>확인</Button>

// 보조 액션
<Button variant="outline">취소</Button>

// 위험 액션
<Button variant="destructive">삭제</Button>

// 아이콘 버튼 (size="icon" 필수)
<Button size="icon" variant="ghost">
  <Search className="h-4 w-4" />
</Button>

// 비활성화
<Button disabled={!isValid}>다음</Button>
```

**규칙:**
- 아이콘만 있는 버튼은 반드시 `size="icon"` 사용
- `size="icon"` 사용 시 width/height 클래스 추가 금지
- hover/active 상태는 자동 처리됨 (추가 스타일 불필요)

### 2.2 Badge

```tsx
// 상태 표시 - 기본 variant 사용
<Badge>예약 가능</Badge>
<Badge variant="secondary">예약됨</Badge>
<Badge variant="destructive">마감</Badge>
<Badge variant="outline">대기 중</Badge>

// 슬롯 타입 표시 (커스텀 색상)
<Badge className={`${slotTypeColors[slotType]} text-white`}>
  {slotTypeLabels[slotType]}
</Badge>
```

**규칙:**
- 상태 표시는 기본 variant 사용 (default, secondary, destructive, outline)
- 커스텀 배경색 사용 시 `text-white` 추가
- `bg-green-500`, `text-yellow-600` 같은 리터럴 색상은 다크모드 variant 포함

### 2.3 Card

```tsx
<Card>
  <CardHeader>
    <CardTitle>제목</CardTitle>
    <CardDescription>설명</CardDescription>
  </CardHeader>
  <CardContent>
    {/* 콘텐츠 */}
  </CardContent>
</Card>
```

**규칙:**
- Card 안에 Card 중첩 금지
- 그룹화가 필요할 때는 `border rounded-lg p-4` div 사용

### 2.4 Select

```tsx
<Select value={value} onValueChange={setValue}>
  <SelectTrigger data-testid="select-category">
    <SelectValue placeholder="선택하세요" />
  </SelectTrigger>
  <SelectContent>
    {options.map((opt) => (
      <SelectItem key={opt.value} value={opt.value}>
        {opt.label}
      </SelectItem>
    ))}
  </SelectContent>
</Select>
```

**규칙:**
- SelectItem은 반드시 `value` prop 필요
- placeholder는 SelectValue에 설정

### 2.5 Calendar (날짜 선택)

```tsx
<Popover>
  <PopoverTrigger asChild>
    <Button
      variant="outline"
      className={cn(
        "w-full justify-start text-left font-normal",
        !date && "text-muted-foreground"
      )}
    >
      <CalendarIcon className="mr-2 h-4 w-4" />
      {date ? format(date, "yyyy-MM-dd") : "날짜 선택"}
    </Button>
  </PopoverTrigger>
  <PopoverContent className="w-auto p-0">
    <Calendar
      mode="single"
      selected={date}
      onSelect={setDate}
      disabled={(d) => isBefore(d, minDate)}
      initialFocus
    />
  </PopoverContent>
</Popover>
```

---

## 3. 레이아웃 패턴

### 3.1 페이지 구조

```tsx
<div className="p-6 space-y-6">
  {/* 헤더 */}
  <div className="flex items-center gap-3">
    <IconComponent className="h-8 w-8 text-muted-foreground" />
    <div>
      <h1 className="text-2xl font-bold">페이지 제목</h1>
      <p className="text-muted-foreground">페이지 설명</p>
    </div>
  </div>

  {/* 콘텐츠 */}
  <Card>
    {/* ... */}
  </Card>
</div>
```

### 3.2 사이드바

- Shadcn Sidebar 컴포넌트 사용 (`@/components/ui/sidebar`)
- 사이드바 너비: `--sidebar-width: 16rem`
- 메뉴 아이콘: lucide-react 아이콘 사용

```tsx
<SidebarMenuItem key={item.title}>
  <SidebarMenuButton asChild isActive={location === item.url}>
    <Link href={item.url}>
      <item.icon />
      <span>{item.title}</span>
    </Link>
  </SidebarMenuButton>
</SidebarMenuItem>
```

### 3.3 그리드 시스템

```tsx
// 2열 그리드
<div className="grid grid-cols-1 md:grid-cols-2 gap-4">

// 3열 그리드 (날짜 입력 등)
<div className="grid grid-cols-1 md:grid-cols-3 gap-4">

// 테이블 형태
<div className="overflow-x-auto">
  <table className="w-full">
    <thead>
      <tr className="border-b">
        <th className="text-left p-2 font-medium">헤더</th>
      </tr>
    </thead>
    <tbody>
      <tr className="border-b hover-elevate">
        <td className="p-2">내용</td>
      </tr>
    </tbody>
  </table>
</div>
```

---

## 4. 폼 디자인

### 4.1 입력 필드

```tsx
<div className="space-y-2">
  <Label>필드명 *</Label>
  <Input
    placeholder="플레이스홀더"
    value={value}
    onChange={(e) => setValue(e.target.value)}
    data-testid="input-field-name"
  />
</div>
```

### 4.2 폼 레이아웃

```tsx
<div className="space-y-4">
  {/* 단일 필드 */}
  <div className="space-y-2">
    <Label>필드1</Label>
    <Input />
  </div>

  {/* 2열 필드 */}
  <div className="grid grid-cols-2 gap-4">
    <div className="space-y-2">
      <Label>필드2</Label>
      <Select />
    </div>
    <div className="space-y-2">
      <Label>필드3</Label>
      <Select />
    </div>
  </div>
</div>
```

---

## 5. 상태 표시

### 5.1 Alert

```tsx
// 정보 알림
<Alert>
  <Clock className="h-4 w-4" />
  <AlertTitle>안내</AlertTitle>
  <AlertDescription>안내 메시지입니다.</AlertDescription>
</Alert>

// 경고 알림
<Alert variant="destructive">
  <AlertTriangle className="h-4 w-4" />
  <AlertDescription>오류 메시지입니다.</AlertDescription>
</Alert>
```

### 5.2 Toast

```tsx
// 성공
toast({
  title: "완료",
  description: "작업이 완료되었습니다.",
});

// 실패
toast({
  title: "실패",
  description: "오류가 발생했습니다.",
  variant: "destructive",
});
```

### 5.3 로딩 상태

```tsx
// 스켈레톤
{isLoading ? (
  <div className="space-y-2">
    <Skeleton className="h-4 w-full" />
    <Skeleton className="h-4 w-3/4" />
  </div>
) : (
  <Content />
)}

// 버튼 로딩
<Button disabled={isPending}>
  {isPending ? "처리 중..." : "확인"}
</Button>
```

---

## 6. 아이콘 사용

lucide-react 아이콘 라이브러리 사용:

```tsx
import { 
  Calendar,      // 캘린더/일정
  Search,        // 검색
  Plus,          // 추가
  Trash2,        // 삭제
  CheckCircle,   // 성공/완료
  AlertTriangle, // 경고
  AlertCircle,   // 에러
  Clock,         // 시간/대기
  ChevronLeft,   // 이전
  ChevronRight,  // 다음
  Sparkles,      // 스마트/자동
  Users,         // 사용자/인원
  Settings,      // 설정
} from "lucide-react";

// 사용
<Search className="h-4 w-4" />
<Calendar className="h-5 w-5 text-muted-foreground" />
```

---

## 7. 한국어 UI 텍스트 규칙

### 7.1 버튼 레이블

| 액션 | 텍스트 |
|------|--------|
| 저장 | 저장 / 저장하기 |
| 취소 | 취소 |
| 확인 | 확인 |
| 추가 | 추가 / 추가하기 |
| 삭제 | 삭제 |
| 예약 | 예약하기 |
| 다음 단계 | 다음 / {액션} 확인 |
| 승인 | 승인 |
| 거절 | 거절 |

### 7.2 상태 표시

| 상태 | 텍스트 |
|------|--------|
| 예약 가능 | 예약 가능 |
| 예약됨 | 예약됨 |
| 마감 | 마감 |
| 대기 중 | 대기 중 |
| 승인됨 | 승인됨 |
| 거절됨 | 거절됨 |
| 충돌 | 협의 필요 |

### 7.3 메시지 형식

```typescript
// 성공
"슬롯이 성공적으로 예약되었습니다."
"X개 슬롯이 예약되었습니다."

// 실패
"예약에 실패했습니다. 다시 시도해주세요."

// 확인
"정말 삭제하시겠습니까?"
```

---

## 8. data-testid 규칙

테스트를 위해 모든 인터랙티브 요소에 data-testid 추가:

```tsx
// 버튼: button-{action}
<Button data-testid="button-submit">확인</Button>
<Button data-testid="button-cancel">취소</Button>

// 입력: input-{field}
<Input data-testid="input-team-name" />

// 선택: select-{field}
<SelectTrigger data-testid="select-category">

// 체크박스: checkbox-{item}
<Checkbox data-testid="checkbox-slot-weekly_main_promo" />

// 링크/네비게이션: link-{destination}
<Link data-testid="link-home">홈</Link>
```

---

## 9. 다크 모드

다크 모드는 자동 지원됩니다:

- CSS 변수가 `.dark` 클래스에서 자동 전환
- 커스텀 색상 사용 시 다크 모드 variant 필수:

```tsx
// 잘못된 예
className="bg-blue-500"

// 올바른 예
className="bg-blue-500 dark:bg-blue-600"
```

---

## 10. 스페이싱 규칙

| 용도 | 클래스 |
|------|--------|
| 페이지 패딩 | `p-6` |
| 섹션 간격 | `space-y-6` |
| 폼 필드 간격 | `space-y-4` |
| 그리드 갭 | `gap-4` |
| 인라인 요소 간격 | `gap-2` 또는 `gap-3` |
| 라벨-입력 간격 | `space-y-2` |

---

## 11. 반응형 디자인

```tsx
// 모바일 우선, md(768px) 이상에서 다중 열
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">

// 모바일에서 숨기기
<span className="hidden md:inline">데스크톱만 표시</span>

// 모바일에서 풀 너비
<Button className="w-full md:w-auto">버튼</Button>
```

---

## 변경 이력

| 날짜 | 내용 |
|------|------|
| 2026-01-20 | 초기 디자인 가이드 작성 |
