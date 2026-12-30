# ADR-0003. Electron 보안 경계 및 IPC 발신자 검증

| 항목      | 내용                                                                                                                                                        |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 프로젝트  | IT Assets Manager                                                                                                                                           |
| 상태      | Accepted (채택)                                                                                                                                             |
| 결정일    | 2026-12-22                                                                                                                                                  |
| 버전      | v1.0.0                                                                                                                                                      |
| 관련 실습 | Stage 02 / 실습 10-D                                                                                                                                        |
| 관련 문서 | [시스템 아키텍처 설계서](../architecture.md), [ADR-0002](0002-error-handling-strategy.md), [IPC 인터페이스 명세서](../../05-interface/ipc-specification.md) |

## 1. 배경 및 목표

전용 관리 PC에서 실행되지만 직원·자산·네트워크·소프트웨어 정보를 다룬다. Renderer가 직접 운영체제나 DB에 접근하지 않도록 제한하고, IPC에 의해 노출되는 기능을 최소화한다. 본 결정은 기본 방어 계층에 관한 것이며 사용자 인증, 업무 권한 또는 데이터 저장 보호를 대신하지 않는다.

## 2. 대안 및 결정

| 결정 대상     | 비교한 대안                                             | 채택                                         |
| ------------- | ------------------------------------------------------- | -------------------------------------------- |
| BrowserWindow | 템플릿의 sandbox 비활성화 유지 / 보안 옵션 명시         | sandbox 활성화 및 옵션 명시                  |
| Preload       | 기존 우회 노출 / Guard Clause / contextBridge 직접 호출 | B안: Guard Clause, contextIsolation 필수     |
| 외부 링크     | 전체 차단 / HTTPS 허용 / Allowlist                      | C안: HTTPS Origin Allowlist, 기본 거부       |
| 문서 이동     | 전체 차단 / 동일 Origin 허용 / Allowlist                | A안: Renderer의 Main Frame 새 문서 이동 차단 |
| CSP           | HTML Meta / HTTP Header / 환경별 정책                   | HTML Meta 기반 공통 정책                     |
| IPC 발신자    | 개별 Handler / Wrapper 내부 / Validator + Wrapper       | C안: 전용 Validator + 공통 Wrapper           |

단일 개발자가 관리하는 로컬 앱에 필요한 방어 계층을 구축하되 외부 링크는 실제 업무 요구에 따라 확장한다.

## 3. 구현 정책

### 3.1. BrowserWindow / Preload

- contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true.
- contextBridge를 이용해 window.api.app만 공개한다. ipcRenderer 객체 또는 임의 채널 호출을 공개하지 않는다.
- Context Isolation이 비활성화되면 Guard Clause로 초기화 오류를 발생시키며 window.api 직접 할당으로 우회하지 않는다. API 노출 실패가 앱 전체 종료를 보장하지는 않는다.

### 3.2. 외부 링크 및 페이지 이동

- main/config/security.config.ts의 ALLOWED_EXTERNAL_ORIGINS는 readonly string[]이며 HTTPS Origin을 정확히 비교한다. 운영 목록은 기본 빈 배열을 적용하는 정책이다. Microsoft Origin은 시험용이므로 최종 코드에서 제거 여부를 확인한다.
- external-url.validator.ts는 URL 파싱, https: 일치, username/password 비어 있음, Origin 일치를 검증한다. 예외 시 false 반환.
- setWindowOpenHandler는 검증 통과 시만 shell.openExternal을 호출하고 Promise 실패를 처리한다. 새 Electron 창 생성은 항상 deny한다. 초기 주소 검증은 외부 브라우저의 이후 리다이렉트까지 통제하지 않는다.
- will-navigate에서 preventDefault로 Main Frame의 Renderer 유발 새 문서 이동을 차단한다. Main의 loadURL/loadFile 및 동일 문서 Hash 이동은 구분한다. 서버 리다이렉트와 하위 프레임 이동은 별도 강화 범위이다.

### 3.3. CSP

src/renderer/index.html의 Meta 정책:

```text
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline';
img-src 'self' data:;
font-src 'self';
object-src 'none';
frame-src 'none';
base-uri 'none';
form-action 'none';
```

connect-src는 명시하지 않고 default-src의 적용을 받는다. 인라인 스타일 허용과 data 이미지 허용은 현 UI·개발 호환성을 위한 선택이며 필요에 따라 축소한다. CSP는 다른 보안 경계와 병행한다.

### 3.4. IPC 발신자

1. Main의 createWindow에서 의도한 로딩 주소를 확정한다. 개발은 ELECTRON_RENDERER_URL, 빌드는 pathToFileURL(rendererPath).href를 사용한다.
2. 화면 로딩 전 registerTrustedRenderer(webContents, url)로 내부 WeakMap<WebContents, string>에 등록한다.
3. withIpcHandler가 IpcMainInvokeEvent를 받고 업무 콜백 호출 전에 isTrustedIpcSender를 호출한다.
4. 파괴된 WebContents, 미등록 대상, null Sender Frame, Main Frame 불일치는 거부한다.
5. 등록 주소와 실제 Frame URL을 URL 객체로 정규화하여 Hash를 제거한 전체 주소로 비교한다. 경로와 query는 유지한다.
6. http: 또는 https:에서는 실제 senderFrame.origin도 등록 URL의 Origin과 일치해야 한다. file:은 앞선 신뢰 대상·Frame·전체 주소 일치 조건을 통과한 경우에만 허용한다. 기타 프로토콜과 예외는 거부한다.
7. 검증 실패 시 Wrapper에서 failure(ERROR_CODES.FORBIDDEN, '허용되지 않은 접근입니다.')를 즉시 반환한다. 업무 콜백은 실행하지 않는다. 내부 업무 예외에는 ADR-0002의 AppError를 사용한다.

## 4. 검증 결과

| 시나리오                                                        | 결과 (사용자 보고) |
| --------------------------------------------------------------- | ------------------ |
| Sandbox 활성화 후 API 정상 호출                                 | 완료               |
| 공개 API 구조, window.electron 미노출                           | 확인               |
| 외부 링크 허용 Origin / 미등록 / HTTP / 다른 포트 / about:blank | 정상 동작 확인     |
| 외부 및 동일 Origin 새 문서 이동 차단, Hash 변경                | 완료               |
| 개발 및 빌드 Preview IPC 정상 호출                              | 완료               |
| 미등록 WebContents                                              | FORBIDDEN 확인     |
| 등록 WebContents의 문서 URL 불일치 및 복구                      | 검증 완료 보고     |
| CSP 인라인 스크립트 차단, 테스트 코드 제거 및 최종 빌드         | 검증 완료 보고     |

최종 전체 소스 및 명령별 로그는 직접 확보하지 않았다. 위 결과는 사용자 로컬 환경 검증 보고에 근거하며 종합 침투 테스트를 뜻하지 않는다.

## 5. 후속 보안 과제

- IPC 인자에 대한 런타임 검증, 업무 권한 및 상태 검증, 실제 DB 트랜잭션.
- 서브프레임 및 서버 리다이렉트 제한, 개발 서버 주소 신뢰 범위, file:// 대신 제한된 사용자 정의 프로토콜 검토.
- Sender Frame·Origin의 독립적인 음성 테스트, 외부 URL 리다이렉트 고려, 새 창/권한 정책 확장.
- Preload 초기화 실패 사용자 안내, 로그 마스킹, 개인정보·라이선스의 로컬 파일 보호·백업, 의존성 패치, Electron fuses 및 배포 검증.
- 최종 코드의 시험용 Allowlist와 테스트 코드 제거 여부, 실제 Windows 설치 환경 검증.

## 6. 참고

- [Electron Security](https://www.electronjs.org/docs/latest/tutorial/security)
- [Electron Context Isolation](https://www.electronjs.org/docs/latest/tutorial/context-isolation)
- [Electron Process Sandboxing](https://www.electronjs.org/docs/latest/tutorial/sandbox)
- [Electron WebFrameMain](https://www.electronjs.org/docs/latest/api/web-frame-main)
- [MDN CSP](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP)
