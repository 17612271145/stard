import app from './app.js'
import { config } from './config/index.js'
import { initDb } from './utils/store.js'

// 先初始化数据库（建表 + 种子数据），失败则不启动服务
try {
  await initDb()
  app.listen(config.port, () => {
    console.log(`\n  🚀 后端服务已启动: http://localhost:${config.port}`)
    console.log(`  📄 接口文档: POST /api/auth/login  (admin / 123456, demo / 123456)\n`)
  })
} catch (err) {
  const detail = err.message || err.code || String(err)
  console.error(`[db] 数据库初始化失败，服务未启动: ${detail}`)
  console.error(`[db] 请检查 .env 中的 DB_HOST/DB_PORT/DB_USER/DB_PASSWORD，并确认 MySQL 已启动`)
  process.exit(1)
}
