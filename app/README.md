# Wisden app

Expo SDK 58, React Native, TypeScript, and Expo Router app for iOS, Android, and web.

```bash
npm install
npm run start
npm run web
```

This workspace is connected to the Wisden Supabase project through an ignored `.env.local` file. On another machine, copy `.env.example` to `.env.local` and enter the project URL and publishable key. A publishable key is safe for the client only when protected by Row Level Security. Never put a secret/service-role key in this app.

The provisional brand tokens live in `src/theme/tokens.ts`. The owner dashboard and module routes are a foundation for incremental feature work; not all listed workflows are connected to data yet.
