# 꿀꿀커밋

GitHub 커밋을 먹고 자라는 돼지를 프로필 README에 카드와 농장으로 보여 줍니다. 모은 돼지는 [도감 사이트](https://kkulkkul-commit.vercel.app/)에서 봅니다.

## 사용법

내 아이디와 이름이 같은 프로필 레포(`아이디/아이디`)에서 합니다.

1. `.github/workflows/kkulkkul.yml` 파일을 만듭니다.

   ```yaml
   name: 꿀꿀커밋

   on:
     schedule:
       - cron: '17 */3 * * *' # 3시간마다
     push:
       paths: [pigs.yml] # 설정을 바꾸면 바로 그립니다
     workflow_dispatch:

   permissions:
     contents: write

   concurrency:
     group: kkulkkul

   jobs:
     update:
       runs-on: ubuntu-latest
       timeout-minutes: 15
       steps:
         - uses: actions/checkout@v7
         - uses: ryusuye0n/kkulkkul-commit@main
   ```

2. 프로필 `README.md`에서 카드와 농장이 나올 자리에 이 두 줄을 넣습니다. 그 사이는 Action이 채웁니다.

   ```html
   <!-- kkulkkul:start -->
   <!-- kkulkkul:end -->
   ```

3. 레포의 **Actions** 탭에서 **꿀꿀커밋**을 골라 **Run workflow**를 누릅니다. 다 돌면 프로필에 카드가 보이고, 누르면 도감이 열립니다.

공개 레포의 기록으로만 그리고, 바뀐 것이 있을 때만 커밋합니다. `kkulkkul/met.json`은 지금까지 만난 돼지 기록이니 지우지 마세요.

### 돼지 도감

`https://kkulkkul-commit.vercel.app/?user=아이디`에서 돼지 66종과 만나는 조건을 봅니다. 돼지를 누르면 만난 날과 함께한 커밋이 적힌 카드가 열립니다. 못 만난 돼지는 그림자로 보이고, 남은 양이 함께 나옵니다.

농장에 나올 돼지, 농장 배경, 카드의 대표 돼지를 고르고, 카드와 농장을 각각 보일지 정할 수 있습니다. 고르는 대로 미리 보이고, **프로필에 저장**을 누르면 `pigs.yml`에 저장됩니다.

사이트는 하루에 몇 명이 썼는지만 세고, IP와 GitHub 아이디는 저장하지 않습니다.

### 직접 설정하기

사이트를 쓰지 않고 프로필 레포의 `pigs.yml`에 적어도 됩니다. 필요한 줄만 적으면 됩니다.

```yaml
대표 돼지: Kotlin # 만난 돼지만 고를 수 있고, 안 적으면 가장 많이 쓴 언어 돼지가 나옵니다
이름: 돼지 농장주
한 줄 소개: 커밋으로 돼지 키우는 중

카드: 켜기 # 안 적으면 켜기
농장: 켜기 # 안 적으면 끄기
배경: 겨울 # 봄, 여름, 가을, 겨울, 없음(돼지만 나옴), 안 적으면 날짜를 따라 바뀝니다
너비: 800 # 배경이 없음일 때 돼지가 돌아다닐 공간, 200부터 1000까지
높이: 200 # 130부터 600까지
최대: 6 # 1부터 10까지, 안 적으면 6마리
돼지: # 꼭 나올 돼지
  - Kotlin
  - 흑돼지
나머지: 최근에 쓴 언어 # 랜덤(하루에 한 번 바뀜)이나 비워두기도 됩니다
```

끈 그림은 프로필 `README.md`에서도 빠집니다.

### 돼지의 상태

돼지는 커밋한 날에 따라 모습이 바뀝니다. 아무 커밋이나 하나 하면 모두 돌아옵니다. 언어 돼지는 그 언어로 한 커밋을, 나머지 돼지는 만난 날부터 한 커밋을 셉니다.

| 상태 | 언제 |
|---|---|
| 산책 | 최근 7일 안에 커밋함 |
| 낮잠 | 다른 언어로만 커밋하고, 그 돼지의 언어는 7일 넘게 안 씀 |
| 배고픔 | 7일 동안 커밋이 없음 |
| 삼겹살 → 돈가스 → 햄 | 14일 → 21일 → 30일 동안 커밋이 없음 |

### 능력치

최근 1년 기록으로 계산합니다. 처음에는 빨리 오르고 뒤로 갈수록 천천히 오릅니다.

| 능력치 | 99점 기준 |
|---|---|
| 먹성 | 커밋 4,000개 |
| 꾸준함 | 커밋한 날 350일, 150일 연속 |
| 해결력 | fix 커밋과 닫은 이슈 1,500개 |
| 협동심 | 리뷰와 머지된 PR 2,000개 |
| 잡식성 | 10번 이상 쓴 언어 15개 |
| 청소력 | 지운 코드 200,000줄 |

## 라이선스

[MIT](LICENSE)

글씨는 [Do Hyeon](https://fonts.google.com/specimen/Do+Hyeon)([OFL-1.1](fonts/DoHyeon-OFL.txt))과 [IBM Plex Sans KR](https://fonts.google.com/specimen/IBM+Plex+Sans+KR)([OFL-1.1](fonts/IBMPlexSansKR-OFL.txt))의 글자 모양을 씁니다.
