This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `pages/index.js`. The page auto-updates as you edit the file.

## NotesBot audio

At [NotesBot](http://localhost:3000/#notesbot), choose **Play sample**, enable **Simulate fan**, then switch between **Original** and **Enhanced**. The [audio guide](audio/README.md) covers the recording path, level matching, WAV downloads and rebuilding the Rust processor.

## TypeScript and UI components

Run `npm ci` to install this project's dependencies, then `npm run dev`. The Pages Router accepts the existing JavaScript pages alongside TypeScript components. Run `npx tsc --noEmit` to check the TypeScript files.

Site sections live in `components/`. The [shadcn UI alias](https://ui.shadcn.com/docs/components-json#aliasesui) points to `components/ui/`, so CLI additions and imports like `@/components/ui/halftone-nebula` share a predictable location. Tailwind scans both folders. Its entry point is `styles/globals.css`, and `styles/cover.css` positions the sky above the coast.

To reproduce the setup in a fresh Next.js Pages Router project with React 18, follow the [Tailwind 3 guide](https://v3.tailwindcss.com/docs/guides/nextjs) and [shadcn installation guide](https://ui.shadcn.com/docs/installation/next). This checkout is already initialized.

```bash
npm install -D typescript@5 @types/react@18 @types/react-dom@18 @types/node@20
npm install -D tailwindcss@3 postcss autoprefixer
npx tailwindcss init -p
```

Set `@/*` to `./*` in the TypeScript paths, include `pages` and `components` in Tailwind's content paths, and load the Tailwind base, components and utilities directives in `styles/globals.css` through `pages/_app.js`. Run `npx shadcn@latest init` in the new project and use the paths in `components.json`.

[API routes](https://nextjs.org/docs/api-routes/introduction) can be accessed on [http://localhost:3000/api/hello](http://localhost:3000/api/hello). This endpoint can be edited in `pages/api/hello.js`.

The `pages/api` directory is mapped to `/api/*`. Files in this directory are treated as [API routes](https://nextjs.org/docs/api-routes/introduction) instead of React pages.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js/) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/deployment) for more details.
