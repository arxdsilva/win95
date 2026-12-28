# Release Version Rule

Every release changes the version in `package.json` **and** `package-lock.json`, in the same commit. The `vX.Y.Z` tag goes on that commit.

**Full release steps:** `PUBLISHING.md`

| Do | Don't |
|---|---|
| Bump with `npm version <patch\|minor\|major> -m "release v%s"`, which updates both files, commits and tags | Edit `version` by hand in only one file |
| Add the `CHANGELOG.md` entry for the new version before bumping | Create a tag before the version bump is committed |

If `package.json` was already edited by hand, sync the lockfile without committing or tagging, then commit both files:

```sh
npm version X.Y.Z --no-git-tag-version --allow-same-version
```

## Check before tagging

All three values must be the same, and must match the tag without its `v`:

```sh
node -p 'const l = require("./package-lock.json"); [require("./package.json").version, l.version, l.packages[""].version].join(" ")'
```

The publish workflow compares only the tag and `package.json`, so it does not catch an outdated lockfile.

Pushing a `v*` tag publishes to both stores. Never create or push one unless the user asks for it.
