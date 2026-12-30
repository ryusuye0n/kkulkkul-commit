// GitHub Action이 실행하는 파일이다. 입력은 action.yml에 있다.
import { collectActivity } from '../src/activity.ts'
import { createClient } from '../src/github.ts'
import { publish } from '../src/publish.ts'
import { OUTPUT_FOLDER, updateProfile } from '../src/update.ts'

const {
  GITHUB_WORKSPACE: folder,
  GITHUB_REPOSITORY_OWNER: login,
  INPUT_TOKEN: token,
  INPUT_COMMIT: commit,
} = process.env

/** GitHub이 실행 결과 화면에 띄우는 알림 */
const notify = (level: 'warning' | 'error', message: string) => {
  const escaped = message.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A')
  console.log(`::${level}::${escaped}`)
}
const warn = (message: string) => notify('warning', message)

try {
  if (!folder || !login || !token) throw new Error('GitHub Actions 안에서만 실행할 수 있다')
  const query = createClient({ token })
  await updateProfile({
    folder,
    warn,
    collect: () => collectActivity({ login, token, query, warn }),
  })
  if (commit === 'true') {
    const published = await publish(folder, OUTPUT_FOLDER)
    console.log(published ? '새 카드를 올렸다' : '바뀐 것이 없어 커밋하지 않았다')
  }
} catch (error) {
  notify('error', error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
