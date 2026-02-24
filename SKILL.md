# webacl — chmod for Solid Web Access Control

Manage `.acl` files from the command line or programmatically. Zero dependencies.

## CLI Quick Start

```bash
# Grant public read access to a file
npx webacl +r public ./resource.ttl

# Grant an agent read+write
npx webacl +rw https://alice.pod/card#me ./resource.ttl

# Revoke public write
npx webacl -w public ./resource.ttl

# List current ACL
npx webacl ls ./resource.ttl

# Create initial .acl with owner
npx webacl init --owner https://alice.pod/card#me ./resource.ttl
```

## Permission Modes

| Letter | ACL Mode | Meaning |
|--------|----------|---------|
| `r` | `acl:Read` | View contents (GET, HEAD) |
| `w` | `acl:Write` | Modify/delete (PUT, POST, PATCH, DELETE) |
| `a` | `acl:Append` | Add only (POST, INSERT-only PATCH) |
| `c` | `acl:Control` | Manage the .acl file itself |

## Agent Shorthands

| Shorthand | Expands to |
|-----------|-----------|
| `public` | `acl:agentClass foaf:Agent` (everyone) |
| `authenticated` | `acl:agentClass acl:AuthenticatedAgent` |
| `https://...` | `acl:agent <URI>` (specific WebID) |
| `group:https://...` | `acl:agentGroup <URI>` |

## Options

| Flag | Short | Description |
|------|-------|-------------|
| `--default` | `-d` | Also set `acl:default` for container inheritance |
| `--force` | `-f` | Overwrite existing .acl (init only) |
| `--dry-run` | `-n` | Print result without writing |
| `--quiet` | `-q` | Suppress output |
| `--owner` | | Set owner WebID (init only) |

## Library API

```js
import { readAcl, writeAcl, initAcl, parseAcl, serializeAcl,
         formatAcl, resolveMode, resolveAgent, AclDoc } from 'webacl'

// Read existing ACL
const { doc, aclPath } = await readAcl('./resource')

// Grant permissions
doc.grant(resolveAgent('public'), resolveMode('r'), './resource')

// Revoke permissions
doc.revoke(resolveAgent('public'), resolveMode('w'), './resource')

// Write back
await writeAcl('./resource', doc)

// Create new ACL
const { doc: newDoc } = await initAcl('./resource', {
  owner: 'https://alice.pod/card#me'
})

// Parse/serialize Turtle
const doc2 = parseAcl(turtleString)
const turtle = serializeAcl(doc2)

// Format for display (getfacl-style)
console.log(formatAcl(doc, './resource', './resource.acl'))
```

## Common Recipes

### Set up a public website directory

```bash
webacl init --owner https://me.pod/card#me -d ./public/
webacl +r public -d ./public/
```

### Create an append-only inbox

```bash
webacl init --owner https://me.pod/card#me -d ./inbox/
webacl +a authenticated -d ./inbox/
```

### Grant team access to shared docs

```bash
webacl init --owner https://me.pod/card#me ./docs/
webacl +rw group:https://me.pod/groups#Team ./docs/
```

### Remove all public access

```bash
webacl -rwac public ./private/secrets.ttl
```

## Specification

- [WebACL Reference](https://webacl.github.io/)
- [WAC Specification](https://solid.github.io/web-access-control-spec/)
- [ACL Ontology](https://www.w3.org/ns/auth/acl)

## License

AGPL-3.0
