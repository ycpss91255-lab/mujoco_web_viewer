ARG BASE_IMAGE=node:24-bookworm-slim
ARG TEST_TOOLS_IMAGE=test-tools:v0.43.0-rc9

FROM ${TEST_TOOLS_IMAGE} AS test-tools-stage

FROM ${BASE_IMAGE} AS sys
ARG USER_NAME=user
ARG USER_GROUP=user
ARG USER_UID=1000
ARG USER_GID=1000
RUN groupmod -n "${USER_GROUP}" -g "${USER_GID}" node \
    && usermod -l "${USER_NAME}" -u "${USER_UID}" -g "${USER_GROUP}" -d "/home/${USER_NAME}" -m node \
    && install -d -o "${USER_NAME}" -g "${USER_GROUP}" "/home/${USER_NAME}/work"
ENV HOME=/home/${USER_NAME}
WORKDIR ${HOME}/work

FROM sys AS devel-base
ARG USER_NAME=user
ARG USER_GROUP=user
WORKDIR /src
RUN chown "${USER_NAME}:${USER_GROUP}" /src
COPY --chown=${USER_NAME}:${USER_GROUP} package.json package-lock.json ./
COPY --chown=${USER_NAME}:${USER_GROUP} packages/mj-core/package.json packages/mj-core/
COPY --chown=${USER_NAME}:${USER_GROUP} apps/scene-only/package.json apps/scene-only/
USER ${USER_NAME}
RUN npm ci --no-audit --no-fund

FROM devel-base AS scene-build
COPY --chown=${USER_NAME}:${USER_GROUP} packages/mj-core packages/mj-core
COPY --chown=${USER_NAME}:${USER_GROUP} apps/scene-only apps/scene-only
COPY script/ci/prepare-dist.sh script/ci/
RUN npm run build \
    && bash script/ci/prepare-dist.sh apps/scene-only/dist /src/templates

FROM scene-build AS example-build
ARG USER_NAME=user
ARG USER_GROUP=user
COPY --chown=${USER_NAME}:${USER_GROUP} examples/embedded-site-demo examples/embedded-site-demo
RUN node node_modules/vite/bin/vite.js build examples/embedded-site-demo \
    && bash script/ci/prepare-dist.sh examples/embedded-site-demo/dist /src/example-templates

FROM sys AS server-deps
WORKDIR /server
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --workspaces=false --no-audit --no-fund

FROM sys AS runtime
ARG USER_NAME=user
ARG USER_GROUP=user
ARG ENTRYPOINT_FILE=script/entrypoint.sh
COPY --from=server-deps /server/node_modules /app/node_modules
COPY --from=scene-build --chown=${USER_NAME}:${USER_GROUP} /src/apps/scene-only/dist /app/dist
COPY --from=scene-build /src/templates /app/templates
COPY script/read-host-config.mjs /app/script/
COPY config/serve.json /app/serve.json
COPY --chmod=0755 ${ENTRYPOINT_FILE} /entrypoint.sh
COPY --chmod=0755 .base/dist/script/docker/runtime/ /usr/local/lib/base/
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
USER ${USER_NAME}
ENV NO_UPDATE_CHECK=1
EXPOSE 5174
ENTRYPOINT ["/usr/local/lib/base/entrypoint.sh"]
CMD ["sh", "-c", "exec node /app/node_modules/serve/build/main.js --config /app/serve.json --no-port-switching --listen \"$SERVE_PORT\" /app/dist"]

FROM scene-build AS devel
CMD ["npm", "run", "dev"]

FROM ${BASE_IMAGE} AS kcov-builder
ARG KCOV_VERSION=v43
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
        cmake make g++ binutils-dev libiberty-dev libcurl4-openssl-dev \
        libssl-dev libdw-dev libelf-dev zlib1g-dev python3 git ca-certificates && \
    git clone --depth 1 -b "${KCOV_VERSION}" \
        https://github.com/SimonKagstrom/kcov /tmp/kcov && \
    cmake -S /tmp/kcov -B /tmp/kcov/build -DCMAKE_INSTALL_PREFIX=/usr/local && \
    make -C /tmp/kcov/build -j4 && \
    make -C /tmp/kcov/build install && \
    apt-get clean && rm -rf /var/lib/apt/lists/* /tmp/kcov

FROM devel AS devel-test
ARG USER_NAME=user
USER root
RUN apt-get update && apt-get install -y --no-install-recommends         libcurl4 libdw1 libelf1 python3 python3-yaml git     && rm -rf /var/lib/apt/lists/*
COPY --from=test-tools-stage /opt/bats /opt/bats
COPY --from=kcov-builder /usr/local/bin/kcov /usr/local/bin/kcov
COPY script/entrypoint.sh script/read-host-config.mjs script/
COPY script/ci script/ci
COPY test test
COPY .github/workflows/main.yaml .github/workflows/main.yaml
COPY README.md Dockerfile setup.toml ./
COPY doc/README.*.md doc/
COPY examples/embedded-site-demo/README*.md examples/embedded-site-demo/
USER ${USER_NAME}
RUN npm test
RUN bash script/ci/shell-coverage.sh

FROM runtime AS runtime-test
COPY script/ci/serve-smoke.sh script/ci/runtime-tools.sh /tmp/
RUN bash /tmp/runtime-tools.sh
RUN bash /tmp/serve-smoke.sh

FROM runtime AS e2e-test
ARG USER_NAME=user
USER root
COPY --from=scene-build /src/node_modules /test-deps/node_modules
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/playwright
RUN node /test-deps/node_modules/playwright/cli.js install --with-deps chromium \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /test-deps
COPY test/e2e test/e2e
COPY test/fake-server.mjs test/
COPY test/fixtures test/fixtures
USER ${USER_NAME}
RUN VIEWER_IN_IMAGE=1 node test/e2e/scene.mjs

FROM runtime AS example
ARG USER_NAME=user
ARG USER_GROUP=user
USER root
RUN rm -rf /app/dist /app/templates
COPY --from=example-build --chown=${USER_NAME}:${USER_GROUP} /src/examples/embedded-site-demo/dist /app/dist
COPY --from=example-build /src/example-templates /app/templates
ENV VIEWER_EXAMPLE=1
EXPOSE 8080
USER ${USER_NAME}

FROM e2e-test AS example-test
ARG USER_NAME=user
ARG USER_GROUP=user
USER root
RUN rm -rf /app/dist /app/templates
COPY --from=example /app/templates /app/templates
COPY --from=example --chown=${USER_NAME}:${USER_GROUP} /app/dist /app/dist
USER ${USER_NAME}
RUN VIEWER_IN_IMAGE=1 VIEWER_EXAMPLE=1 node test/e2e/scene.mjs
