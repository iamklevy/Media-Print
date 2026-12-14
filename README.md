This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

### Cloudflare Turnstile

Create a Managed widget in Cloudflare Turnstile for `mediaprint-eg.com` and
`www.mediaprint-eg.com`. Set both variables together in the hosting environment
before building, then redeploy.

- `NEXT_PUBLIC_TURNSTILE_SITE_KEY` holds the public widget key.
- `TURNSTILE_SECRET_KEY` holds the private Siteverify key. Keep it server-side.
- `TURNSTILE_HOSTNAMES` optionally overrides the two default hosts with a
  comma-separated list of exact hostnames. Allow these hosts in Cloudflare too.

With both keys absent, Turnstile stays off. With only one configured, submissions
are blocked. For local testing use a separate widget allowing localhost and set
`TURNSTILE_HOSTNAMES=localhost` in `.env.local`. Restart after changing keys.
Check booking, quote, and quote with artwork. The last flow verifies twice
because upload authorization and order creation each require a fresh token.

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
