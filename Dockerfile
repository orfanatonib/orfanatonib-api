# syntax=docker/dockerfile:1

# O build roda na plataforma NATIVA do runner ($BUILDPLATFORM, x86_64 no GitHub Actions) e só o
# estágio final é linux/arm64. Rodar `npm ci`/`npm run build` dentro da emulação QEMU quebra:
# o Node arm64 morre com "qemu: uncaught target signal 4 (Illegal instruction)", exit 132
# (deploy de 25/12/2026, run 51824630883). Mesmo padrão do JuriPilot: nada de Node emulado.

# ---------- build ----------
FROM --platform=$BUILDPLATFORM node:22-alpine AS builder
WORKDIR /app

# O lock entra no build: `npm ci` instala exatamente o que foi testado.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build
RUN test -f dist/src/main.js || (echo "Erro: dist/src/main.js não encontrado após build" && exit 1)

# ---------- dependências de produção ----------
# Também na plataforma nativa, mas forçando os binários da plataforma de DESTINO: a única
# dependência nativa de produção é o `sharp`, distribuído como pacotes opcionais pré-compilados
# por plataforma (@img/sharp-linuxmusl-arm64). Sem --cpu/--libc o npm instalaria o binário x64.
# --ignore-scripts: nenhum script de instalação pode compilar/selecionar binário da plataforma
# errada aqui (ex.: msgpackr-extract); os pré-compilados arm64 já vêm nos pacotes.
FROM --platform=$BUILDPLATFORM node:22-alpine AS prod-deps
WORKDIR /app
ARG TARGETARCH

COPY package.json package-lock.json ./
RUN case "$TARGETARCH" in \
      arm64) NPM_CPU=arm64 ;; \
      amd64) NPM_CPU=x64 ;; \
      *) echo "TARGETARCH não suportado: $TARGETARCH" && exit 1 ;; \
    esac \
    && npm ci --omit=dev --ignore-scripts --os=linux --cpu="$NPM_CPU" --libc=musl \
    && npm cache clean --force

# ---------- runtime ----------
FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app

# PDF do Estúdio: o DOCX é convertido pelo LibreOffice (`soffice --headless`). As fontes são as compatíveis com
# Calibri/Arial/Times usadas nos documentos; sem elas a paginação do PDF muda.
RUN apk add --no-cache \
      libreoffice-writer \
      fontconfig \
      font-carlito \
      font-liberation \
      font-dejavu \
    && fc-cache -f

COPY package.json package-lock.json ./
# Só dependências de produção, a partir do lock, já com os binários da plataforma de destino.
COPY --from=prod-deps /app/node_modules ./node_modules

COPY --from=builder /app/dist ./dist
COPY scripts/deploy/*.cjs ./scripts/deploy/
COPY database/adoption/legacy-schema.json ./database/adoption/legacy-schema.json

# Não roda como root.
RUN chown -R node:node /app
USER node

EXPOSE 3000

# Liveness (`GET /health`): o processo responde. A readiness (`/health/ready`) é do balanceador.
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Variáveis de ambiente vêm de `docker run -e`/`--env-file` (nunca da imagem).
CMD ["node", "dist/src/main.js"]
