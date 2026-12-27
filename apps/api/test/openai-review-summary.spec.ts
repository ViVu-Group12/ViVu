import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { OpenAiReviewSummaryModel } from '../src/review-summary/openai-review-summary.model.js';

const original = process.env;
const model = new OpenAiReviewSummaryModel();
beforeEach(() => {
  process.env = {
    ...original,
    OPENAI_API_KEY: 'test-only',
    VIVU_REVIEW_SUMMARY_MODEL: 'summary-model',
  };
});
afterEach(() => {
  process.env = original;
  jest.restoreAllMocks();
});

test('requests strict structured output without storage and checks paraphrases separately', async () => {
  const call = jest.spyOn(globalThis, 'fetch');
  for (const payload of [{ overview: [] }, { claim0: false }]) {
    call.mockResolvedValueOnce(
      Response.json({
        status: 'completed',
        output: [
          { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(payload) }] },
        ],
      }),
    );
  }
  await expect(model.generate([{ id: 'one', content: 'Good food.' }])).resolves.toEqual({
    overview: [],
  });
  expect(JSON.parse(String(call.mock.calls[0][1]?.body))).toMatchObject({
    model: 'summary-model',
    store: false,
    text: { format: { type: 'json_schema', strict: true } },
  });
  await expect(
    model.supports([
      {
        text: 'Test',
        sourceReferences: [],
        polarity: 'MIXED',
        aspect: 'OTHER',
        sourceReviewIds: [],
      },
    ]),
  ).resolves.toEqual([false]);
  expect(call.mock.calls.map(([, options]) => options?.redirect)).toEqual(['error', 'error']);
});

test.each([401, 429, 500])('sanitizes upstream HTTP %i', async (status) => {
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(Response.json({ message: 'sensitive' }, { status }));
  await expect(model.generate([])).rejects.toMatchObject({
    reason: 'http',
    status,
    message: 'Summary provider unavailable.',
  });
});

test('fails closed on incomplete output and missing credentials', async () => {
  const call = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(Response.json({ status: 'incomplete' }));
  await expect(model.generate([])).rejects.toMatchObject({ reason: 'incomplete' });
  delete process.env.OPENAI_API_KEY;
  await expect(model.generate([])).rejects.toMatchObject({ reason: 'configuration' });
  expect(call).toHaveBeenCalledTimes(1);
});

test.each([0, 2])('refuses sentence numbers outside the supplied review (%i)', async (first) => {
  const text = JSON.stringify({
    overview: [{ evidence: [{ reviewId: 'R1', first, last: first }] }],
  });
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(
    Response.json({
      status: 'completed',
      output: [{ type: 'message', content: [{ type: 'output_text', text }] }],
    }),
  );
  await expect(model.generate([{ id: 'real', content: 'Good food.' }])).rejects.toMatchObject({
    reason: 'incomplete',
  });
});
