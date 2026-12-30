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
| Callback URL | `https://kkulkkul-commit.vercel.app/` |
| Expire user authorization tokens | 켜기 |
| Setup URL | `https://kkulkkul-commit.vercel.app/` |
| Redirect on update | 켜기 |
| Webhook → Active | 끄기 |
| Repository permissions → Contents | Read and write |
| Where can this GitHub App be installed? | Any account |

만든 뒤 **Generate a new client secret**을 누릅니다. 비밀 키는 한 번만 보이고, 어디에도 커밋하면 안 됩니다.

Vercel 프로젝트의 **Settings → Environment Variables**에 넣고 다시 배포합니다.

| 이름 | 값 |
|---|---|
| `VITE_GITHUB_CLIENT_ID` | App의 Client ID |
| `VITE_GITHUB_APP` | App 주소의 마지막 이름 (`github.com/apps/이름`) |
| `GITHUB_CLIENT_SECRET` | 방금 만든 비밀 키. **Sensitive**를 켭니다 |

`VITE_`로 시작하는 값은 사이트에 그대로 들어가므로 비밀 키에는 붙이지 않습니다.
