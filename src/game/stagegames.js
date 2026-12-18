// The stage finale of every level: one mini-game themed on Microsoft business applications and
// modern work tools. The level key is only awarded once it is solved. Time spent here counts
// toward the run clock (and so the leaderboard); hints cost the normal hint penalty.
// Puzzles are fixed (seeded), so every colleague plays exactly the same challenges.
import { store } from '../core/store.js';
import * as MG from './minigames.js';

export const STAGE_GAMES = {
  1: { type: 'word', title: 'Word Hunt: Support Desk', answer: 'TEAMS', category: 'a Microsoft 365 app, where the whole office chats, meets and calls.' },
  2: { type: 'groups', title: 'Four by Four: The Finance Vault', seed: 21, groups: [
    { name: 'Santa’s reindeer', items: ['DASHER', 'DANCER', 'COMET', 'CUPID'] },
    { name: 'Documents you post', items: ['INVOICE', 'JOURNAL', 'CREDIT MEMO', 'PAYMENT'] },
    { name: 'Financial reports', items: ['BALANCE SHEET', 'CASH FLOW', 'TRIAL BALANCE', 'INCOME STATEMENT'] },
    { name: 'Dynamics 365 ___', items: ['COMMERCE', 'SALES', 'SUPPLY CHAIN', 'FIELD SERVICE'] },
  ] },
  3: { type: 'path', title: 'One-Stroke Route: Warehouse Pick', size: 5, checkpoints: 6, seed: 3,
    lead: 'Plan the picker’s route: one line through <b>every bin</b> in the warehouse, collecting orders 1 → 6 in order.' },
  4: { type: 'crossword', title: 'Mini Crossword: Power Platform', words: [
    { answer: 'AUTOMATE', clue: 'Power ___: the tool that builds Santa’s workflows' },
    { answer: 'TRIGGER', clue: 'The event that starts a flow, like “when an email arrives”' },
    { answer: 'COPILOT', clue: 'Microsoft’s AI assistant (NOVA is a Christmas one!)' },
    { answer: 'CANVAS', clue: '___ app: a Power App you design freely, like a slide' },
    { answer: 'PAGES', clue: 'Power ___: builds websites' },
    { answer: 'APPS', clue: 'Power ___: build your own business apps without code' },
  ] },
  5: { type: 'word', title: 'Word Hunt: Cloud Access', answer: 'ENTRA', category: 'Microsoft’s identity and access family (formerly Azure Active Directory).' },
  6: { type: 'groups', title: 'Four by Four: The Sales Pipeline', seed: 66, groups: [
    { name: 'Gift-wrapping kit', items: ['RIBBON', 'BOW', 'TAPE', 'TAG'] },
    { name: 'CRM records', items: ['ACCOUNT', 'CONTACT', 'LEAD', 'QUOTE'] },
    { name: 'Opportunity stages in Dynamics 365 Sales', items: ['QUALIFY', 'DEVELOP', 'PROPOSE', 'CLOSE'] },
    { name: 'Customer Insights – Journeys building blocks', items: ['JOURNEY', 'SEGMENT', 'EMAIL', 'EVENT'] },
  ] },
  7: { type: 'path', title: 'One-Stroke Route: Security Sweep', size: 6, checkpoints: 8, seed: 77,
    lead: 'Before the lift moves, security must sweep <b>every square</b> of the lobby in one patrol, through checkpoints 1 → 8 in order.' },
  8: { type: 'crossword', title: 'Mini Crossword: Business Central', words: [
    { answer: 'INVOICE', clue: 'The bill you send to a customer' },
    { answer: 'CUSTOMER', clue: 'The person or company you sell to' },
    { answer: 'VENDOR', clue: 'The company you buy from (a supplier)' },
    { answer: 'LEDGER', clue: 'General ___: where all the accounting entries end up' },
    { answer: 'ITEM', clue: 'A product you sell or keep in stock' },
    { answer: 'POST', clue: 'What you do to an invoice to make it final' },
  ] },
  9: { type: 'word', title: 'Word Hunt: The Approval', answer: 'AGENT', category: 'what you build in Copilot Studio to handle tasks for you.' },
  10: { type: 'groups', title: 'Four by Four: The Grand Finale', seed: 1010, groups: [
    { name: 'Christmas ___', items: ['TREE', 'CAROL', 'CARD', 'EVE'] },
    { name: 'Microsoft 365 apps', items: ['OUTLOOK', 'EXCEL', 'LOOP', 'PLANNER'] },
    { name: 'Power ___', items: ['APPS', 'AUTOMATE', 'BI', 'PAGES'] },
    { name: 'Azure ___', items: ['FUNCTIONS', 'ARC', 'MONITOR', 'DEVOPS'] },
  ] },
};

const LABEL = { word: 'Word Hunt', groups: 'Four by Four', path: 'One-Stroke Route', crossword: 'Mini Crossword' };
export const stageGameLabel = (n) => LABEL[STAGE_GAMES[n]?.type] || '';

// Runs level n's stage game (once). Resolves when it is solved.
export async function stageGame(game, n) {
  const def = STAGE_GAMES[n];
  if (!def || store.has(`L${n}:game`)) return true;
  const startMs = store.run.elapsedMs;
  const opts = { ...def, kicker: `Level ${n} · Final challenge to earn the key`, onHint: () => store.useHint(n) };
  const play = { word: MG.wordGame, groups: MG.groupsGame, path: MG.pathGame, crossword: MG.crosswordGame }[def.type];
  await game.puzzle(() => play(opts));
  store.run.gameSeconds = { ...(store.run.gameSeconds || {}), [n]: Math.round((store.run.elapsedMs - startMs) / 1000) };
  store.set(`L${n}:game`);
  return true;
}
