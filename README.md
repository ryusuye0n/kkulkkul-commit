<div align="center">

# 꿀꿀커밋

<a href="https://kkulkkul-commit.vercel.app/"><img src="docs/images/roaming.svg" width="800" alt="돌아다니는 돼지들"></a>

**커밋하면 돼지가 자라고, 쉬면 햄이 돼요.** 🐷

<a href="https://kkulkkul-commit.vercel.app/"><img src="docs/images/open-site.svg" width="300" alt="돼지 도감 사이트 열기"></a>

**돼지 고르기, 배경 바꾸기, 카드 꾸미기를 모두 이 사이트에서 해요.**

<a href="https://kkulkkul-commit.vercel.app/"><img src="docs/images/site.png" width="760" alt="도감 사이트에서 농장에 나올 돼지를 고르는 화면"></a>

</div>

## 데려오기

1. [도감 사이트](https://kkulkkul-commit.vercel.app/)에 GitHub 아이디를 적어요.
2. **돼지 데려오기**를 누르고 GitHub로 로그인해요.
3. 1분쯤 기다리면 프로필 맨 아래에 **능력치 카드**가 나와요. 끝!

농장을 켜거나 돼지와 배경을 바꾸는 것도 사이트에서 보면서 골라요. 커밋은 3시간마다 알아서 반영돼요.

<details>
<summary>사이트 없이 직접 넣기</summary>

프로필 레포(`아이디/아이디`)의 `README.md`에 두 줄을 넣어요.

```html
<!-- kkulkkul:start -->
<!-- kkulkkul:end -->
```

그다음 `.github/workflows/kkulkkul.yml`을 만들어 붙여 넣으면 저절로 실행돼요.

```yaml
name: 꿀꿀커밋
on:
  schedule: [{ cron: '17 */3 * * *' }]
  push: { paths: [pigs.yml, .github/workflows/kkulkkul.yml] }
  workflow_dispatch:
permissions: { contents: write }
concurrency: kkulkkul
jobs:
  update:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: ryusuye0n/kkulkkul-commit@main
```

**그러면 뭐가 나와요?**

| | 처음에 | 켜는 법 |
|---|:---:|---|
| **능력치 카드** | ✅ | 바로 나와요 |
| **계절 농장** | ❌ | [도감 사이트](https://kkulkkul-commit.vercel.app/)에서 농장의 **프로필에 보이기** 켜기 |
| **배경 없이 돼지만** | ❌ | 농장을 켜고, 배경에서 **없음** 고르기 |

카드에는 보통 **기본 돼지**가 나와요. Kotlin 커밋이 500개 이상인 것처럼 한 언어를 많이 썼다면 **그 언어의 돼지**가 나와요.

고른 뒤 **프로필에 저장**을 누르고 GitHub로 로그인하면 프로필이 바뀌어요. 커밋은 3시간마다 알아서 반영돼요.

</details>

## 새 돼지를 만나면?

도감에는 **항상 자동으로** 들어가요. 프로필에는 이렇게 나와요.

| 나오는 곳 | 안 골랐을 때 | 직접 골랐을 때 |
|---|---|---|
| **농장** | 자동으로 나와요. 최근에 쓴 언어의 돼지, 최근에 만난 돼지 순서로 6마리까지예요. | 고른 돼지만 나와요. 새 돼지는 도감에서 **농장에 보내기**를 눌러요. |
| **카드** | 만난 언어 돼지 중 가장 많이 쓴 언어의 돼지가 나와요. 없으면 기본 돼지예요. | 고른 돼지가 계속 나와요. |

도감에서 **알아서 고르게 하기**를 누르고 저장하면 농장이 다시 자동으로 바뀌어요.

## 이렇게 꾸밀 수 있어요

| 계절 농장 | 능력치 카드 |
|:---:|:---:|
| <img src="docs/images/winter.svg" width="480" alt="겨울 농장"> | <img src="docs/images/card.svg" width="200" alt="능력치 카드"> |

## 돼지 66종

<img src="docs/images/pigs.svg" width="726" alt="언어 돼지들">

Kotlin을 많이 쓰면 Kotlin 돼지, 새벽에 커밋하면 흑돼지. 나머지는 직접 만나 보세요!

[만나는 조건과 모든 설정 보기](docs/guide.md)

## 라이선스

[MIT](LICENSE)

글씨는 [Do Hyeon](https://fonts.google.com/specimen/Do+Hyeon)([OFL-1.1](fonts/DoHyeon-OFL.txt))과 [IBM Plex Sans KR](https://fonts.google.com/specimen/IBM+Plex+Sans+KR)([OFL-1.1](fonts/IBMPlexSansKR-OFL.txt))의 글자 모양을 써요.
