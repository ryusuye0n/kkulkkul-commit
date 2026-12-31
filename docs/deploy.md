# 도감 사이트 배포

사이트를 운영하는 사람이 한 번만 하면 됩니다. 사이트와 로그인 서버(`api/login.ts`)가 함께 [Vercel](https://vercel.com)에 올라갑니다. 개인이 돈을 벌지 않는 용도로 쓰면 Hobby 요금제로 무료입니다.

## 1. Vercel에 올리기

[새 프로젝트](https://vercel.com/new)에서 이 레포를 골라 **Deploy**를 누릅니다. 빌드 설정은 `vercel.json`에 있어서 그대로 두면 됩니다. 그 뒤로는 `main`에 머지할 때마다 새로 올라가고, PR마다 미리보기 주소가 생깁니다.

주소가 `https://kkulkkul-commit.vercel.app`이 아니면 `src/readme.ts`의 `SITE_URL`과 이 문서의 주소를 고칩니다.

여기까지만 하면 사이트에는 설정을 복사하는 방법만 나옵니다.

## 2. GitHub 로그인 켜기

[새 GitHub App](https://github.com/settings/apps/new)에서 아래처럼 적습니다.

| 칸 | 값 |
|---|---|
| GitHub App name | 아무 이름 |
| Homepage URL | `https://kkulkkul-commit.vercel.app/` |
| Callback URL | `https://kkulkkul-commit.vercel.app/`와 `https://kkulkkul-commit.vercel.app/stats` (**Add Callback URL**로 두 개를 넣습니다) |
| Expire user authorization tokens | 켜기 |
| Setup URL | `https://kkulkkul-commit.vercel.app/` |
| Redirect on update | 켜기 |
| Webhook → Active | 끄기 |
| Repository permissions → Contents | Read and write |
| Repository permissions → Workflows | Read and write (처음 설치할 때 워크플로 파일을 넣습니다) |
| Where can this GitHub App be installed? | Any account |

만든 뒤 **Generate a new client secret**을 누릅니다. 비밀 키는 한 번만 보이고, 어디에도 커밋하면 안 됩니다.

Vercel 프로젝트의 **Settings → Environment Variables**에 넣고 다시 배포합니다.

| 이름 | 값 |
|---|---|
| `VITE_GITHUB_CLIENT_ID` | App의 Client ID |
| `VITE_GITHUB_APP` | App 주소의 마지막 이름 (`github.com/apps/이름`) |
| `GITHUB_CLIENT_SECRET` | 방금 만든 비밀 키. **Sensitive**를 켭니다 |

`VITE_`로 시작하는 값은 사이트에 그대로 들어가므로 비밀 키에는 붙이지 않습니다.

## 3. 이용 통계 켜기

사이트 주인만 볼 수 있습니다. 2번의 GitHub 로그인을 먼저 켜야 합니다.

하루에 몇 명이 들어오고, 도감을 보고, 골라 보고, 데려가고, 저장했는지 셉니다. 켜지 않아도 사이트는 똑같이 돌아갑니다.

1. Vercel 프로젝트의 **Storage**에서 **Upstash for Redis**를 만들고 이 프로젝트에 연결합니다. 무료 요금제를 고릅니다. `KV_REST_API_URL`과 `KV_REST_API_TOKEN`은 저절로 들어갑니다.
2. 다시 배포하고 `https://kkulkkul-commit.vercel.app/stats`에서 GitHub으로 로그인합니다.

볼 수 있는 계정은 `api/report.ts`의 `OWNER_ID`에 GitHub 계정 번호로 적혀 있습니다. 다른 계정으로 로그인하면 서버가 숫자를 보내지 않습니다.

날짜는 한국 시간이고 400일 동안 남습니다. IP와 GitHub 아이디는 저장하지 않습니다. IP와 브라우저 이름을 날마다 바뀌는 익명 값으로 바꿔 사람 수를 세는 데만 쓰므로, 같은 와이파이에서 같은 브라우저를 쓰는 두 사람은 한 명으로 세고, 수가 많아지면 1%쯤 차이 날 수 있습니다.

## 4. 디스코드 알림 켜기

누군가 사이트에서 돼지를 데려가면 디스코드 채널로 알려 줍니다. 3번의 이용 통계를 먼저 켜야 합니다.

1. 디스코드 채널의 **설정 → 연동 → 웹후크**에서 웹후크를 만들고 주소를 복사합니다.
2. Vercel 프로젝트의 **Settings → Environment Variables**에 `DISCORD_WEBHOOK_URL`로 넣고 **Sensitive**를 켠 뒤 다시 배포합니다.

주소를 아는 사람은 누구나 채널에 글을 쓸 수 있으니 커밋하지 않습니다. 새어 나가면 디스코드에서 웹후크를 지우고 새로 만듭니다.

알림에는 GitHub 아이디와 오늘 몇 번째인지가 나옵니다. 아이디는 그 프로필에 꿀꿀커밋이 정말 있을 때만 나오고, 이용 통계에는 저장하지 않습니다. 같은 사람은 하루에 한 번만 알리고, 코드를 직접 붙여 넣은 사람은 알 수 없습니다.
