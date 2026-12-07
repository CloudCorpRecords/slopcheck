# slopcheck

**One in five package names an AI suggests does not exist.** Attackers register the hallucinated names and wait for an agent to install them — that is slopsquatting. slopcheck is the ten-second gate before any install: it asks the npm registry whether the package exists, when it was first published, how many maintainers it has, whether it is deprecated, how much it is actually downloaded, and whether its name sits within edit distance of a package you probably meant.

Zero dependencies. Built for humans and for the agents doing the installing.

```bash
npx -y @reneturcios/slopcheck <package>
```

## Quickstart

```bash
# check one package (or several)
npx -y @reneturcios/slopcheck expres react some-new-mcp-tool

# JSON verdicts for agents and CI gates
npx -y @reneturcios/slopcheck lodahs --json
```

Example output:

```
slopcheck: expres -> DO NOT INSTALL
  latest 1.0.0, first published 2026-11-01, 1 maintainer(s), 12 downloads last week
  warn  [very-new] First published 36 day(s) ago. New is not bad, but new plus an AI suggestion is exactly the slopsquat profile; read the source before installing.
  ERROR [typosquat-distance] The name is edit distance 1 from the popular package "express". If you meant express, install that instead. ...
```

Exit codes make it scriptable: `0` = ok or caution, `1` = at least one do-not-install verdict, `2` = usage error.

## What it checks

- **Existence.** A 404 from the registry is the hallucination signal itself, and it is an error verdict, not a shrug.
- **Age.** First-published under 30 days ago gets flagged; slopsquats are registered to catch a trend, so they are always young.
- **Typosquat distance.** Levenshtein distance 1 from a popular package is an error, distance 2 a warning. The popular list is a short, readable constant in the source.
- **Deprecation.** A deprecated latest version is an error; the message quotes npm's own deprecation text.
- **Adoption and maintainers.** Under 100 downloads last week, or a single maintainer on a young package, are warnings — the profile most abandoned and most imitated packages share.
- **Repository presence.** No source link means no source to read.

slopcheck reads registry metadata only; it never installs anything. Pair it with [mcp-token-audit](https://www.npmjs.com/package/@reneturcios/mcp-token-audit) (what a server costs you in context) and [lockfile-explain](https://www.npmjs.com/package/@reneturcios/lockfile-explain) (what a lockfile actually contains).

## License

MIT © Rene Turcios
