FROM node:26.13.1-slim AS base
WORKDIR /app
RUN npm i -g bun

# --------------------
# Install dependencies
# --------------------
FROM base AS deps
COPY package.json bun.lockb ./
RUN bun install --frozen-lockfile

# --------------------
# Build app
# --------------------
FROM deps AS build
ARG PUBLIC_STRAPI_URL
ENV PUBLIC_STRAPI_URL=${PUBLIC_STRAPI_URL}
ARG PUBLIC_VAPID_PUBLIC_KEY
ENV PUBLIC_VAPID_PUBLIC_KEY=${PUBLIC_VAPID_PUBLIC_KEY}
ARG PUBLIC_ENVIRONMENT
ENV PUBLIC_ENVIRONMENT=${PUBLIC_ENVIRONMENT}
ARG PUBLIC_DECORATIVE_LIGHTS=false
ENV PUBLIC_DECORATIVE_LIGHTS=${PUBLIC_DECORATIVE_LIGHTS}

COPY . .
RUN ASTRO_TARGET=node bun run build

# --------------------
# Runtime
# --------------------
FROM base AS runtime
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./

ENV HOST=0.0.0.0
ENV PORT=4321
EXPOSE ${PORT}

ENTRYPOINT ["node", "./dist/server/entry.mjs"]
