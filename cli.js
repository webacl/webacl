#!/usr/bin/env node

import { parseArgs } from 'node:util'
import { readAcl, writeAcl, initAcl, resolveAclPath, relativeBase } from './lib/fs-backend.js'
import { resolveMode, resolveAgent } from './lib/permissions.js'
import { serializeAcl } from './lib/turtle-serializer.js'
import { formatAcl } from './lib/format.js'
import { WebAclError, UsageError } from './lib/errors.js'

const VERSION = '0.0.1'

const USAGE = `webacl — chmod for Solid Web Access Control

Usage:
  webacl +<modes> <agent> <resource>    Grant permissions
  webacl -<modes> <agent> <resource>    Revoke permissions
  webacl ls <resource>                  Show current ACL
  webacl init <resource>                Create initial .acl

Modes:
  r = Read    w = Write    a = Append    c = Control

Agents:
  public          Everyone (no authentication required)
  authenticated   Any authenticated user
  https://...     Specific WebID
  group:https://  Agent group URI

Options:
  --owner <webid>   Set owner for init command
  --default, -d     Also set acl:default (for containers)
  --force, -f       Overwrite existing .acl (for init)
  --dry-run, -n     Show what would change without writing
  --quiet, -q       Suppress non-error output
  --help, -h        Show this help
  --version, -v     Show version

Examples:
  webacl +r public ./blog/post.ttl
  webacl +rw https://alice.pod/card#me ./private/notes.ttl
  webacl -w public ./data/
  webacl ls ./blog/post.ttl
  webacl init --owner https://alice.pod/card#me ./blog/`

function parseCommand (argv) {
  // Extract chmod-like token (+rw, -r, etc.) before parseArgs sees it
  let chmodToken = null
  let cleanArgv = argv

  if (argv.length > 0 && /^[+][rwac]+$/.test(argv[0])) {
    chmodToken = argv[0]
    cleanArgv = argv.slice(1)
  } else if (argv.length > 0 && /^[rwac]+$/.test(argv[0].replace(/^-/, ''))) {
    // Could be -rw — but parseArgs will eat it as flags. Handle manually.
    const first = argv[0]
    if (first.startsWith('-') && /^-[rwac]+$/.test(first)) {
      chmodToken = first
      cleanArgv = argv.slice(1)
    }
  }

  let values, positionals
  try {
    const result = parseArgs({
      args: cleanArgv,
      options: {
        help: { type: 'boolean', short: 'h' },
        version: { type: 'boolean', short: 'v' },
        owner: { type: 'string' },
        force: { type: 'boolean', short: 'f' },
        default: { type: 'boolean', short: 'd' },
        quiet: { type: 'boolean', short: 'q' },
        'dry-run': { type: 'boolean', short: 'n' }
      },
      allowPositionals: true,
      strict: false
    })
    values = result.values
    positionals = result.positionals
  } catch {
    throw new UsageError('Invalid arguments. Use --help for usage.')
  }

  if (values.help) return { type: 'help' }
  if (values.version) return { type: 'version' }

  const opts = {
    isDefault: values.default || false,
    force: values.force || false,
    quiet: values.quiet || false,
    dryRun: values['dry-run'] || false,
    owner: values.owner || null
  }

  // Grant or revoke
  if (chmodToken) {
    const op = chmodToken[0]
    const letters = chmodToken.slice(1)

    if (positionals.length < 2) {
      throw new UsageError(`Usage: webacl ${chmodToken} <agent> <resource>`)
    }

    const agent = resolveAgent(positionals[0])
    const modes = resolveMode(letters)
    const resource = positionals[1]

    return {
      type: op === '+' ? 'grant' : 'revoke',
      agent,
      modes,
      resource,
      ...opts
    }
  }

  // Subcommands
  const sub = positionals[0]
  if (!sub) throw new UsageError('No command given. Use --help for usage.')

  if (sub === 'ls') {
    if (!positionals[1]) throw new UsageError('Usage: webacl ls <resource>')
    return { type: 'ls', resource: positionals[1], ...opts }
  }

  if (sub === 'init') {
    if (!positionals[1]) throw new UsageError('Usage: webacl init <resource>')
    return { type: 'init', resource: positionals[1], ...opts }
  }

  throw new UsageError(`Unknown command: '${sub}'. Use --help for usage.`)
}

async function execute (cmd) {
  switch (cmd.type) {
    case 'grant': {
      let doc, aclPath
      try {
        const result = await readAcl(cmd.resource)
        doc = result.doc
        aclPath = result.aclPath
      } catch (err) {
        if (err.name === 'AclNotFoundError') {
          // Auto-create the .acl file
          const result = await initAcl(cmd.resource)
          doc = result.doc
          aclPath = result.aclPath
        } else {
          throw err
        }
      }
      const resource = relativeBase(cmd.resource)
      doc.grant(cmd.agent, cmd.modes, resource, { isDefault: cmd.isDefault })
      if (cmd.dryRun) {
        process.stdout.write(serializeAcl(doc))
      } else {
        await writeAcl(cmd.resource, doc)
        if (!cmd.quiet) {
          process.stdout.write(formatAcl(doc, cmd.resource, aclPath) + '\n')
        }
      }
      break
    }

    case 'revoke': {
      const { doc, aclPath } = await readAcl(cmd.resource)
      const resource = relativeBase(cmd.resource)
      doc.revoke(cmd.agent, cmd.modes, resource)
      if (cmd.dryRun) {
        process.stdout.write(serializeAcl(doc))
      } else {
        await writeAcl(cmd.resource, doc)
        if (!cmd.quiet) {
          process.stdout.write(formatAcl(doc, cmd.resource, aclPath) + '\n')
        }
      }
      break
    }

    case 'ls': {
      const { doc, aclPath } = await readAcl(cmd.resource)
      process.stdout.write(formatAcl(doc, cmd.resource, aclPath) + '\n')
      break
    }

    case 'init': {
      const { doc, aclPath } = await initAcl(cmd.resource, {
        owner: cmd.owner,
        force: cmd.force,
        isDefault: cmd.isDefault
      })
      if (!cmd.quiet) {
        process.stdout.write(`Created ${aclPath}\n`)
        if (cmd.owner) {
          process.stdout.write(formatAcl(doc, cmd.resource, aclPath) + '\n')
        }
      }
      break
    }

    case 'help':
      process.stdout.write(USAGE + '\n')
      break

    case 'version':
      process.stdout.write(`webacl ${VERSION}\n`)
      break
  }
}

async function main () {
  try {
    const cmd = parseCommand(process.argv.slice(2))
    await execute(cmd)
  } catch (err) {
    if (err instanceof WebAclError) {
      process.stderr.write(`webacl: ${err.message}\n`)
      process.exitCode = err.exitCode
      return
    }
    process.stderr.write(`webacl: ${err.message}\n`)
    process.exitCode = 127
  }
}

main()
