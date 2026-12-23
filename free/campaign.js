export const creator = '_smasif';
export const postId = '2135620709627920508';
export const profileUrl = `https://x.com/${creator}`;
export const postUrl = `${profileUrl}/status/${postId}`;

export const offers = [
  {
    id: 'claude',
    provider: 'Anthropic',
    name: 'Claude Ultra',
    term: '6 months',
    summary: 'Claude for Open Source supports eligible maintainers and contributors.',
    type: 'Open-source program',
    action: 'Open application',
    url: 'https://claude.com/contact-sales/claude-for-oss',
  },
  {
    id: 'codex',
    provider: 'OpenAI',
    name: 'ChatGPT Pro',
    term: '6 months',
    summary: 'ChatGPT Pro with Codex for selected maintainers of active open-source projects.',
    type: 'Open-source program',
    action: 'Open application',
    url: 'https://openai.com/form/codex-for-oss/',
  },
  {
    id: 'gemini',
    provider: 'Google',
    name: 'Gemini for students',
    term: 'Check availability',
    summary: 'See current student availability and free options in your region.',
    type: 'Student program',
    action: 'Check availability',
    url: 'https://gemini.google/students/',
  },
];
