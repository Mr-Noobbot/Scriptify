
import 'dotenv/config'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serve } from '@hono/node-server'
import agent from './routes/agent.routes.ts'
import automation from './routes/automation.routes.ts'
const app = new Hono()

// CORS configuration
app.use(
  '/api/*',
  cors({
    origin: 'http://localhost:5173',
    allowMethods: ['GET', 'POST', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  })
)

// Script generation routes
app.route('/api/agents', agent)

// Automation routes
app.route('/api/automation', automation)

// Root endpoint
app.get('/', (c) => {
  return c.json({
    success: true,
    message: 'AI Shorts Agent API is running!',
  })
})

// API health check
app.get('/api/status', (c) => {
  return c.json({
    success: true,
    status: 'active',
    message: 'API is working correctly!',
  })
})

// Start server
const port = Number(process.env.PORT) || 3000

serve({
  fetch: app.fetch,
  port,
})

console.log(`Server is running on port ${port}`)
