# 꿀꿀커밋

GitHub 커밋을 먹고 자라는 돼지를 프로필 README에 카드와 농장으로 보여 줍니다.

## 사용법

내 아이디와 이름이 같은 프로필 레포(`아이디/아이디`)에서 합니다.

1. `.github/workflows/kkulkkul.yml` 파일을 만듭니다.

   ```yaml
   name: 꿀꿀커밋

   on:
     schedule:
       - cron: '17 */3 * * *' # 3시간마다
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

2. 레포의 **Actions** 탭에서 **꿀꿀커밋**을 골라 **Run workflow**를 누릅니다. 다 돌면 `kkulkkul` 폴더에 카드와 도감이 생깁니다.

3. 프로필 `README.md`에 카드를 넣습니다. 카드를 누르면 도감이 열립니다.

   ```html
   <a href="kkulkkul/DEX.md"><img src="kkulkkul/card.svg" width="300" alt="꿀꿀커밋 능력치 카드"></a>
   ```

카드는 공개 레포의 기록으로만 그리고, 바뀐 것이 있을 때만 커밋합니다. `kkulkkul/met.json`은 지금까지 만난 돼지 기록이니 지우지 마세요.

### 카드 꾸미기

프로필 레포에 `pigs.yml`을 만들면 됩니다. 필요한 줄만 적어도 됩니다.

```yaml
대표 돼지: Kotlin # 만난 돼지만 고를 수 있고, 안 적으면 가장 많이 쓴 언어 돼지가 나옵니다
이름: 돼지 농장주
한 줄 소개: 커밋으로 돼지 키우는 중
```

### 돼지 농장

만난 돼지들이 걸어 다니는 농장입니다. 계절은 날짜를 따라 바뀝니다. `pigs.yml`에서 켠 사람만 나옵니다.

```yaml
농장: 켜기
최대: 6 # 1부터 10까지, 안 적으면 6마리
돼지: # 꼭 나올 돼지
  - Kotlin
  - 흑돼지
나머지: 최근에 쓴 언어 # 랜덤(하루에 한 번 바뀜)이나 비워두기도 됩니다
```

워크플로를 한 번 더 돌리면 `kkulkkul/farm.svg`가 생깁니다. 프로필 `README.md`에 넣으면 됩니다.

```html
<a href="kkulkkul/DEX.md"><img src="kkulkkul/farm.svg" width="100%" alt="꿀꿀커밋 돼지 농장"></a>
```

농장을 끄면 `farm.svg`는 더 이상 바뀌지 않으니, `README.md`에서도 빼 주세요.

돼지는 커밋한 날에 따라 모습이 바뀝니다. 아무 커밋이나 하나 하면 모두 돌아옵니다.

| 상태 | 언제 |
|---|---|
| 산책 | 최근 7일 안에 커밋함 |
| 낮잠 | 다른 언어로만 커밋하고, 그 돼지의 언어는 7일 넘게 안 씀 |
| 배고픔 | 7일 동안 커밋이 없음 |
| 삼겹살 → 돈가스 → 햄 | 14일 → 21일 → 30일 동안 커밋이 없음 |

### 돼지 도감

돼지는 66종이고, 저마다 만나는 조건이 다릅니다. 도감에서 돼지를 누르면 만난 날과 함께한 커밋이 적힌 카드가 열립니다. 언어 돼지는 그 언어로 한 커밋을, 나머지 돼지는 만난 날부터 한 커밋을 셉니다. 못 만난 돼지는 그림자로 보이고, 남은 양이 함께 나옵니다.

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
