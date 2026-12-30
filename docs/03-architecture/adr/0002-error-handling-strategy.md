# ADR-0002. 공통 응답 및 예외 처리 전략

| 항목      | 내용                                                                                                                                                          |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 프로젝트  | IT Assets Manager                                                                                                                                             |
| 상태      | Accepted (채택)                                                                                                                                               |
| 결정일    | 2026-12-21                                                                                                                                                    |
| 버전      | v1.1.0                                                                                                                                                        |
| 관련 실습 | Stage 02 / 실습 09                                                                                                                                            |
| 관련 문서 | [ADR-0001](0001-architecture-selection.md), [프로젝트 구조 설계서](../project-structure.md), [IPC 인터페이스 명세서](../../05-interface/ipc-specification.md) |

## 1. 배경

Electron의 Main과 Renderer는 IPC 경계로 분리되어 있다. 향후 자산 등록, 지급·반납, 퇴사 처리 등에서 업무 규칙 위반과 예상하지 못한 시스템 오류를 구별하고, UI에서 일관되게 처리해야 한다. Main 내부 오류의 세부 정보가 Renderer에 불필요하게 전달되지 않도록 한다.

## 2. 대안 비교

| 대안           | 방식                                             | 장점                                               | 단점                                                    |
| -------------- | ------------------------------------------------ | -------------------------------------------------- | ------------------------------------------------------- |
| A. 예외 중심   | Main에서 throw, Renderer에서 Promise reject 처리 | 구현이 간단하고 기존 예외 흐름 활용                | 업무 오류 코드·형식 유지가 어렵고 통신 실패와 구분 필요 |
| B. Result 중심 | 각 계층에서 성공·실패 객체 반환                  | 실패 가능성이 타입에 명시됨                        | 내부 계층마다 결과 분기 및 전달 코드가 늘어남           |
| C. 혼합 방식   | Main 내부 예외, IPC 경계에서 Result 변환         | 내부 로직 단순화, 공개 계약 일관성, 오류 분류 가능 | 공통 wrapper와 두 종류의 실패 경로 관리 필요            |

## 3. 결정

C안을 채택한다. Main의 업무 및 시스템 오류는 예외로 처리하고 IPC 경계의 공통 wrapper가 이를 안전한 ApiResult<T> 객체로 변환한다. 정상 처리도 동일 공통 형식으로 반환한다. Preload는 지정된 채널을 호출하여 결과를 전달하며 별도로 업무 처리를 수행하지 않는다. Renderer는 result.success로 분기하고 IPC 호출 자체의 reject는 별도 catch로 처리한다.

| 상황                         | Main 내부                     | IPC 결과                             | Renderer                 |
| ---------------------------- | ----------------------------- | ------------------------------------ | ------------------------ |
| 성공                         | 데이터 반환                   | fulfilled: { success: true, data }   | 데이터 사용              |
| 발신자 검증 실패             | Wrapper에서 failure 직접 반환 | fulfilled: FORBIDDEN 실패 객체       | 오류 표시                |
| 업무 예외                    | throw AppError                | fulfilled: { success: false, error } | 오류 코드 및 메시지 사용 |
| 예상하지 못한 예외           | throw Error 등                | fulfilled: INTERNAL_ERROR 실패 객체  | 일반 오류 메시지 표시    |
| 통신 오류 (핸들러 미등록 등) | wrapper 미실행 가능           | rejected Promise                     | catch에서 통신 오류 처리 |

## 4. 구현 책임

| 구성              | 경로                                         | 역할                                                |
| ----------------- | -------------------------------------------- | --------------------------------------------------- |
| ErrorCode         | src/shared/errors/error-codes.ts             | 오류 코드 중앙 정의                                 |
| ApiError          | src/shared/errors/error.types.ts             | 전송 가능한 오류 구조                               |
| ApiResult         | src/shared/ipc/ipc.types.ts                  | 성공·실패 판별 가능한 유니온                        |
| success / failure | src/shared/ipc/ipc-result.ts                 | 공통 응답 생성                                      |
| AppError          | src/main/common/errors/app.error.ts          | Main 전용 업무 예외                                 |
| handleError       | src/main/common/errors/error-handler.ts      | 예외 분류 및 안전한 실패 객체 생성                  |
| withIpcHandler    | src/main/ipc/wrappers/ipc-handler.wrapper.ts | 동기·비동기 작업의 공통 예외 처리 및 정상 응답 생성 |
| useAppInfo        | src/renderer/src/hooks/useAppInfo.ts         | 조회 데이터, 로딩 및 오류 상태 관리                 |

오류 코드는 INVALID_INPUT, NOT_FOUND, CONFLICT, INTERNAL_ERROR로 시작했고 실습 02-10에서 FORBIDDEN을 추가하였다. AppError는 사용자가 알아도 되는 메시지만 포함한다. 알 수 없는 오류는 Main에서 console.error로 기록하고 Renderer에는 INTERNAL_ERROR와 '시스템 오류가 발생했습니다.'를 반환한다. AppError 인스턴스, 원본 오류 객체 및 스택을 직접 전송하지 않는다.

현재 wrapper는 IpcMainInvokeEvent를 수신하고 인자가 없는 콜백의 T 또는 Promise<T> 반환을 지원한다. 실습 02-10에서 [ADR-0003](0003-electron-security-strategy.md)에 따라 발신자를 검증하고 실패 시 FORBIDDEN을 직접 반환하도록 확장하였다. 업무 API의 인자 전달 및 입력값 검증은 후속 설계에서 확장한다. 모든 업무 요청 처리에 이 공통 규칙을 적용할 방향이나 현재 적용된 것은 앱 조회 API 두 개이다.

## 5. 결과 및 제약

- 업무 예외와 통신 실패를 구분하고 UI에서 일관된 오류 표시가 가능하다.
- wrapper가 처리하는 범위는 콜백 내부의 동기 예외 및 await하는 비동기 실패이다. IPC 전송 실패, 초기화 실패 및 별도 비동기 작업 전체를 보장하지 않는다.
- 트랜잭션은 Service/DB 계층에서 완료 또는 롤백한 뒤 오류를 상위로 전파해야 하며, 공통 wrapper 자체가 롤백을 수행하지 않는다.
- TypeScript 계약은 런타임 IPC 데이터 검증을 대체하지 않는다.
- 오류 메시지에 개인정보, SQL, 경로, 라이선스 키 등 민감한 내부 정보를 넣지 않는다. 영속 로그·마스킹 정책은 후속 범위이다.
- Renderer의 재시도, 중복 요청, 컴포넌트 해제 후 응답 처리 등은 추후 필요에 따라 보완한다.

## 6. 검증

| 검증          | 방식                                       | 결과                             |
| ------------- | ------------------------------------------ | -------------------------------- |
| 정상          | GET_VERSION, GET_INFO 조회                 | 성공 객체 및 정상 UI 확인        |
| 업무 예외     | GET_INFO에서 임시 AppError(NOT_FOUND) 발생 | 실패 객체 및 오류 표시 확인      |
| 시스템 예외   | GET_INFO에서 임시 일반 Error 발생          | 내부 로그, 일반 오류 메시지 확인 |
| IPC 통신 오류 | GET_INFO 핸들러 일시 미등록 후 재실행      | reject 및 통신 오류 UI 확인      |
| 정상 복구     | 테스트용 변경 제거 후 정상 동작 확인       | 완료 보고                        |

검증 결과는 사용자 로컬 환경에서의 보고를 근거로 한다. 최종 로그와 저장소는 직접 검사하지 않았다. 자동화 테스트, 실제 업무 입력 검증 및 Windows 설치 검증은 후속 범위이다.

## 7. 변경 이력

| 버전   | 날짜       | 내용                                                                         |
| ------ | ---------- | ---------------------------------------------------------------------------- |
| v1.0.0 | 2026-12-21 | 혼합 오류 처리 방식 채택                                                     |
| v1.1.0 | 2026-12-22 | ADR-0003에 따른 FORBIDDEN 및 발신자 검증 연계 반영. 기존 업무 예외 전략 유지 |
