import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import bcrypt from 'bcryptjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.resolve(__dirname, '../data')
const dataFile = path.join(dataDir, 'users.json')

const defaultUsers = [
  {
    id: '1',
    username: 'admin',
    password: bcrypt.hashSync('123456', 10),
    nickname: '系统管理员',
    role: 'admin',
    status: 'active',
    createdAt: new Date().toISOString(),
  },
  {
    id: '2',
    username: 'demo',
    password: bcrypt.hashSync('123456', 10),
    nickname: '演示用户',
    role: 'user',
    status: 'active',
    createdAt: new Date().toISOString(),
  },
]

function ensureFile() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true })
  }
  if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, JSON.stringify(defaultUsers, null, 2), 'utf8')
  }
}

export function readUsers() {
  ensureFile()
  return JSON.parse(fs.readFileSync(dataFile, 'utf8'))
}

export function writeUsers(users) {
  ensureFile()
  fs.writeFileSync(dataFile, JSON.stringify(users, null, 2), 'utf8')
}

export function toPublicUser(user) {
  if (!user) return null
  const { password, ...rest } = user
  return rest
}
