# Online coach server (optional)

The app works without this. Turn it on only if the built-in coach is too basic.

Before you start: messages, workout history and form results are sent to this server and to the Claude API. Each reply is billed to your API account. Videos, pictures and names are never sent.

1. Make an API key at https://platform.claude.com and set a monthly spend limit there. The limit is your real protection against a surprise bill.
2. Make a free Cloudflare account, open Terminal in this `server` folder and run `npx wrangler login`.
3. Run `npx wrangler kv namespace create LIMITS` and paste the id it prints into `wrangler.toml`.
4. Run `npx wrangler secret put ANTHROPIC_API_KEY` and paste the key when asked. Never put the key in a file, in the app or in a chat.
5. Run `npx wrangler secret put INVITE_CODES` and type one long random code per person, separated by commas. Codes under 8 characters are ignored.
6. Run `npx wrangler deploy` and copy the address it prints.
7. In the main project folder, make a file named `.env` containing `EXPO_PUBLIC_COACH_URL=` followed by that address. Then rebuild the app.
8. In the app: Profile > Online coach. Enter the code and turn it on.

To remove someone, set `INVITE_CODES` again without their code. To use a cheaper model, add `MODEL = "claude-haiku-5-5"` under `[vars]` and deploy again.
