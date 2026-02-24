import { AclDoc } from './acl-doc.js'
import { ACL, FOAF, RDF_TYPE } from './permissions.js'
import { ParseError } from './errors.js'

function tokenize (input) {
  const tokens = []
  let pos = 0
  const len = input.length

  while (pos < len) {
    // Skip whitespace
    if (/\s/.test(input[pos])) { pos++; continue }

    // Comment: # to end of line (but not <#...>)
    if (input[pos] === '#' && (pos === 0 || input[pos - 1] !== '<')) {
      while (pos < len && input[pos] !== '\n') pos++
      continue
    }

    // @prefix
    if (input.startsWith('@prefix', pos)) {
      pos += 7
      while (pos < len && /\s/.test(input[pos])) pos++
      let name = ''
      while (pos < len && input[pos] !== ':') name += input[pos++]
      pos++ // skip :
      while (pos < len && /\s/.test(input[pos])) pos++
      if (input[pos] !== '<') throw new ParseError('Expected < after @prefix', pos)
      pos++
      let iri = ''
      while (pos < len && input[pos] !== '>') iri += input[pos++]
      pos++ // skip >
      while (pos < len && /\s/.test(input[pos])) pos++
      if (input[pos] === '.') pos++
      tokens.push({ type: 'PREFIX', name, iri })
      continue
    }

    // IRI: <...>
    if (input[pos] === '<') {
      pos++
      let iri = ''
      while (pos < len && input[pos] !== '>') iri += input[pos++]
      if (pos >= len) throw new ParseError('Unterminated IRI', pos)
      pos++
      tokens.push({ type: 'IRI', value: iri })
      continue
    }

    // Punctuation
    if (input[pos] === '.') { tokens.push({ type: 'DOT' }); pos++; continue }
    if (input[pos] === ';') { tokens.push({ type: 'SEMI' }); pos++; continue }
    if (input[pos] === ',') { tokens.push({ type: 'COMMA' }); pos++; continue }

    // 'a' keyword
    if (input[pos] === 'a' && (pos + 1 >= len || /[\s;,.<]/.test(input[pos + 1]))) {
      tokens.push({ type: 'A' })
      pos++
      continue
    }

    // Prefixed name: prefix:local
    const rest = input.slice(pos)
    const m = rest.match(/^([a-zA-Z_][\w-]*)?:([\w-]*)/)
    if (m) {
      tokens.push({ type: 'PNAME', prefix: m[1] || '', local: m[2] })
      pos += m[0].length
      continue
    }

    throw new ParseError(`Unexpected character '${input[pos]}'`, pos)
  }

  return tokens
}

function buildTriples (tokens) {
  const prefixes = new Map()
  const triples = []

  // Collect prefixes
  const stmtTokens = []
  for (const tok of tokens) {
    if (tok.type === 'PREFIX') {
      prefixes.set(tok.name, tok.iri)
    } else {
      stmtTokens.push(tok)
    }
  }

  function expand (tok) {
    if (tok.type === 'IRI') return tok.value
    if (tok.type === 'A') return RDF_TYPE
    if (tok.type === 'PNAME') {
      const ns = prefixes.get(tok.prefix)
      if (!ns) throw new ParseError(`Unknown prefix '${tok.prefix}'`)
      return ns + tok.local
    }
    throw new ParseError(`Expected IRI or prefixed name, got ${tok.type}`)
  }

  let i = 0
  while (i < stmtTokens.length) {
    // Subject
    const subj = expand(stmtTokens[i++])

    // Predicate-object pairs
    while (i < stmtTokens.length) {
      const predTok = stmtTokens[i]
      if (!predTok || predTok.type === 'DOT') { i++; break }

      const pred = expand(stmtTokens[i++])

      // Object list (comma-separated)
      while (i < stmtTokens.length) {
        const obj = expand(stmtTokens[i++])
        triples.push({ subject: subj, predicate: pred, object: obj })

        if (i < stmtTokens.length && stmtTokens[i].type === 'COMMA') {
          i++ // skip comma, next is another object
        } else {
          break
        }
      }

      // After object list: ; (new predicate), . (end subject), or end
      if (i < stmtTokens.length && stmtTokens[i].type === 'SEMI') {
        i++
        // Handle trailing semicolon before dot
        if (i < stmtTokens.length && stmtTokens[i].type === 'DOT') {
          i++
          break
        }
      } else if (i < stmtTokens.length && stmtTokens[i].type === 'DOT') {
        i++
        break
      } else {
        break
      }
    }
  }

  return { prefixes, triples }
}

export function parseAcl (turtle) {
  if (!turtle || !turtle.trim()) {
    return new AclDoc([], new Map([
      ['acl', ACL],
      ['foaf', FOAF]
    ]))
  }

  const tokens = tokenize(turtle)
  const { prefixes, triples } = buildTriples(tokens)

  // Group triples by subject
  const groups = new Map()
  for (const t of triples) {
    if (!groups.has(t.subject)) groups.set(t.subject, [])
    groups.get(t.subject).push(t)
  }

  const authorizations = []
  for (const [subject, stmts] of groups) {
    const isAuth = stmts.some(s =>
      s.predicate === RDF_TYPE && s.object === ACL + 'Authorization'
    )
    if (!isAuth) continue

    const auth = {
      id: subject.startsWith('#') ? subject : '#' + subject.split('#').pop(),
      agents: [],
      modes: [],
      accessTo: [],
      defaults: [],
      origins: []
    }

    for (const { predicate, object } of stmts) {
      if (predicate === RDF_TYPE) continue
      if (predicate === ACL + 'agent') {
        auth.agents.push({ type: 'agent', value: object })
      } else if (predicate === ACL + 'agentClass') {
        auth.agents.push({ type: 'agentClass', value: object })
      } else if (predicate === ACL + 'agentGroup') {
        auth.agents.push({ type: 'agentGroup', value: object })
      } else if (predicate === ACL + 'mode') {
        auth.modes.push(object)
      } else if (predicate === ACL + 'accessTo') {
        auth.accessTo.push(object)
      } else if (predicate === ACL + 'default') {
        auth.defaults.push(object)
      } else if (predicate === ACL + 'origin') {
        auth.origins.push(object)
      }
    }

    authorizations.push(auth)
  }

  return new AclDoc(authorizations, prefixes)
}
