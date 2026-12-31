// 프로필 레포에 넣는 워크플로. README의 설치 방법에도 똑같이 적혀 있다.
export const WORKFLOW_FILE = '.github/workflows/kkulkkul.yml'

/** 이 파일이 올라가는 푸시에서도 실행되게 해, 넣자마자 돼지가 나온다. */
export const WORKFLOW = `name: 꿀꿀커밋
on:
  schedule: [{ cron: '17 */3 * * *' }]
  push: { paths: [pigs.yml, ${WORKFLOW_FILE}] }
  workflow_dispatch:
permissions: { contents: write }
concurrency: kkulkkul
jobs:
  update:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: ryusuye0n/kkulkkul-commit@main
`
