# Trama | Agenda Cultural

- **Código-fonte:** [GitHub do Trama](https://github.com/brucalisto/agenda-cultural-inimigos-do-fim).
- **Vercel:** [Prévia visual pública](https://trama-cultural.vercel.app/agenda), sem conexão com o banco novo.


.

This project was built with [Lovable](https://lovable.dev).

**Public installation before the Trama rebrand**: https://agenda-cultural-inimigos-do-fim.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/6ba64a7a-feb6-49eb-9730-6efec2ee9436).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Vercel brand preview

Use the Vercel Nitro preset with `VERCEL=1` and build with `TRAMA_DESIGN_PREVIEW=1 bun run build`. The visual preview does not connect to a database, accept writes, or expose admin/webhook endpoints. Do not use it for account or integrations testing. Production backend and secret configuration are separate.

## Identidade visual

[Arquivos da marca e guia de cores](assets/identidade-visual/README.md).
