import mysql from 'mysql2/promise'
import bcrypt from 'bcryptjs'
import { config } from '../config/index.js'

// 连接池：复用数据库连接，避免每个请求都新建/销毁连接
export const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.name,
  waitForConnections: true,
  connectionLimit: config.db.connectionLimit,
  charset: 'utf8mb4',
})

const CREATE_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    username VARCHAR(64) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    nickname VARCHAR(128) NOT NULL DEFAULT '',
    role VARCHAR(16) NOT NULL DEFAULT 'user',
    status VARCHAR(16) NOT NULL DEFAULT 'active',
    created_at VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`

function defaultUsers() {
  const now = new Date().toISOString()
  return [
    {
      id: '1',
      username: 'admin',
      password: bcrypt.hashSync('123456', 10),
      nickname: '系统管理员',
      role: 'admin',
      status: 'active',
      createdAt: now,
    },
    {
      id: '2',
      username: 'demo',
      password: bcrypt.hashSync('123456', 10),
      nickname: '演示用户',
      role: 'user',
      status: 'active',
      createdAt: now,
    },
  ]
}

/** 启动时调用：建表 + 空表写入种子账号 */
export async function initDb() {
  await pool.query(CREATE_TABLE_SQL)
  const [rows] = await pool.query('SELECT COUNT(*) AS count FROM users')
  if (rows[0].count === 0) {
    await writeUsers(defaultUsers())
    console.log('[db] 已初始化 users 表并写入默认账号 admin / demo')
  }
}

// 数据库行（snake_case）→ 业务对象（camelCase），保持上层字段不变
function toUser(row) {
  return {
    id: row.id,
    username: row.username,
    password: row.password,
    nickname: row.nickname,
    role: row.role,
    status: row.status,
    createdAt: row.created_at,
  }
}

/** 读取全部用户（接口不变，改为 async） */
export async function readUsers() {
  const [rows] = await pool.query('SELECT * FROM users ORDER BY id ASC')
  return rows.map(toUser)
}

/** 全量覆盖写入（接口不变，改为 async），用事务保证原子性 */
export async function writeUsers(users) {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    await conn.query('DELETE FROM users')
    if (users.length > 0) {
      const values = users.map((u) => [
        u.id,
        u.username,
        u.password,
        u.nickname,
        u.role,
        u.status,
        u.createdAt,
      ])
      await conn.query(
        'INSERT INTO users (id, username, password, nickname, role, status, created_at) VALUES ?',
        [values]
      )
    }
    await conn.commit()
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    conn.release()
  }
}

/** 脱敏：去掉密码字段（保持同步，返回新对象） */
export function toPublicUser(user) {
  if (!user) return null
  const { password, ...rest } = user
  return rest
}
