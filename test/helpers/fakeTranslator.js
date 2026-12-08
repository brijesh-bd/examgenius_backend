// Test helper: a translator that always produces a valid translation (same
// options, numbers and symbols; Devanagari text for Hindi). Paper tests use it
// because a paper can only be published with both languages.
export const fakeTranslator = {
  model: 'fake-translator',
  async translate({ questions, to, mode = 'full' }) {
    return questions.map((q) => ({
      block: {
        question: mode === 'explanation' ? q.question : to === 'hi' ? `हिंदी: ${q.question}` : String(q.question).replace(/^हिंदी: /, ''),
        options: [...q.options],
        explanation: to === 'hi' ? `व्याख्या: ${q.explanation}` : q.explanation,
        steps: q.steps ?? [],
        concept: q.concept ?? null,
        tip: q.tip ?? null,
        wrongReasons: q.wrongReasons ?? null,
      },
    }));
  },
};
