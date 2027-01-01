# Tan Arin’s portfolio

The site uses the Next.js 16 Pages Router, React 19, Turbopack, and Tailwind CSS 4. Use Node.js 26 with its bundled npm. The project pins the development release in `.nvmrc` and selects the same major for Vercel in `package.json`.

## Local development

```sh
nvm install
npm ci
npm run dev
```

Open the [illustrated portfolio](http://localhost:3000), [Hold the Line](http://localhost:3000/play), or the [résumé reader](http://localhost:3000/resume). In a new shell, run `nvm use` from this directory.

## Checks and production builds

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

Run lint separately from the production build. The test suite uses Node’s built-in test runner.

## Editing the site

`pages/index.js` arranges the homepage sections from `components/`. The [shadcn aliases](https://ui.shadcn.com/docs/components-json#aliasesui) in `components.json` point to `components/ui/` and `lib/utils.ts`. Tailwind scans the pages and components listed in `styles/globals.css`, which is imported by `pages/_app.js`.

The résumé viewer loads its worker locally. Keep `pdfjs-dist` at the version required by `react-pdf` so that the viewer and worker agree.

## NotesBot audio

At [NotesBot](http://localhost:3000/#notesbot), choose **Play sample**, enable **Simulate fan**, then switch between **Original** and **Enhanced**. The [audio guide](audio/README.md) covers recording, level matching, WAV downloads and rebuilding the Rust processor.

The first microphone recording downloads the Moonshine model. Transcription runs in a browser worker using the local ONNX WebAssembly runtime. Keep `onnxruntime-web` aligned with `@huggingface/transformers` when updating it. The browser worker does not need native CUDA libraries, so npm skips the Node runtime’s optional download.
