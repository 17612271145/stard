import express from 'express'
import cors from 'cors'
import { config } from './config/index.js'
import authRoutes from './routes/auth.js'
import userRoutes from './routes/user.js'
import { AppError, fail } from './utils/response.js'

const app = express()

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || config.corsOrigins.includes(origin)) {
        return callback(null, true)
      }
      return callback(new Error('不允许跨域访问'))
    },
    credentials: true,
  })
)
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.get('/api/health', (_req, res) => {
  res.json({ code: 0, message: 'ok', data: { status: 'up', time: new Date().toISOString() } })
})

app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)

// 404
app.use('/api', (_req, res) => {
  fail(res, '接口不存在', 404, 404)
})

// 统一错误处理
app.use((err, _req, res, _next) => {
  if (err instanceof AppError) {
    return fail(res, err.message, err.statusCode, err.code)
  }
  if (err.message === '不允许跨域访问') {
    return fail(res, err.message, 403, 403)
  }
  console.error('[server error]', err)
  return fail(res, '服务器内部错误', 500, 500)
})

export default app
