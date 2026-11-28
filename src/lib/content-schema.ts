import { z } from 'zod'
import { SECTION_IDS } from './sections'

export const slugSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Must be a lowercase kebab-case slug')

export const formulaSourceSchema = z.object({
  title: z.string().trim().min(1, 'Source title must be non-empty'),
  url: z.string().url('Source URL must be a valid URL'),
})

export const mcqQuestionSchema = z.object({
  type: z.literal('mcq'),
  prompt: z.string().trim().min(1, 'Question prompt must be non-empty'),
  options: z.tuple([
    z.string().trim().min(1, 'Option 1 must be non-empty'),
    z.string().trim().min(1, 'Option 2 must be non-empty'),
    z.string().trim().min(1, 'Option 3 must be non-empty'),
    z.string().trim().min(1, 'Option 4 must be non-empty'),
  ]),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().trim().min(1).optional(),
})

export const numericQuestionSchema = z.object({
  type: z.literal('numeric'),
  prompt: z.string().trim().min(1, 'Question prompt must be non-empty'),
  answer: z.number().finite('Numeric answer must be a finite number'),
  tolerance: z.number().nonnegative('Tolerance must be >= 0').finite(),
  explanation: z.string().trim().min(1, 'Numeric question explanation is required'),
})

export const quizQuestionSchema = z.discriminatedUnion('type', [
  mcqQuestionSchema,
  numericQuestionSchema,
])

export const quizSchema = z
  .array(quizQuestionSchema)
  .length(3, 'Quiz must contain exactly 3 questions')
  .superRefine((questions, ctx) => {
    const mcqCount = questions.filter((q) => q.type === 'mcq').length
    const numericCount = questions.filter((q) => q.type === 'numeric').length

    if (mcqCount !== 2 || numericCount !== 1) {
      ctx.addIssue({
        code: 'custom',
        message: `Quiz must have exactly 2 multiple-choice ('mcq') and 1 numeric ('numeric') question (got ${mcqCount} mcq, ${numericCount} numeric)`,
      })
    }
  })

export const formulaFrontmatterSchema = z.object({
  id: slugSchema,
  title: z.string().trim().min(1, 'Title must be non-empty'),
  section: z.enum(SECTION_IDS),
  order: z.number().int().min(1, 'Order must be an integer >= 1'),
  prerequisites: z.array(slugSchema),
  difficulty: z.number().int().min(1).max(3),
  estMinutes: z.number().int().min(1, 'estMinutes must be an integer >= 1'),
  sources: z.array(formulaSourceSchema).min(1, 'At least one source is required'),
  quiz: quizSchema,
})

export type FormulaSource = z.infer<typeof formulaSourceSchema>
export type McqQuizQuestion = z.infer<typeof mcqQuestionSchema>
export type NumericQuizQuestion = z.infer<typeof numericQuestionSchema>
export type FormulaQuizQuestion = z.infer<typeof quizQuestionSchema>
export type FormulaFrontmatter = z.infer<typeof formulaFrontmatterSchema>
