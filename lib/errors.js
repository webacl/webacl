export class WebAclError extends Error {
  constructor (message, exitCode) {
    super(message)
    this.name = 'WebAclError'
    this.exitCode = exitCode
  }
}

export class UsageError extends WebAclError {
  constructor (message) {
    super(message, 1)
    this.name = 'UsageError'
  }
}

export class AclNotFoundError extends WebAclError {
  constructor (resourcePath, aclPath) {
    super(`No ACL file found for '${resourcePath}' (expected '${aclPath}')`, 2)
    this.name = 'AclNotFoundError'
    this.resourcePath = resourcePath
    this.aclPath = aclPath
  }
}

export class AclExistsError extends WebAclError {
  constructor (resourcePath, aclPath) {
    super(`ACL already exists at '${aclPath}' (use --force to overwrite)`, 3)
    this.name = 'AclExistsError'
    this.resourcePath = resourcePath
    this.aclPath = aclPath
  }
}

export class ParseError extends WebAclError {
  constructor (message, position) {
    super('Parse error: ' + message + (position != null ? ` at position ${position}` : ''), 4)
    this.name = 'ParseError'
    this.position = position
  }
}
