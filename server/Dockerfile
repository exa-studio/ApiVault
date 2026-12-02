# syntax=docker/dockerfile:1

FROM rust:1.100-slim-trixie AS builder
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
# Embedded in the binary at compile time (`sqlx::migrate!()`, `include_str!`).
COPY migrations ./migrations
COPY seeds ./seeds
COPY src ./src
# The cache mounts keep the registry and compiled dependencies between builds;
# the binary is copied out because the target mount is not part of the image.
RUN --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/app/target \
    cargo build --release --locked \
    && cp target/release/apivault-server /usr/local/bin/apivault-server

FROM debian:trixie-slim
# CA certificates are needed to fetch Google's signing keys over TLS.
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY --from=builder /usr/local/bin/apivault-server /usr/local/bin/apivault-server
USER nobody
EXPOSE 9001
# Configuration comes from the environment: DATABASE_URL, JWT_SECRET, GOOGLE_CLIENT_ID, PORT.
CMD ["apivault-server"]
