import app from './app.js'
import { config } from './config/index.js'

app.listen(config.port, () => {
  console.log(`\n  🚀 后端服务已启动: http://localhost:${config.port}`)
  console.log(`  📄 接口文档: POST /api/auth/login  (admin / 123456, demo / 123456)\n`)
})
