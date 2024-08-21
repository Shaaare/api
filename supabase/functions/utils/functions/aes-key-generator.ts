import * as crypto from 'node:crypto'

const key = crypto.randomBytes(32).toString('hex')
console.log('Key:', key)

const aad = crypto.randomBytes(16).toString('hex')
console.log('AAD:', aad)