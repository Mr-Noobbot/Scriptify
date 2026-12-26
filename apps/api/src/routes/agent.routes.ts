import { Hono } from 'hono'
import OpenAI from 'openai'
import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

const agent = new Hono()

const openai = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: 'https://api.groq.com/openai/v1',
})

// Check agent routes
agent.get('/', (c) => {
  return c.json({
    success: true,
    message: 'Agent routes are working!',
  })
})

// Create agent
agent.post('/create', async (c) => {
  const body = await c.req.json()

  if (typeof body.topic !== 'string' || !body.topic.trim()) {
    return c.json({
      success: false,
      message: 'Topic is required!',
    }, 400)
  }

  return c.json({
    success: true,
    message: 'Agent created successfully!',
    data: body,
  })
})

// Generate five AI scripts and save them
agent.post('/generate', async (c) => {
  try {
    const body = await c.req.json()

    const {
      topic,
      category,
      tone,
      duration,
      language,
      platform,
      context,
      referenceUrl,
      referenceInstructions,
      preferences,
    } = body

    if (typeof topic !== 'string' || !topic.trim()) {
      return c.json({
        success: false,
        message: 'Topic is required!',
      }, 400)
    }

    const prompt = `
Create FIVE distinct, high-quality short-form video content packages based on the user's topic.

TOPIC: ${topic}
NICHE: ${category || 'General'}
TONE: ${tone || 'Engaging'}
DURATION: ${duration || '60 seconds'}
LANGUAGE: ${language || 'English'}
PLATFORM: ${platform || 'YouTube Shorts'}

ADDITIONAL CONTEXT:
${context || 'No additional context provided.'}

REFERENCE VIDEO URL:
${referenceUrl || 'Not provided'}

REFERENCE INSTRUCTIONS:
${referenceInstructions || 'Not provided.'}

CREATOR PREFERENCES:
Include: ${preferences?.instructions || 'No specific preferences.'}
Avoid: ${preferences?.avoid || 'Nothing specified.'}
Future direction: ${preferences?.futureDirection || 'Not specified.'}

REQUIREMENTS:
- Return exactly FIVE scripts with genuinely different angles, hooks, story structures, and titles.
- Do not produce five rewrites of the same script.
- Start every script with a powerful hook.
- Build curiosity and maintain audience retention.
- Make storytelling natural and suitable for voice-over.
- Match the requested duration, language, platform, and tone.
- Avoid unnecessary filler and generic introductions.
- Do not invent facts, statistics, events, or quotes.
- Give every script its own compelling title, description, and relevant hashtags.
- Return valid JSON only. Do not use Markdown fences.
- The reference URL is context only. Do not claim to have watched or analyzed it; follow the written reference instructions.

Return this exact JSON structure:
{
  "scripts": [
    {
      "title": "Video title",
      "script": "Complete voice-over script",
      "description": "Video description",
      "hashtags": "#hashtag1 #hashtag2 #hashtag3"
    }
  ]
}

Return exactly five objects in the scripts array.
`

    const response = await openai.responses.create({
      model: 'openai/gpt-oss-120b',
      instructions: `
You are Scriptify, an expert video scriptwriter and content strategist.

Create original, engaging scripts for YouTube Shorts, Instagram Reels,
TikTok, and other short-form platforms.

Prioritize strong storytelling, hooks, audience retention,
accuracy, and natural voice-over narration.

Follow the requested output structure exactly.
`,
      input: prompt,
      max_output_tokens: 6500,
    })

    const output = response.output_text

    if (!output) {
      return c.json({
        success: false,
        message: 'AI did not return a response.',
      }, 502)
    }

    const cleanedOutput = output
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/, '')
      .trim()

    const generated = JSON.parse(cleanedOutput)

    if (
      !Array.isArray(generated.scripts) ||
      generated.scripts.length !== 5
    ) {
      return c.json({
        success: false,
        message: 'AI did not return exactly five scripts. Please try again.',
      }, 502)
    }

    const createdAt = new Date().toISOString()

    const newScripts = generated.scripts.map((item: any) => {
      if (
        typeof item.title !== 'string' ||
        !item.title.trim() ||
        typeof item.script !== 'string' ||
        !item.script.trim()
      ) {
        throw new Error('AI returned an incomplete script.')
      }

      return {
        id: randomUUID(),
        topic: topic.trim(),
        category: category || 'General',
        tone: tone || 'Engaging',
        duration: duration || '60 seconds',
        language: language || 'English',
        platform: platform || 'YouTube Shorts',
        title: item.title,
        script: item.script,
        description:
          typeof item.description === 'string'
            ? item.description
            : '',
        hashtags:
          typeof item.hashtags === 'string'
            ? item.hashtags
            : Array.isArray(item.hashtags)
              ? item.hashtags.join(' ')
              : '',
        createdAt,
      }
    })

    // Save scripts in the same JSON store used by automation.routes.ts
    const dataDirectory = path.resolve(process.cwd(), 'data')
    const scriptsFile = path.join(dataDirectory, 'scripts.json')

    await fs.mkdir(dataDirectory, { recursive: true })

    let existing: any[] = []

    try {
      const content = await fs.readFile(scriptsFile, 'utf-8')
      const parsed = JSON.parse(content)

      existing = Array.isArray(parsed) ? parsed : []
    } catch (error: any) {
      if (error.code !== 'ENOENT') {
        throw error
      }
    }

    await fs.writeFile(
      scriptsFile,
      JSON.stringify([...newScripts, ...existing], null, 2),
      'utf-8'
    )

    return c.json({
      success: true,
      message: 'Five scripts generated and saved successfully!',
      data: {
        topic: topic.trim(),
        scripts: newScripts,
      },
    })

  } catch (error) {
    console.error('Script generation error:', error)

    return c.json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : 'Failed to generate scripts. Please try again.',
    }, 500)
  }
})

export default agent