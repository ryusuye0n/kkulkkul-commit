# 로그인 서버

도감 사이트에서 **프로필에 저장**을 누르면 GitHub 로그인으로 바로 저장하게 해 주는 작은 서버입니다. GitHub이 로그인 코드를 토큰으로 바꿀 때 비밀 키를 요구해서, 그 일만 맡습니다. 토큰은 저장하지 않습니다.

사이트를 운영하는 사람이 한 번만 하면 됩니다. 하지 않으면 사이트에는 설정을 복사하는 방법만 나옵니다.

## 1. GitHub App 만들기

[새 GitHub App](https://github.com/settings/apps/new)에서 아래처럼 적습니다.

| 칸 | 값 |
|---|---|
| GitHub App name | 아무 이름 |
| Homepage URL | `https://ryusuye0n.github.io/kkulkkul-commit/` |
| Callback URL | `https://ryusuye0n.github.io/kkulkkul-commit/` |
| Expire user authorization tokens | 켜기 |
| Setup URL | `https://ryusuye0n.github.io/kkulkkul-commit/` |
| Webhook → Active | 끄기 |
| Repository permissions → Contents | Read and write |
| Where can this GitHub App be installed? | Any account |

만든 뒤 **Client ID**를 적어 두고 **Generate a new client secret**을 누릅니다. 비밀 키는 한 번만 보이고, 어디에도 커밋하면 안 됩니다.

## 2. 서버 올리기

`wrangler.toml`의 `GITHUB_CLIENT_ID`에 Client ID를 적고, 무료 [Cloudflare](https://dash.cloudflare.com/sign-up) 계정으로 올립니다.

```sh
cd worker
npx wrangler deploy
npx wrangler secret put GITHUB_CLIENT_SECRET
```

## 3. 사이트에 알려 주기

레포의 **Settings → Secrets and variables → Actions → Variables**에 넣고 **Pages** 워크플로를 다시 돌립니다. 모두 공개돼도 되는 값입니다.

| 이름 | 값 |
|---|---|
| `LOGIN_SERVER` | 올린 서버 주소 (`https://….workers.dev/`) |
| `LOGIN_CLIENT_ID` | Client ID |
| `LOGIN_APP` | App 주소의 마지막 이름 (`github.com/apps/이름`) |
