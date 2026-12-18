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
    { answer: 'AUTOMATE', clue: 'Power ___, the tool behind Santa’s flows' },
    { answer: 'TRIGGER', clue: 'The event that starts every cloud flow' },
    { answer: 'CONNECTOR', clue: 'Links a flow to Outlook, Teams or SharePoint' },
    { answer: 'DATAVERSE', clue: 'The Power Platform’s built-in database' },
    { answer: 'CANVAS', clue: 'App type you design freely, screen by screen' },
    { answer: 'COPILOT', clue: 'Your AI assistant across Microsoft 365' },
    { answer: 'PAGES', clue: 'Power ___ builds secure external websites' },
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
    { answer: 'LEDGER', clue: 'General ___, where every posting lands' },
    { answer: 'INVOICE', clue: 'Document you post to bill a customer' },
    { answer: 'VENDOR', clue: 'Who you buy from' },
    { answer: 'CUSTOMER', clue: 'Who you sell to' },
    { answer: 'JOURNAL', clue: 'Where you enter lines before posting them' },
    { answer: 'DIMENSION', clue: 'Tag such as Department or Project, for analysis' },
    { answer: 'EXTENSION', clue: 'How AL code is shipped to Business Central' },
    { answer: 'ITEM', clue: 'Card for every product you stock' },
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
