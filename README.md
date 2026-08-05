# roblox-discord-webhook-proxy

A Cloudflare Worker that forwards requests to Discord webhooks, for Roblox games that Discord won't let call its API directly.

## Why

Roblox `HttpService` can't post to Discord webhooks. Discord blocks the
Roblox game servers' IP ranges, so `HttpService:PostAsync` to a
`discord.com/api/webhooks/...` URL fails before the message ever reaches the webhook.

The Worker sends the same request from its own address instead, which Discord doesn't block.

```
Roblox --> discord.com (blocked)
Roblox --> Worker --> discord.com (ok)
```

## Usage

Send a `POST` to your Worker using the same path you'd use for the Discord webhook (everything after `.../api/webhooks/`):

```lua
local HttpService = game:GetService("HttpService")

local WORKER_URL = "https://<your-worker>.workers.dev"
local WEBHOOK_PATH = "/<webhook-id>/<webhook-token>"
local PROXY_KEY = "<your-secret>"

HttpService:RequestAsync({
    Url = WORKER_URL .. WEBHOOK_PATH,
    Method = "POST",
    Headers = {
        ["Content-Type"] = "application/json",
        ["x-proxy-key"] = PROXY_KEY,
    },
    Body = HttpService:JSONEncode({
        content = "hello from the proxy",
    }),
})
```

Enable **Allow HTTP Requests** in Game Settings > Security, and keep the
`PROXY_KEY` in a server Script — never in anything a client can read.

Every request needs the correct `x-proxy-key` header; otherwise anyone who found the URL could post into your channel.

Query parameters like `?wait=true` or `?thread_id=...` work too, they get forwarded
unchanged.

| Response | Meaning |
| --- | --- |
| Discord's response | Forwarded as-is on success |
| `401` | Missing or wrong `x-proxy-key` |
| `405` | Method other than `POST` |

## Setup

You need [Node.js](https://nodejs.org/) and Cloudflare's
[Wrangler](https://developers.cloudflare.com/workers/wrangler/) CLI.

```bash
# 1. install wrangler and log in
npm install -g wrangler
wrangler login

# 2. deploy
wrangler deploy
```

### The PROXY_KEY secret

`PROXY_KEY` is a password you make up — pick a long random string. Your Roblox
game sends it in the `x-proxy-key` header, and the Worker only forwards requests
that match. It's the only thing stopping strangers from posting to your channel,
so it's stored as a Cloudflare secret, not in the code.

Set it either way:

```bash
wrangler secret put PROXY_KEY   # paste the string when prompted
```

Or in the [Cloudflare dashboard](https://dash.cloudflare.com/), open your Worker →
**Settings** → **Variables and Secrets**, click **Add**, and fill in:

- **Type**: `Secret`
- **Variable name**: `PROXY_KEY`
- **Value**: your random string

Then **Deploy** to apply it.

Use the same value in your Roblox script.

### Local development (optional)

Only needed if you want to run the Worker on your machine before deploying.
`.dev.vars` is the local stand-in for the secret above — `wrangler dev` reads it,
and it's gitignored so it never gets committed.

```bash
cp .dev.vars.example .dev.vars   # then replace the PROXY_KEY value inside .dev.vars
wrangler dev
```

## Notes

- Only `POST` goes through, since that's what sending a webhook message uses. Editing
  or deleting an already sent message (`PATCH` / `DELETE`) is left out on purpose.
- The Worker forwards Discord's response as-is, including rate limits (`429`). Roblox
  should back off and retry when it sees one; handling that is up to your game.
- On the Roblox side this only belongs in **server scripts**. Putting the URL or `PROXY_KEY` anywhere a client can
  read would hand both to any player.

## License

[MIT](LICENSE)
