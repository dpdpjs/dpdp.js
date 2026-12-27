# Decisions

## 1. Store events, calculate the state

**Decision.** Each operation is one commit in an append-only list. The current state is calculated when it is needed.

**Why.** Section 6(10) of the Act makes the organisation prove consent, so the history is the main data. A stored state next to it could disagree with it.

**Cost.** A read loads all commits of one person. That is a small number for real people.

## 2. The server owns purposes and notice

**Decision.** The browser loads them from `/config`. It can select purposes, but not redefine them.

**Why.** The server must know which notice version is valid. A second copy in the page would soon differ.

## 3. ES modules only

**Decision.** No CommonJS build. Script-tag users get an IIFE file.

**Why.** Node.js 22.12 and later can `require()` ES modules. Two formats can load the same package twice.

## 4. No runtime dependencies

**Decision.** Published packages depend only on each other.

**Why.** The SDK runs on every page of a site. Each dependency adds size and a way to attack it.

## 5. pnpm without Turborepo

**Decision.** `pnpm -r` builds the packages in dependency order.

**Why.** Five packages build in a few seconds. A cache would add configuration and save little.

## 6. One version for all packages

**Decision.** Changesets keeps every `@dpdpjs` package on the same version.

**Why.** The browser SDK and the server share a protocol. Equal numbers show which ones fit together.

## 7. VitePress in `docs/`

**Decision.** The documentation is Markdown in `docs/`, and VitePress builds it. There is no `apps/docs`.

**Why.** The files can be read on GitHub and on the site without a copy.

## 8. TypeScript 6

**Decision.** The repository uses TypeScript 6.0.

**Why.** typescript-eslint 8.77 does not support TypeScript 7 yet.
