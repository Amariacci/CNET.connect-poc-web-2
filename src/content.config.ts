import { defineCollection } from 'astro:content';
import { z } from 'zod';
import { glob } from 'astro/loaders';

const pagine = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pagine' }),
  schema: z.object({
    title:          z.string(),
    country:        z.enum(['it', 'uk', 'ie', 'es']),
    translationKey: z.string(),
    famiglia:       z.enum(['core', 'analytics', 'ricerca', 'servizi']),
    regulated:      z.boolean(),
    deviceClass:    z.enum(['I', 'IIa', 'IIb', 'III']).optional(),
    disclaimerMDR:  z.boolean().optional(),
  }).superRefine((data, ctx) => {
    if (!data.regulated) return;

    if (data.deviceClass === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['deviceClass'],
        message:
          'Campo obbligatorio quando regulated è true (MDR Art. 7 — classificazione dispositivo).',
      });
    }

    if (data.disclaimerMDR === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['disclaimerMDR'],
        message:
          'Campo obbligatorio quando regulated è true (MDR Art. 7 — disclaimer normativo richiesto).',
      });
    } else if (data.disclaimerMDR === false) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['disclaimerMDR'],
        message:
          'Deve essere true quando regulated è true — il disclaimer MDR non può essere disattivato su un prodotto regolamentato.',
      });
    }
  }),
});

export const collections = { pagine };
