import { ACL, FOAF } from './permissions.js'

const DEFAULT_PREFIXES = new Map([
  ['acl', ACL],
  ['foaf', FOAF]
])

function compact (uri, prefixes) {
  for (const [name, ns] of prefixes) {
    if (uri.startsWith(ns)) {
      return name + ':' + uri.slice(ns.length)
    }
  }
  return '<' + uri + '>'
}

export function serializeAcl (doc) {
  const prefixes = new Map([...DEFAULT_PREFIXES, ...doc.prefixes])
  const lines = []

  for (const [name, iri] of prefixes) {
    lines.push(`@prefix ${name}: <${iri}> .`)
  }
  lines.push('')

  const auths = doc.getAuthorizations()
  for (let i = 0; i < auths.length; i++) {
    const auth = auths[i]
    const id = auth.id.startsWith('#') ? auth.id : '#' + auth.id
    lines.push(`<${id}>`)
    lines.push('    a acl:Authorization;')

    for (const agent of auth.agents) {
      const pred = 'acl:' + agent.type
      const val = compact(agent.value, prefixes)
      lines.push(`    ${pred} ${val};`)
    }

    for (const resource of auth.accessTo) {
      lines.push(`    acl:accessTo <${resource}>;`)
    }

    for (const container of auth.defaults) {
      lines.push(`    acl:default <${container}>;`)
    }

    for (const origin of auth.origins) {
      lines.push(`    acl:origin <${origin}>;`)
    }

    const modeValues = auth.modes.map(m => compact(m, prefixes))
    lines.push(`    acl:mode ${modeValues.join(', ')}.`)

    if (i < auths.length - 1) lines.push('')
  }

  return lines.join('\n') + '\n'
}
