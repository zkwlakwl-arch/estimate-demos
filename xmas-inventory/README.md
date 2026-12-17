# 크리스마스 재고 가이드라인 (실시간 공유 보드)

가식 주방팀이 폰에서 함께 쓰는 크리스마스 재고·인수인계 보드입니다.

- **배포 주소: https://zkwlakwl-arch.github.io/estimate-demos/xmas-inventory/**
- 호스팅: GitHub Pages (저장소 `zkwlakwl-arch/estimate-demos`의 `xmas-inventory/` 폴더, main 브랜치)
- 데이터: Firebase Realtime Database `gasik-christmas-inventory` (asia-southeast1, 프로젝트 소유 계정 `zkwlakwl@gmail.com`)

> GitHub 연동 앱에 저장소 생성 권한이 없어, 새 저장소(`gasik-christmas-inventory`) 대신 기존 Pages 저장소의 하위 폴더로 배포했습니다.
> 새 저장소를 만들면 `work/christmas-inventory` 폴더에서 `git remote add origin … && git push -u origin master` 후
> Pages를 켜면 `https://zkwlakwl-arch.github.io/gasik-christmas-inventory/`로 옮길 수 있습니다. (파일만 그대로 복사해도 됩니다.)

## 쓰는 법

1. 링크를 폰으로 열고 오른쪽 위 **이름 설정**에서 담당자 이름(예: 재진, 홀A)을 넣습니다. 이름은 그 기기 브라우저에만 저장됩니다.
2. 품목마다 `−` `+` 또는 숫자를 직접 넣어 **실제 있는 수량**을 적습니다. 가이드라인 수량과 비교해 `충분 / 부족 / 품절 / 미확인` 태그가 자동으로 바뀝니다.
3. 검색창과 상태 필터(전체·부족·미달·충분·품절·미확인)로 필요한 품목만 봅니다.
4. 품목별 한 줄 메모, 상단 📌 공지, **인수인계 · 특이사항** 타임라인에 글을 남깁니다. 글은 작성자·시간과 함께 쌓이고, 확인 완료 체크와 삭제가 됩니다.
5. 모든 변경은 Firebase로 즉시 동기화되어 다른 사람 화면에도 바로 반영됩니다. 연결이 끊기면 배지가 `오프라인 · 재연결 중`으로 바뀌고, 입력한 값은 다시 연결될 때 전송됩니다.

## 데이터 구조

| 경로 | 내용 |
| --- | --- |
| `/items/{id}` | 기준값(`name`, `guideline`, `unit`, `target`, `hint`, `order`) + 실제 입력(`qty`, `memo`, `updatedBy`, `updatedAt`) |
| `/notes/{key}` | `text`, `type`(handover·special), `by`, `at`, `done`, `doneBy`, `doneAt` |
| `/meta/notice` | 상단 고정 공지 `text`, `by`, `at` |

수량·메모는 `items/{id}`에 **부분 업데이트**로만 써서 동시에 여러 명이 만져도 다른 품목을 덮어쓰지 않습니다.

## 품목 20개 (PDF 원문 순서, 순수 냉장/냉동재고 기준)

딸리아뗄레 3묶음 · 스파게티 2묶음 · 카세레체 2묶음 · 파케리 3묶음 · 감자 3박스 · 양배추 4박스 · 고등어 2박스(18-20개) · 새우 예비 1박스(쓰고있는거 제외) · 양파찹 3통 · 미트볼 예비 20개 · 매쉬 예비 1박스(쓰고있는거 제외) · 버섯 2kg(24·25일 각각 2kg, 총 4kg) · 닭가슴살 예비 4kg(2박스) · 치킨 예비 12-14개(2박스) · 토쏘 현상태유지 · 치미추리 예비 1개 · 목살 28-30개 · 부채 8덩이(48개 예상) · 토마토라구 5-6개 · 화이트라구 12개

## 보안 규칙 (Firebase → Realtime Database → 규칙)

```json
{ "rules": {
    "items": { ".read": true, ".write": true },
    "notes": { ".read": true, ".write": true },
    "meta":  { ".read": true, ".write": true }
} }
```

팀 공유용 링크라 로그인 없이 읽고 쓸 수 있습니다. 시즌이 끝나면 규칙을 `false`로 잠그거나 프로젝트를 지우면 됩니다.
