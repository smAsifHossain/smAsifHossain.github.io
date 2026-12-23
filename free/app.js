import { creator, postId, postUrl, profileUrl, offers } from './campaign.js';

const wizard = document.querySelector('#access');
const step = document.querySelector('#step');
const steps = [...document.querySelector('#steps').children];
const clock = document.querySelector('#clock-readout');
const back = document.querySelector('#back');
const offerGrid = document.querySelector('#offers');
const storageLabel = document.querySelector('#storage-label');
const storageKey = `offer-desk:ultra:${postId}`;
const minuteMs = 60 * 1000;
const legacyWindowMs = 24 * 60 * minuteMs;
const arrow = '<span class="arrow" aria-hidden="true">→</span>';
const external = '<span class="external" aria-hidden="true"></span>';
let advanceTimer;
let draft = '';
let leftForProfile = false;

function randomWindow(minHours = 12) {
  const minMinutes = minHours * 60;
  const maxMinutes = 36 * 60;
  return (minMinutes + Math.floor(Math.random() * (maxMinutes - minMinutes + 1))) * minuteMs;
}

function fresh() {
  const startedAt = Date.now();
  return {
    startedAt,
    expiresAt: startedAt + randomWindow(),
    stage: 1,
    verified: false,
    visited: false,
    unlocked: false,
    opened: [],
  };
}

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey));
    if (data && Number.isFinite(data.startedAt) && [1, 2, 3].includes(data.stage)
        && typeof data.verified === 'boolean' && typeof data.visited === 'boolean'
        && typeof data.unlocked === 'boolean' && Array.isArray(data.opened)) {
      if (!Number.isFinite(data.expiresAt)) {
        const legacyExpiry = data.startedAt + legacyWindowMs;
        // Keep expired sessions expired and preserve time for visitors already in the flow.
        data.expiresAt = legacyExpiry > Date.now() ? data.startedAt + randomWindow(24) : legacyExpiry;
      }
      return data;
    }
  } catch {
    // A browser without local storage can still complete the session.
  }
  return fresh();
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    storageLabel.textContent = 'Progress saved for this tab';
  }
}

let state = load();

function remaining() {
  return Math.max(0, state.expiresAt - Date.now());
}

function validate(raw) {
  let candidate = raw.replace(/[\u200B-\u200D\u2060\uFEFF]/g, '').trim();
  if (!candidate) return { text: '' };
  if (/%2f/i.test(candidate)) {
    try { candidate = decodeURIComponent(candidate); } catch { /* Keep the visible link. */ }
  }
  if (/^\d{5,25}$/.test(candidate)) {
    return candidate === postId
      ? { valid: true, text: 'Post found.' }
      : { text: 'This is a different post. Copy the link from the post above.' };
  }

  const urls = candidate.match(/(?:https?:\/\/[^\s<>"'`]+|(?<![\w./@-])(?:(?:www|mobile|m)\.)?(?:x\.com|twitter\.com)\/[^\s<>"'`]+)/gi) ?? [];
  let foundOtherPost = false;
  for (const item of urls) {
    const cleaned = item.replace(/[.,);\]}!?]+$/, '');
    const url = URL.parse(/^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`);
    if (!url || !/^(?:(?:www|mobile|m)\.)?(?:x\.com|twitter\.com)$/i.test(url.hostname)
        || url.username || url.password || url.port) continue;
    const match = url.pathname.match(/^\/(?:[\w]{1,15}|i\/web)\/status\/(\d{5,25})(?:\/(?:photo|video)\/\d+)?\/?$/i);
    if (match?.[1] === postId) return { valid: true, text: 'Post found.' };
    if (match) foundOtherPost = true;
  }
  return {
    text: foundOtherPost
      ? 'This is a different post. Copy the link from the post above.'
      : 'Paste the full X or Twitter post link. Short links and profile links need the original post URL.',
  };
}

function currentStatus() {
  const expired = remaining() <= 0;
  return {
    expired,
    canOpenOffers: state.unlocked && !expired,
    currentStep: expired ? 1 : state.stage,
  };
}

function renderSteps() {
  const { expired, currentStep } = currentStatus();
  const marks = [state.verified, state.unlocked, state.opened.length > 0];
  for (const [index, label] of steps.entries()) {
    const current = !expired && currentStep === index + 1;
    label.classList.toggle('current', current);
    label.classList.toggle('done', !expired && marks[index]);
    if (current) label.setAttribute('aria-current', 'step');
    else label.removeAttribute('aria-current');
  }
  const complete = expired ? 0 : marks.filter(Boolean).length;
  document.querySelector('#steps').setAttribute('aria-label', `${complete} of 3 steps complete`);
}

function renderOffers() {
  const { canOpenOffers } = currentStatus();
  offerGrid.innerHTML = offers.map((offer) => {
    const action = canOpenOffers
      ? `<a class="card-action" href="${offer.url}" target="_blank" rel="noopener" data-offer="${offer.id}" aria-label="${offer.action}: ${offer.name}">${offer.action} ${external}</a>`
      : `<button class="card-action" type="button" data-locked aria-label="Unlock ${offer.name}"><span class="lock" aria-hidden="true"></span> Unlock access</button>`;
    return `
      <article class="offer-card">
        <div class="card-cover ${offer.id}">
          <span class="term">${offer.term}</span>
          <span class="glyph glyph-${offer.id}" aria-hidden="true"></span>
        </div>
        <div class="card-text">
          <h3>${offer.name}</h3>
          <p>${offer.summary}</p>
          ${action}
        </div>
      </article>`;
  }).join('');
}

function gateView() {
  return `
    <h2 id="step-title" tabindex="-1">Paste the post link</h2>
    <p class="description">Open <a href="${postUrl}" target="_blank" rel="noopener">the post on X</a>, tap Share, then Copy link.</p>
    <form class="form" id="post-form" novalidate>
      <label for="post">Post link</label>
      <div class="field">
        <input id="post" name="post" type="text" inputmode="url" maxlength="2048" placeholder="x.com/${creator}/status/…" autocomplete="off" spellcheck="false" aria-describedby="feedback">
        <button type="button" class="small" id="paste">Paste</button>
      </div>
      <p id="feedback" class="feedback" role="status"></p>
      <button type="submit" class="primary" id="continue" disabled>Continue ${arrow}</button>
    </form>`;
}

function creatorView() {
  return `
    <h2 id="step-title" tabindex="-1">Visit the creator on X</h2>
    <p class="description">Open @${creator}’s profile, then come back to see the programs. Following is optional.</p>
    <div class="follow-actions">
      <a class="primary" href="${profileUrl}" target="_blank" rel="noopener" data-profile>Open @${creator} on X ${external}</a>
      <button type="button" class="quiet" id="go-offers"${state.visited || state.unlocked ? '' : ' hidden'}>Continue to programs ${arrow}</button>
    </div>`;
}

function unlockedView() {
  return `
    <h2 id="step-title" tabindex="-1">Choose a program</h2>
    <p class="description">Each link takes you to the official provider page.</p>
    <div class="row-list">
      ${offers.map((offer) => `
        <a class="row" href="${offer.url}" target="_blank" rel="noopener" data-offer="${offer.id}">
          <span class="glyph glyph-${offer.id}" aria-hidden="true"></span>
          <span><strong>${offer.name}</strong><small>${offer.provider} · ${offer.type}</small></span>
          <span data-visit-marker>${state.opened.includes(offer.id) ? 'Opened' : 'Open'} ${external}</span>
        </a>`).join('')}
    </div>`;
}

function expiredView() {
  return `
    <h2 id="step-title" tabindex="-1">Your session ended</h2>
    <p class="description">Start a new session to go through the steps again.</p>
    <button type="button" class="primary" id="restart">Start again ${arrow}</button>`;
}

function showFeedback(text, status) {
  const feedback = document.querySelector('#feedback');
  const input = document.querySelector('#post');
  feedback.textContent = text;
  feedback.className = `feedback ${status}`;
  if (status === 'invalid') input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

function checkLink(quiet = false) {
  const result = validate(draft);
  document.querySelector('#continue').disabled = !result.valid;
  showFeedback(quiet && !result.valid ? '' : result.text, result.valid ? 'valid' : result.text && !quiet ? 'invalid' : '');
  return result.valid;
}

function render(focus = false) {
  const { expired, currentStep } = currentStatus();
  renderSteps();
  renderOffers();
  back.hidden = expired || currentStep === 1;
  step.innerHTML = expired ? expiredView() : [gateView, creatorView, unlockedView][currentStep - 1]();
  const input = document.querySelector('#post');
  if (input) {
    input.value = draft || (state.verified ? postUrl : '');
    draft = input.value;
    checkLink(true);
  }
  if (focus) step.querySelector('h2')?.focus({ preventScroll: true });
}

function go(stage) {
  if (remaining() <= 0) return;
  clearTimeout(advanceTimer);
  state.stage = stage;
  save();
  render(true);
}

function verify() {
  if (state.stage !== 1 || !checkLink()) return;
  state.verified = true;
  go(2);
}

function unlock() {
  if (!state.verified || !state.visited || state.stage !== 2 || remaining() <= 0) return;
  state.unlocked = true;
  leftForProfile = false;
  go(3);
}

function updateClock() {
  const time = Math.ceil(remaining() / 1000);
  const parts = [Math.floor(time / 3600), Math.floor(time / 60) % 60, time % 60];
  clock.textContent = parts.map((value) => String(value).padStart(2, '0')).join(':');
  if (!time && !document.querySelector('#restart')) {
    clearTimeout(advanceTimer);
    render(wizard.contains(document.activeElement));
  }
}

async function pasteLink() {
  const input = document.querySelector('#post');
  try {
    const text = await navigator.clipboard.readText();
    if (input !== document.querySelector('#post')) return;
    input.value = text.trim().slice(0, 2048);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    if (!input.value) showFeedback('Your clipboard is empty. Copy the post link first.', '');
  } catch {
    if (input !== document.querySelector('#post')) return;
    showFeedback('Use your keyboard or the input menu to paste the link.', '');
  }
  input.focus();
}

step.addEventListener('input', (event) => {
  if (event.target.id !== 'post') return;
  clearTimeout(advanceTimer);
  draft = event.target.value;
  if (checkLink()) advanceTimer = setTimeout(verify, 700);
});

step.addEventListener('submit', (event) => {
  if (event.target.id !== 'post-form') return;
  event.preventDefault();
  verify();
});

back.addEventListener('click', () => go(state.stage - 1));

document.addEventListener('visibilitychange', () => {
  if (state.stage !== 2 || !state.visited) return;
  if (document.hidden) leftForProfile = true;
  else if (leftForProfile) unlock();
});

document.addEventListener('click', (event) => {
  const target = event.target.closest('button, a');
  if (!target) return;

  if (target.id === 'paste') {
    pasteLink();
  } else if (target.id === 'go-offers') {
    unlock();
  } else if (target.id === 'restart') {
    state = fresh();
    draft = '';
    leftForProfile = false;
    save();
    render(true);
    updateClock();
  } else if (target.hasAttribute('data-locked')) {
    wizard.scrollIntoView({ block: 'start' });
    (document.querySelector('#post') ?? document.querySelector('#step-title'))?.focus({ preventScroll: true });
  } else if (target.hasAttribute('data-profile')) {
    if (remaining() <= 0) {
      event.preventDefault();
      updateClock();
      return;
    }
    state.visited = true;
    save();
    document.querySelector('#go-offers').hidden = false;
  } else if (target.dataset.offer) {
    if (!currentStatus().canOpenOffers) {
      event.preventDefault();
      updateClock();
      return;
    }
    const id = target.dataset.offer;
    if (!state.opened.includes(id)) {
      state.opened.push(id);
      save();
      renderSteps();
      const marker = document.querySelector(`.row[data-offer="${id}"] [data-visit-marker]`);
      if (marker) marker.innerHTML = `Opened ${external}`;
    }
  }
});

const creatorLink = document.querySelector('#footer-creator');
creatorLink.textContent = `@${creator} on X`;
creatorLink.href = profileUrl;
save();
render();
updateClock();
setInterval(updateClock, 1000);
