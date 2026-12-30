/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 비어 있으면 설정을 복사하는 방법만 보여 준다. */
  readonly VITE_GITHUB_CLIENT_ID?: string
  /** GitHub App 주소에 쓰는 이름 */
  readonly VITE_GITHUB_APP?: string
}
