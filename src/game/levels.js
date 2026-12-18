// The ten levels: objectives, hints, dialogue, interactions, puzzles and completion moments.
// All story content, numbers, invoices, customers and codes are fictional.
import * as THREE from 'three';
import gsap from 'gsap';
import { store } from '../core/store.js';
import { audio } from '../core/audio.js';
import { EMPLOYEES } from '../config/employees.js';
import { KEY_DEFS } from '../world/effects.js';
import { SCREENS } from '../world/textures.js';
import * as P from './puzzles.js';
import { stageGame } from './stagegames.js';

const has = (f) => store.has(f);
const cnt = (p) => store.count(p);
const done = (n) => has(`levelDone:${n}`);

// Dialogue line helper (role can be overridden for Shilpa's two listed roles)
export const L = (id, text, role) => ({ npc: id, name: EMPLOYEES[id]?.name ?? 'NOVA', role: role ?? EMPLOYEES[id]?.roles[0] ?? 'Christmas Copilot', text });
export const NOVA = (text) => ({ npc: 'nova', name: 'NOVA', role: 'The Christmas Copilot', text });

export const LEVELS = [
  {
    n: 1, title: 'The Christmas Support Ticket', office: '903', start: [0, 8.6, 0],
    steps: (A) => [
      { text: 'Speak with Jilna at reception', done: has('L1:talk'), target: A.jilna?.pos },
      { text: `Find three clues around reception (${cnt('L1:clue:')}/3)`, done: cnt('L1:clue:') >= 3, target: !has('L1:clue:ornament') ? A.ornament?.pos : !has('L1:clue:gift') ? A.seatGift?.pos : A.poster?.pos },
      { text: 'Find the hidden envelope', done: has('L1:envelope'), target: A.recDrawer?.pos },
      { text: 'Resolve ticket XMAS-001 on the reception computer', done: has('L1:ticket'), target: A.recComputer?.pos },
    ],
    hints: ['Walk with W A S D and look with the mouse. Jilna is behind the reception desk; face her and press E.', 'Clues: a golden ornament on the Christmas tree, a present beside the seating area, and a framed poster on the right-hand wall. The envelope is in a drawer at the front of the reception desk.', 'Ticket answers: Category “Christmas Magic Services”, Root cause “North Star switch turned OFF”, then restart the lights RED → GREEN → GOLD.'],
  },
  {
    n: 2, title: 'The Dynamics 365 Finance Vault', office: '903', start: [-9.6, 7, Math.PI / 2],
    steps: (A) => [
      { text: 'Talk to Altaf, Head of Delivery', done: has('L2:altaf'), target: A.altaf?.pos },
      { text: 'Talk to Sohail about the missing budget', done: has('L2:sohail'), target: A.sohail?.pos },
      { text: "Reconcile Santa's budget on Sohail's ledger", done: has('L2:reconciled'), target: A.ledger?.pos },
      { text: "Find the vault combination clue on Altaf's desk", done: has('L2:sticky'), target: A.altafDesk?.pos },
      { text: 'Unlock the digital finance vault', done: has('L2:vault'), target: A.vault?.pos },
    ],
    hints: ['Altaf and Sohail are in the Operations Room, just through the door on the left of reception.', 'Opening budget minus the posted invoices should equal the bank balance. The difference is the missing invoice: 120,000 − 70,000 = 50,000, but the bank shows 46,000.', 'The missing invoice is AED 4,000 (Sleigh insurance). Altaf’s sticky note says the go-live date is 24/12, so the vault code is 2412.'],
  },
  {
    n: 3, title: 'The Supply Chain Christmas Crisis', office: '903', start: [-15.2, 2.2, Math.PI / 2],
    steps: (A) => [
      { text: 'Talk to Zeshan about the warehouse', done: has('L3:zeshan'), target: A.zeshan?.pos },
      { text: "Borrow Daniel's WMS scanner", done: has('L3:scanner'), target: A.daniel?.pos },
      { text: 'Scan and sort presents at the warehouse simulation', done: has('L3:sorted'), target: A.warehouse?.pos },
    ],
    hints: ['The miniature warehouse is the big table in the middle of the Operations Room.', 'Click a present once to scan it. Click it again to select it, then click the dock that matches its label.', 'Docks: Teddy bear and Story books go to DXB; Toy train and Paint set to LHR; Game console and Football to BOM; Yo-yo and Keyboard to NPL.'],
  },
  {
    n: 4, title: 'The Power Platform Meltdown', office: '903', start: [-12.5, -1.4, Math.PI / 4],
    steps: (A) => [
      { text: 'Talk to Arslan at the automation dashboard', done: has('L4:arslan'), target: A.arslan?.pos },
      { text: 'Repair the Christmas flow with Tanver', done: has('L4:flow'), target: A.tanver?.pos },
      { text: "Fix Santa's e-Invoice with Supriya", done: has('L4:einv'), target: A.supriya?.pos },
      { text: 'Clean up the CRM with Muteeb, Shilpa P and Henna', done: has('L4:crm'), target: A.muteeb?.pos },
      { text: 'Activate the Christmas automation dashboard', done: has('L4:dash'), target: A.dashboard?.pos },
    ],
    hints: ['Arslan is near the big red dashboard on the back wall of the Operations Room. Tanver, Supriya, Muteeb and Shilpa sit along the row of desks in front of it.', 'Flow: rotate tiles until a glowing line runs from ⚡ to 🎄. Invoice: the TRN is too short, 31 February does not exist, and UAE VAT is 5%, not 15%.', 'CRM: late deliveries → route optimisation; forgotten follow-ups → automated reminders; duplicates → duplicate detection; paper leave forms → self-service leave app.'],
  },
  {
    n: 5, title: 'The Azure Christmas Cloud', office: '903', start: [9.6, 3, -Math.PI / 2],
    steps: (A) => [
      { text: 'Talk to Swetha, Cloud Specialist', done: has('L5:swetha'), target: A.swetha?.pos },
      { text: `Find three glowing cloud fragments (${cnt('L5:frag:')}/3)`, done: cnt('L5:frag:') >= 3, target: !has('L5:frag:1') ? A.fragDrawer?.pos : !has('L5:frag:2') ? A.frag2?.pos : A.frag3?.pos },
      { text: "Help Shilpa N (HR) confirm who's who", done: has('L5:hr'), target: A.shilpaHR?.pos },
      { text: 'Reconnect the network route with Mubeen', done: has('L5:net'), target: A.mubeen?.pos },
    ],
    hints: ['Fragments: one in a filing-cabinet drawer by the back wall, one beside the tall plant in the corner, and one on top of the tall cabinet near the windows.', 'Colleague roles are shown on the name labels above everyone’s heads. You met them earlier.', 'Fastest route: North Pole → Arctic Edge → Frost Gateway → Aurora Hub → Desert Edge → Dubai Office (60 ms).'],
  },
  {
    n: 6, title: 'Close the Christmas Deal', office: '903', start: [19, -1.2, Math.PI / 2 + 0.3],
    steps: (A) => [
      { text: 'Talk to Clay about Santa’s deal', done: has('L6:clay'), target: A.clay?.pos },
      { text: `Find three missing campaign assets (${cnt('L6:asset:')}/3)`, done: cnt('L6:asset:') >= 3, target: !has('L6:asset:1') ? A.asset1?.pos : !has('L6:asset:2') ? A.asset2?.pos : A.asset3?.pos },
      { text: 'Assemble the campaign poster with Angel', done: has('L6:poster'), target: A.angel?.pos },
      { text: "Collect Santa's proposal from Fazil", done: has('L6:proposal'), target: A.fazil?.pos },
      { text: "Get Tasneem's partnership approval", done: has('L6:signature'), target: A.tasneem?.pos },
      { text: 'Move the deal to Closed Won with Fafroune', done: has('L6:won'), target: A.fafroune?.pos },
    ],
    hints: ['Assets: one on the glass meeting-room table, one by the windows on the right, one on the floor near the small tree in the far-left corner.', 'Poster: use “Show tile numbers” and arrange tiles 1–9 from top-left to bottom-right.', 'Pipeline answers: deliver on time worldwide → the poster → Fazil’s proposal → value-based offer with clear scope → Tasneem’s approval.'],
  },
  {
    n: 7, title: 'The Entra ID Elevator', office: '903', start: [0, -1.4, 0],
    steps: (A) => [
      { text: 'Speak with NOVA beside the lifts', done: has('L7:nova'), target: A.liftPanel?.pos },
      { text: `Find four hidden symbols in the lobby (${cnt('L7:sym:')}/4)`, done: cnt('L7:sym:') >= 4, target: A.symbols?.find((s) => !has('L7:sym:' + s.id))?.pos },
      { text: 'Verify your identity at the lift panel', done: has('L7:id'), target: A.liftPanel?.pos },
      { text: 'Enter the lift and select Floor 2', done: has('L7:floor'), target: A.liftCar?.panel },
    ],
    hints: ['Symbols glow faintly: check the left wall, the right wall near the floor, high up on the back wall, and the wall behind you by the door.', 'The panel asks for the symbol numbers in the order ❄ 🔔 ★ 🎄. Jilna’s visitor badge is your “something you have”.', 'The code is 3412. Then tap the badge and run the face scan.'],
  },
  {
    n: 8, title: 'The Business Central Christmas Rescue', office: '207', start: [0, 10.5, 0],
    steps: (A) => [
      { text: 'Talk to Sairam, Head of Delivery for Business Central', done: has('L8:sairam'), target: A.sairam?.pos },
      { text: `Find three missing sales order documents (${cnt('L8:doc:')}/3)`, done: cnt('L8:doc:') >= 3, target: A.orderDocs?.find((d) => !has('L8:doc:' + d.id))?.pos },
      { text: 'Match orders to presents with Akhil', done: has('L8:orders'), target: A.akhil?.pos },
      { text: 'Resolve the inventory discrepancy with Zakir', done: has('L8:stock'), target: A.zakir?.pos },
      { text: 'Restore the Business Central dashboard with Jawad', done: has('L8:dash'), target: A.jawad?.pos },
    ],
    hints: ['The Business Central team sits on the left side of Office 207.', 'Documents: one in the far-left corner by the plant, one on the low table in the collaboration area, one in the entrance by the sofa.', 'Orders need 45 + 50 + 40 = 135 dolls, but only 120 are on hand, so transfer 15.'],
  },
  {
    n: 9, title: 'The HR and Legal Approval', office: '207', start: [3.5, 0.8, -Math.PI / 2],
    steps: (A) => [
      { text: 'Talk to Claire, Head of Delivery for HR ISV', done: has('L9:claire'), target: A.claire?.pos },
      { text: `Locate two hidden HR documents (${cnt('L9:hrdoc:')}/2)`, done: cnt('L9:hrdoc:') >= 2, target: A.hrDocs?.find((d) => !has('L9:hrdoc:' + d.id))?.pos },
      { text: "Recalculate an elf's leave balance with Mir", done: has('L9:leave'), target: A.mir?.pos },
      { text: 'Review the treasure agreement clauses with Umair', done: has('L9:clauses'), target: A.umair?.pos },
      { text: 'Complete the approval workflow with Claire', done: has('L9:approval'), target: A.claire?.pos },
      { text: 'Enter the secret code at the bookshelf', done: has('L9:code'), target: A.shelf?.pos },
    ],
    hints: ['HR documents: one in the far-right corner by the windows, one on the floor just outside the glass Legal room.', 'Leave: 30 + 2 − 12 − 5 = 15 days. Clauses: keep the scope, acceptance and change-request clauses only.', 'Approval order: You → Claire → Mir → Umair → Santa. Secret code: Part A 25 + Part B 12 = 2512.'],
  },
  {
    n: 10, title: 'The Legendary BEMEA Christmas Treasure', office: '207', start: [0, -6.6, 0],
    steps: (A) => [
      { text: 'Enter the secret Christmas chamber', done: has('L10:enter'), target: A.chamberEntry },
      { text: 'Place the nine keys on the golden pedestals', done: has('L10:insert'), target: A.slotsCenter },
      { text: 'Solve the final challenge at the treasure chest', done: has('L10:final'), target: A.chest?.pos },
    ],
    hints: ['Walk through the opened bookshelf into the chamber.', 'Place keys in the order you earned them: Golden, Silver, Emerald, Sapphire, Crystal, Ruby, Diamond, Platinum, Royal.', 'Final answers: XMAS-001, 2412, and Floor 2.'],
  },
];

export const levelDef = (n) => LEVELS[n - 1];

// ============================================================================ interactions
export function registerLevelInteractions(game) {
  const A = game.A;
  const lv = () => store.run.level;
  const isL = (n) => lv() === n && !done(n);
  const I = (def) => game.addInteract(def);

  // ---------- hidden presents (always available)
  A.presents?.forEach((p) => {
    if (store.run.presents.includes(p.id)) { p.mesh.visible = false; return; }
    I({ id: 'present:' + p.id, pos: p.pos, radius: 1.8, label: () => (p.mesh.visible ? 'Pick up the hidden present' : null), onUse: () => {
      if (store.addPresent(p.id)) { p.mesh.visible = false; audio.play('present'); game.bursts.emit(p.pos, 80, { speed: 2 }); game.toast(`🎁 Hidden present found! (${store.run.presents.length}/10) +100`); }
    } });
  });

  // ---------- NPC conversations (every employee: level dialogue + unique ambient line)
  const ambient = {
    jilna: 'If anyone asks, the visitor parking is full, the coffee machine is festive, and Santa is not on the guest list. Yet.',
    altaf: 'Every go-live is easier with a cutover plan. Even Christmas.',
    sohail: 'Debits on the left, cookies on the right. That is the North Pole chart of accounts.',
    zeshan: 'A present in the wrong bin is just an expensive surprise.',
    daniel: 'Scan it, stage it, ship it. The WMS way.',
    tanver: 'I logged the bug as “works on Santa’s machine”.',
    supriya: 'Even Santa needs a valid e-Invoice! UAE rules apply at the North Pole too.',
    muteeb: 'Santa’s pipeline is the only pipeline that closes in a single night. And it runs on Power Platform.',
    shilpaP: 'A Power App for the reindeer roster, a flow for the cookie approvals. Christmas, low-code.',
    shilpaN: 'HR reminder: the Christmas party is mandatory fun. Ugly jumpers optional.',
    henna: 'Sales, Customer Insights, Customer Service, Field Service: Santa uses all four, and still asks me for a demo.',
    arslan: 'Finance and supply chain finally agree. It must be Christmas.',
    swetha: 'The North Pole cloud is experiencing unexpected consumption!',
    mubeen: 'Somebody set the reindeer VMs to “always on”. All of them.',
    clay: 'Santa’s biggest deal of the year is stuck in the pipeline. Let’s close it before midnight!',
    fafroune: 'Forecast: 100% chance of Christmas cheer, weighted.',
    angel: 'Every great campaign needs a hero image. Ours has a tree.',
    tasneem: 'The best partnerships make everyone’s Christmas better.',
    fazil: 'A proposal without clear deliverables is just a wish list.',
    claire: 'Good HR processes are like good gifts: well wrapped and on time.',
    sairam: 'Who posted these Christmas orders without checking inventory?',
    akhil: 'Sales order, shipment, invoice. Ho, ho, posted.',
    mir: 'Payroll for elves is harder than it sounds. So many tiny hats.',
    zakir: 'If the stock count is wrong, the sleigh is wrong.',
    jawad: 'Refresh the dashboard and the magic follows.',
    umair: 'Before opening the treasure, has anyone reviewed the terms and conditions?',
  };
  // Lines for after a character's own level is solved, so nobody keeps reporting a fixed problem
  const after = {
    jilna: [1, 'Ticket XMAS-001: resolved. Best support ticket of the year, and it came with a key!'],
    swetha: [5, 'Consumption is back under budget. The North Pole cloud can finally relax.'],
    mubeen: [5, 'Network route restored. The reindeer VMs are on a schedule now. Mostly.'],
    clay: [6, 'Closed Won before midnight! Best Christmas present a Business Development Manager could ask for.'],
    fafroune: [6, 'Santa’s deal is Closed Won. Forecast accuracy: 100%. Christmas cheer: off the charts.'],
    sairam: [8, 'Orders posted, stock reconciled. Business Central is officially in holiday mode.'],
    zakir: [8, 'Stock count matches. The sleigh is loaded correctly. Ho ho ho!'],
  };
  const partyLine = 'You found the treasure! See you at the BEMEA Christmas party. Check the leaderboard!';
  for (const npc of game.npcs) {
    const id = npc.record.id;
    I({ id: 'npc:' + id + ':' + npc.slot, pos: () => npc.group.position.clone().setY(1.4), radius: 2.6, npc: true,
      label: () => `Speak with ${npc.record.name}`,
      onUse: async () => {
        const handled = await (talkHandlers[id]?.(npc) ?? false);
        if (handled) return;
        const line = store.run?.completed ? partyLine : (after[id] && has('levelDone:' + after[id][0])) ? after[id][1] : (ambient[id] || 'Merry Christmas!');
        await game.talk([L(id, line, npc.roleText)]);
      } });
  }

  // ---------- story handlers by employee
  const talkHandlers = {
    // ===== LEVEL 1
    jilna: async () => {
      if (!isL(1)) return false;
      if (!has('L1:talk')) {
        await game.talk([
          L('jilna', 'Welcome to Office 903! Oh, I am so glad you are here. The lights keep flickering and this ticket just appeared on my screen.'),
          L('jilna', 'Ticket XMAS-001. Priority: CRITICAL. Issue: Christmas Magic Not Responding. I did not log it. Did you?'),
          L('jilna', 'Every good ticket needs evidence. Look for three clues around reception: the tree, the seating area and the walls. There is also an envelope I was told to keep safe, in the front drawer of my desk.'),
          L('jilna', 'And take this visitor badge. You will need it to get around the building later.'),
        ]);
        store.set('L1:talk'); store.addItem({ id: 'badge', name: 'Visitor badge', icon: '🪪', level: 1, desc: 'Issued by Jilna at reception. Something you have.' });
        game.toast('🪪 Received: Visitor badge');
        return true;
      }
      const missing = 3 - cnt('L1:clue:');
      await game.talk([L('jilna', missing ? `Still ${missing} clue${missing > 1 ? 's' : ''} to find. Try the tree, the seating area and the walls.` : has('L1:envelope') ? 'You have everything. Use my computer to resolve the ticket.' : 'Great work on the clues! Now check my desk drawer for the envelope.')]);
      return true;
    },
    // ===== LEVEL 2
    altaf: async () => {
      if (!isL(2)) return false;
      await game.talk([
        L('altaf', 'This isn’t a Christmas emergency. It’s a production deployment!'),
        L('altaf', 'Santa’s Christmas budget has vanished from the ledger. Sohail is on the reconciliation. And the vault? I set the code myself. I always write the go-live date on a sticky note on my desk. Old habits.'),
      ]);
      store.set('L2:altaf'); return true;
    },
    sohail: async () => {
      if (!isL(2)) return false;
      await game.talk([
        L('sohail', 'Santa’s budget doesn’t reconcile. Someone has been ordering too many presents!'),
        L('sohail', 'Open my ledger on this screen and find the invoice that never got posted. Then we can lock the numbers.'),
      ]);
      store.set('L2:sohail'); return true;
    },
    // ===== LEVEL 3
    zeshan: async () => {
      if (!isL(3)) return false;
      await game.talk([
        L('zeshan', 'Santa’s warehouse has misplaced hundreds of presents. Well, eight on this model, but you get the idea.'),
        L('zeshan', 'Every present has a destination label. If it sits at the wrong dock, it misses the sleigh. Daniel has the scanner.'),
      ]);
      store.set('L3:zeshan'); return true;
    },
    daniel: async () => {
      if (!isL(3)) return false;
      if (!has('L3:zeshan')) { await game.talk([L('daniel', 'Zeshan is coordinating the warehouse recovery. Talk to Zeshan first, then come back for the scanner.')]); return true; }
      await game.talk([
        L('daniel', 'WMS rule number one: never trust a location you haven’t scanned.'),
        L('daniel', 'Here, take my handheld scanner. Scan each present at the warehouse table, then stage it at the right dock.'),
      ]);
      store.set('L3:scanner'); store.addItem({ id: 'scanner', name: 'WMS scanner', icon: '📟', level: 3, desc: 'Daniel’s handheld warehouse scanner.' });
      game.toast('📟 Received: WMS scanner'); return true;
    },
    // ===== LEVEL 4
    arslan: async () => {
      if (!isL(4)) return false;
      if (has('L4:flow') && has('L4:einv') && has('L4:crm')) { await l4Dashboard(); return true; }
      await game.talk([
        L('arslan', 'Every automation in Santa’s operation stopped at the same moment. Classic.'),
        L('arslan', 'Help Tanver fix the flow, Supriya fix the invoice, and Muteeb and Shilpa clean up the CRM. Then come back and we will switch this dashboard on together.'),
      ]);
      store.set('L4:arslan'); return true;
    },
    tanver: async () => { if (!isL(4) || has('L4:flow')) return false; await l4Flow(); return true; },
    supriya: async () => { if (!isL(4) || has('L4:einv')) return false; await l4Invoice(); return true; },
    muteeb: async () => { if (!isL(4) || has('L4:crm')) return false; await l4Crm(); return true; },
    shilpaP: async () => { if (!isL(4) || has('L4:crm')) return false; await l4Crm(); return true; },
    henna: async () => { if (!isL(4) || has('L4:crm')) return false; await l4Crm(); return true; },
    shilpaN: async () => {
      if (!isL(5) || has('L5:hr')) return false;
      await game.talk([L('shilpaN', 'Before we restore any cloud access, HR needs to confirm who is who. Can you match some of your colleagues to their roles? Name labels are fair game.')]);
      if (await game.puzzle(() => P.matchPuzzle({ kicker: 'Level 5 · HR', title: 'Who does what at BEMEA?', lead: 'Match each colleague to their role. Tip: everyone’s role is shown on their name label.', leftTitle: 'Colleague', rightTitle: 'Role',
        pairs: ['jilna', 'sohail', 'daniel', 'supriya', 'tanver'].map((id) => ({ l: EMPLOYEES[id].name, r: EMPLOYEES[id].roles[0] })) }))) {
        store.set('L5:hr'); await game.talk([L('shilpaN', 'Perfect. Access confirmed. You know the team better than the org chart does!')]); checkL5();
      }
      return true;
    },
    // ===== LEVEL 5
    swetha: async () => {
      if (!isL(5)) return false;
      await game.talk([
        L('swetha', 'The North Pole cloud is experiencing unexpected consumption!'),
        L('mubeen', 'Unexpected is one word for it. Someone left four thousand virtual reindeer running all December.'),
        L('swetha', 'When it crashed, the connection broke into three cloud fragments. They are hidden around this office. Find them, then help Mubeen reconnect the route.'),
      ]);
      store.set('L5:swetha'); return true;
    },
    mubeen: async () => {
      if (!isL(5) || has('L5:net')) return false;
      if (cnt('L5:frag:') < 3) { await game.talk([L('mubeen', `I need all three cloud fragments before I can rebuild the route. You have ${cnt('L5:frag:')}.`)]); return true; }
      await game.talk([L('mubeen', 'Fragments in hand. Now pick a route from the North Pole to Dubai that stays within the latency budget.')]);
      if (await game.puzzle(() => P.networkPuzzle())) { store.set('L5:net'); checkL5(); }
      return true;
    },
    // ===== LEVEL 6
    clay: async () => {
      if (!isL(6)) return false;
      if (!has('L6:clay')) {
        await game.talk([
          L('clay', 'Santa’s biggest deal of the year is stuck in the pipeline. Let’s close it before midnight!'),
          L('clay', 'Angel’s campaign assets went missing during the outage. There are three. Find them, then get Angel, Fazil, Tasneem and Fafroune moving. It takes the whole team.'),
        ]);
        store.set('L6:clay'); return true;
      }
      await game.talk([L('clay', 'Remember: the proposal comes from Fazil, the approval from Tasneem, and the pipeline board is with Fafroune.')]);
      return true;
    },
    angel: async () => {
      if (!isL(6) || has('L6:poster')) return false;
      if (cnt('L6:asset:') < 3) { await game.talk([L('angel', `My Christmas campaign poster is in pieces! I need all three missing assets first. You have ${cnt('L6:asset:')}.`)]); return true; }
      await game.talk([L('angel', 'You found everything! Now help me put the poster back together.')]);
      if (await game.puzzle(() => P.posterPuzzle())) {
        store.set('L6:poster'); store.addItem({ id: 'poster', name: 'Campaign poster', icon: '🖼️', level: 6, desc: 'Angel’s restored Christmas campaign poster.' });
        game.A.boardScreen && game.setScreen(game.A.boardScreen, 'marketing');
        await game.talk([L('angel', 'It looks amazing. Take a copy for the pipeline review!')]);
      }
      return true;
    },
    fazil: async () => {
      if (!isL(6) || has('L6:proposal')) return false;
      await game.talk([L('fazil', 'I’ve drafted Santa’s proposal: clear scope, clear deliverables, and absolutely no “unlimited revisions”. Take it to Fafroune.')]);
      store.set('L6:proposal'); store.addItem({ id: 'proposal', name: "Santa's proposal", icon: '📄', level: 6, desc: 'Prepared by Fazil. Clear scope and deliverables.' });
      game.toast('📄 Received: Santa’s proposal'); return true;
    },
    tasneem: async () => {
      if (!isL(6) || has('L6:signature')) return false;
      if (!has('L6:poster')) { await game.talk([L('tasneem', 'A Christmas partnership this big needs proper sign-off. Show me the restored campaign first, then I will approve.')]); return true; }
      await game.talk([L('tasneem', 'That campaign is exactly what this partnership needs. You have my approval. Go and close it!')]);
      store.set('L6:signature'); store.addItem({ id: 'signature', name: 'Partnership approval', icon: '✍️', level: 6, desc: 'Signed by Tasneem, VP Partnerships & Marketing.' });
      game.toast('✍️ Received: Tasneem’s approval'); return true;
    },
    fafroune: async () => {
      if (!isL(6) || has('L6:won')) return false;
      await game.talk([L('fafroune', 'Santa’s opportunity has been sitting in Qualify since November. Let’s walk it through every stage, properly.')]);
      if (await game.puzzle(() => P.pipelinePuzzle((id) => store.hasItem(id))) && await stageGame(game, 6)) { store.set('L6:won'); await l6Celebrate(); }
      return true;
    },
    // ===== LEVEL 8
    sairam: async () => {
      if (!isL(8)) return false;
      await game.talk([
        L('sairam', 'Who posted these Christmas orders without checking inventory?'),
        L('sairam', 'Three sales order documents walked off during the outage. Find them, then Akhil can match the orders. Zakir will sort out stock and Jawad will refresh the dashboard.'),
      ]);
      store.set('L8:sairam'); return true;
    },
    akhil: async () => {
      if (!isL(8) || has('L8:orders')) return false;
      if (cnt('L8:doc:') < 3) { await game.talk([L('akhil', `I need all three order documents first. You have ${cnt('L8:doc:')}.`)]); return true; }
      await game.talk([L('akhil', 'Let’s match each sales order to the right crate. Quantities matter!')]);
      if (await game.puzzle(() => P.matchPuzzle({ kicker: 'Level 8 · Business Central', title: 'Match orders to presents', lead: 'Match each fictional sales order to the crate that fulfils it exactly.', leftTitle: 'Sales order', rightTitle: 'Present crate',
        pairs: [
          { l: 'SO-1001 · Burj Toys', ls: '12 × rocking horse', r: 'Crate A · 12 rocking horses' },
          { l: 'SO-1002 · Marina Kids', ls: '30 × puzzle box', r: 'Crate C · 30 puzzle boxes' },
          { l: 'SO-1003 · Bay Bookshop', ls: '25 × storybook', r: 'Crate B · 25 storybooks' },
          { l: 'SO-1004 · Creek Crafts', ls: '18 × paint set', r: 'Crate D · 18 paint sets' },
        ] }))) store.set('L8:orders');
      return true;
    },
    zakir: async () => {
      if (!isL(8) || has('L8:stock')) return false;
      await game.talk([L('zakir', 'Inventory says one thing, orders say another. Classic discrepancy. Let’s reconcile it before anything ships.')]);
      if (await game.puzzle(() => P.numberPuzzle({ kicker: 'Level 8 · Inventory', title: 'Resolve the doll discrepancy', lead: 'How many dolls must be transferred from the North Pole warehouse so all open orders can ship?', unit: 'dolls',
        html: '<table class="ledger"><tr><th>Item</th><th class="num">Qty</th></tr><tr><td>Dolls on hand · Dubai warehouse</td><td class="num">120</td></tr><tr><td>SO-1005 · Downtown Gifts</td><td class="num">45</td></tr><tr><td>SO-1006 · Palm Toys</td><td class="num">50</td></tr><tr><td>SO-1007 · Bay Kids Club</td><td class="num">40</td></tr></table>', answer: 15 }))) store.set('L8:stock');
      return true;
    },
    jawad: async () => {
      if (!isL(8) || has('L8:dash')) return false;
      if (!has('L8:orders') || !has('L8:stock')) { await game.talk([L('jawad', 'Once Akhil has matched the orders and Zakir has fixed the stock, I can post everything and refresh the dashboard.')]); return true; }
      await game.talk([L('jawad', 'Orders matched, stock reconciled. Posting… and refreshing!')]);
      await stageGame(game, 8); store.set('L8:dash'); await l8Finish(); return true;
    },
    // ===== LEVEL 9
    claire: async () => {
      if (!isL(9)) return false;
      if (!has('L9:claire')) {
        await game.talk([
          L('claire', 'The treasure cannot be opened because its approval workflow is incomplete. Every request needs the right approvals in the right order.'),
          L('claire', 'Two HR documents went missing. Find them. Mir needs the leave policy, and one holds the first half of a secret code. Umair will review the clauses.'),
        ]);
        store.set('L9:claire'); return true;
      }
      if (has('L9:approval')) { await game.talk([L('claire', 'Approved! Combine both parts of the secret code at the bookshelf by the back wall.')]); return true; }
      if (!has('L9:leave') || !has('L9:clauses')) { await game.talk([L('claire', 'Before I can route the approval, Mir must confirm the leave balance and Umair must review the clauses.')]); return true; }
      if (await game.puzzle(() => P.sequencePuzzle({ kicker: 'Level 9 · Approval workflow', title: 'Route the treasure approval', lead: 'Arrange the fictional approval chain in the correct order, from request to final approval.',
        items: [{ id: 'umair', label: 'Legal & Finance', sub: 'Umair' }, { id: 'santa', label: 'Final approval', sub: 'Santa' }, { id: 'you', label: 'Requester', sub: 'You' }, { id: 'mir', label: 'HR review', sub: 'Mir' }, { id: 'claire', label: 'Line manager', sub: 'Claire' }],
        order: ['you', 'claire', 'mir', 'umair', 'santa'] }))) {
        store.set('L9:approval'); store.addItem({ id: 'codeB', name: 'Approval certificate', icon: '📜', level: 9, desc: 'SECRET CODE · Part B: 12' });
        await game.talk([L('claire', 'Approved at every level. The certificate says: “Secret code, Part B: 12”. The bookshelf by the back wall has the keypad.')]);
      }
      return true;
    },
    mir: async () => {
      if (!isL(9) || has('L9:leave')) return false;
      if (!has('L9:hrdoc:hrdoc2')) { await game.talk([L('mir', 'HRMS says Elf Jingle’s leave balance is wrong, but I cannot recalculate it without the leave policy document. It is somewhere near the Legal room.')]); return true; }
      await game.talk([L('mir', 'You found the leave policy! Let’s recalculate Jingle’s balance.')]);
      if (await game.puzzle(() => P.numberPuzzle({ kicker: 'Level 9 · HRMS', title: "Elf Jingle's leave balance", lead: 'Policy: 30 days of annual leave, plus 2 bonus “Christmas spirit” days. Jingle has taken 12 days and has an approved request for 5 more. How many days remain?', unit: 'days', answer: 15 }))) store.set('L9:leave');
      return true;
    },
    umair: async () => {
      if (!isL(9) || has('L9:clauses')) return false;
      await game.talk([L('umair', 'Before opening the treasure, has anyone reviewed the terms and conditions?'), L('umair', 'Select only the clauses that belong in the Treasure Opening Agreement.')]);
      if (await game.puzzle(() => P.selectPuzzle({ kicker: 'Level 9 · Legal & Finance', title: 'Treasure Opening Agreement', lead: 'Choose the three sensible clauses. Leave out anything that would create risk.',
        options: [
          { id: 'scope', label: 'Clause 1', text: 'Scope: one (1) legendary treasure chest.' },
          { id: 'unl', label: 'Clause 2', text: 'Unlimited revisions, forever, at no cost.' },
          { id: 'acc', label: 'Clause 3', text: 'Acceptance: the chest opens and the celebration plays.' },
          { id: 'verbal', label: 'Clause 4', text: 'Elves may change the scope verbally at midnight.' },
          { id: 'cr', label: 'Clause 5', text: 'Changes: additional treasure requires a change request.' },
          { id: 'feb', label: 'Clause 6', text: 'Payment due on 31 February.' },
        ], correct: ['scope', 'acc', 'cr'] }))) { store.set('L9:clauses'); await game.talk([L('umair', 'Clear scope, clear acceptance, proper change control. I can sign that.')]); }
      return true;
    },
  };

  // ---------- LEVEL 1 objects
  if (game.office === '903') {
    const clue = (id, pos, label, text) => I({ id: 'L1:' + id, pos, radius: 2.2, marker: () => isL(1) && has('L1:talk') && !has('L1:clue:' + id),
      label: () => (isL(1) && has('L1:talk') && !has('L1:clue:' + id) ? label : null),
      onUse: async () => { store.set('L1:clue:' + id); audio.play('pickup'); store.addItem({ id: 'clue-' + id, name: 'Clue', icon: '🔎', level: 1, desc: text }); await game.talk([NOVA(text)]); } });
    clue('ornament', A.ornament.pos, 'Inspect the golden ornament', 'Engraved on the ornament: “CATEGORY: Christmas Magic Services”.');
    clue('gift', A.seatGift.pos, 'Read the gift tag', 'The gift tag reads: “ROOT CAUSE: the North Star switch was turned OFF during a late-night deployment.”');
    clue('poster', A.poster.pos, 'Examine the framed poster', 'The poster says: “Restart the Magic: RED → GREEN → GOLD.”');
    I({ id: 'L1:drawer', pos: A.recDrawer.pos, radius: 2.0, marker: () => isL(1) && has('L1:talk') && !has('L1:envelope'),
      label: () => (isL(1) && has('L1:talk') && !has('L1:envelope') ? 'Open the desk drawer' : null),
      onUse: async () => { A.recDrawer.open(); audio.play('door'); store.set('L1:envelope'); store.addItem({ id: 'envelope', name: 'Resolution form', icon: '✉️', level: 1, desc: 'Resolution form for ticket XMAS-001, signed “NOVA”.' }); await game.talk([NOVA('Inside the envelope: a resolution form for ticket XMAS-001, signed by someone called “NOVA”. Interesting…')]); } });
    I({ id: 'L1:computer', pos: A.recComputer.pos, radius: 2.2, marker: () => isL(1) && cnt('L1:clue:') >= 3 && has('L1:envelope'),
      label: () => (isL(1) ? 'Use the reception computer' : null),
      onUse: async () => {
        if (!has('L1:talk')) return game.talk([L('jilna', 'Hi! Before you touch my computer, come and say hello. I am right here behind the desk.')]);
        if (cnt('L1:clue:') < 3 || !has('L1:envelope')) return game.talk([NOVA(`The ticket needs evidence. Clues found: ${cnt('L1:clue:')}/3. Envelope: ${has('L1:envelope') ? 'found' : 'missing'}.`)]);
        if (!has('L1:form')) {
          const ok = await game.puzzle(() => P.formPuzzle({ kicker: 'Ticket XMAS-001 · Priority: CRITICAL', title: 'Resolve: “Christmas Magic Not Responding”', lead: 'Complete the resolution form using the clues you found.', fields: [
            { label: 'Category', options: ['Printer Problems', 'Christmas Magic Services', 'Coffee Machine Outage', 'Password Reset'], answer: 'Christmas Magic Services' },
            { label: 'Root cause', options: ['Too much tinsel on the server', 'North Star switch turned OFF', 'Reindeer chewed the network cable', 'Santa forgot his password'], answer: 'North Star switch turned OFF' },
          ], submitLabel: 'Save resolution', extra: 'Resolution saved. Now restart the magic.' }));
          if (!ok) return; store.set('L1:form');
        }
        const ok2 = await game.puzzle(() => P.sequencePuzzle({ kicker: 'Ticket XMAS-001', title: 'Restart the Christmas lights', lead: 'Press the switches in the order from the poster.', cols: 4,
          items: [{ id: 'gold', label: 'GOLD', icon: '🟡', color: '#ffd36b' }, { id: 'blue', label: 'BLUE', icon: '🔵', color: '#3aa0ff' }, { id: 'red', label: 'RED', icon: '🔴', color: '#ff3b3b' }, { id: 'green', label: 'GREEN', icon: '🟢', color: '#34d399' }], order: ['red', 'green', 'gold'] }));
        if (ok2 && await stageGame(game, 1)) { store.set('L1:ticket'); await l1Finish(); }
      } });

    // ---------- LEVEL 2 objects
    I({ id: 'L2:ledger', pos: A.ledger.pos, radius: 2.2, marker: () => isL(2) && has('L2:sohail') && !has('L2:reconciled'),
      label: () => (isL(2) && !has('L2:reconciled') ? "Open Sohail's ledger" : null),
      onUse: async () => {
        if (!has('L2:sohail')) return game.talk([L('sohail', 'That is my ledger! Talk to me first and I will explain what is wrong.')]);
        const ok = await game.puzzle(() => P.selectPuzzle({ kicker: 'Level 2 · Dynamics 365 Finance', title: "Reconcile Santa's budget (AED, fictional)", submitLabel: 'Post missing invoice',
          lead: `<table class="ledger"><tr><th>Ledger entry</th><th class="num">AED</th></tr>
            <tr><td>Opening Christmas budget</td><td class="num">120,000</td></tr>
            <tr><td>Toys</td><td class="num">−45,000</td></tr><tr><td>Wrapping paper</td><td class="num">−12,500</td></tr>
            <tr><td>Reindeer fuel</td><td class="num">−8,250</td></tr><tr><td>Cookies &amp; milk</td><td class="num">−4,250</td></tr>
            <tr><th>Ledger balance</th><th class="num">50,000</th></tr><tr><th>Bank balance</th><th class="num">46,000</th></tr></table>
            <p>The bank shows less than the ledger. Which unposted invoice explains the difference?</p>`,
          options: [{ id: 'a', label: 'INV-1201', text: 'Sleigh polish · AED 3,500' }, { id: 'b', label: 'INV-1202', text: 'Sleigh insurance · AED 4,000' }, { id: 'c', label: 'INV-1203', text: 'Elf overtime · AED 4,250' }, { id: 'd', label: 'INV-1204', text: 'Snow tyres · AED 5,000' }], correct: ['b'] }));
        if (ok) { store.set('L2:reconciled'); await game.talk([L('sohail', 'Reconciled! Ledger and bank both show 46,000. Now for the vault. Altaf set the code.')]); }
      } });
    I({ id: 'L2:sticky', pos: A.altafDesk.pos, radius: 2.0, marker: () => isL(2) && has('L2:altaf') && !has('L2:sticky'),
      label: () => (isL(2) && !has('L2:sticky') ? 'Read the sticky note' : null),
      onUse: async () => { store.set('L2:sticky'); store.addItem({ id: 'sticky', name: 'Sticky note', icon: '🗒️', level: 2, desc: 'Go-live: 24/12 🎄 (DDMM)' }); audio.play('pickup'); await game.talk([NOVA('The sticky note says: “Go-live: 24/12 🎄”. Very festive. Very insecure.')]); } });
    I({ id: 'L2:vault', pos: A.vault.pos, radius: 2.4, marker: () => isL(2) && has('L2:reconciled') && has('L2:sticky'),
      label: () => (isL(2) && !has('L2:vault') ? 'Use the digital finance vault' : null),
      onUse: async () => {
        if (!has('L2:reconciled')) return game.talk([NOVA('Vault message: “Access denied. Budget not reconciled.” Help Sohail first.')]);
        const ok = await game.puzzle(() => P.keypadPuzzle({ kicker: 'Level 2 · Finance vault', title: 'Enter the vault combination', lead: 'Four digits. Altaf said he always uses the go-live date (DDMM).', code: '2412' }));
        if (ok && await stageGame(game, 2)) { store.set('L2:vault'); await l2Finish(); }
      } });

    // ---------- LEVEL 3
    I({ id: 'L3:warehouse', pos: A.warehouse.pos, radius: 2.8, marker: () => isL(3) && has('L3:scanner'),
      label: () => (isL(3) ? 'Use the warehouse simulation' : null),
      onUse: async () => {
        if (!has('L3:scanner')) return game.talk([NOVA('The labels are unreadable without a WMS scanner. Zeshan and Daniel can help.')]);
        if (await game.puzzle(() => P.warehousePuzzle()) && await stageGame(game, 3)) { store.set('L3:sorted'); await l3Finish(); }
      } });

    // ---------- LEVEL 4 terminals (same as talking to the owner)
    I({ id: 'L4:pipes', pos: A.pipes.pos, radius: 1.6, label: () => (isL(4) && !has('L4:flow') ? "Use Tanver's flow designer" : null), onUse: () => l4Flow() });
    I({ id: 'L4:einv', pos: A.einvoice.pos, radius: 1.6, label: () => (isL(4) && !has('L4:einv') ? "Open Supriya's e-Invoice" : null), onUse: () => l4Invoice() });
    I({ id: 'L4:crm', pos: A.crmMatch.pos, radius: 1.6, label: () => (isL(4) && !has('L4:crm') ? 'Open the CRM records' : null), onUse: () => l4Crm() });
    I({ id: 'L4:dash', pos: A.dashboard.pos, radius: 3, marker: () => isL(4) && has('L4:flow') && has('L4:einv') && has('L4:crm'),
      label: () => (isL(4) ? 'Activate the automation dashboard' : null),
      onUse: async () => { if (!(has('L4:flow') && has('L4:einv') && has('L4:crm'))) return game.talk([L('arslan', `Not yet. Flow ${has('L4:flow') ? '✓' : '✗'}, e-Invoice ${has('L4:einv') ? '✓' : '✗'}, CRM ${has('L4:crm') ? '✓' : '✗'}.`)]); await l4Dashboard(); } });

    // ---------- LEVEL 5 fragments
    const frag = (n, anchor, label, before) => {
      const m = game.makeFragment(anchor.pos); m.visible = !has('L5:frag:' + n) && !done(5);
      I({ id: 'L5:frag' + n, pos: anchor.pos, radius: 2.0, marker: () => isL(5) && has('L5:swetha') && !has('L5:frag:' + n),
        label: () => (isL(5) && has('L5:swetha') && !has('L5:frag:' + n) ? label : null),
        onUse: async () => { before?.(); store.set('L5:frag:' + n); m.visible = false; audio.play('magic'); game.bursts.emit(anchor.pos, 120, { colors: ['#7fd4ff', '#ffffff'], speed: 2 }); game.toast(`☁️ Cloud fragment ${cnt('L5:frag:')}/3`); store.addItem({ id: 'frag' + n, name: 'Cloud fragment', icon: '☁️', level: 5, desc: 'A glowing piece of the North Pole cloud.' }); } });
    };
    frag(1, A.fragDrawer, 'Open the filing cabinet drawer', () => A.fragDrawer.open());
    frag(2, A.frag2, 'Pick up the cloud fragment');
    frag(3, A.frag3, 'Reach for the cloud fragment');
    I({ id: 'L5:net', pos: A.network.pos, radius: 1.8, label: () => (isL(5) && !has('L5:net') ? "Open Mubeen's network console" : null), onUse: () => talkHandlers.mubeen() });
    I({ id: 'L5:hrterm', pos: A.hrMatch.pos, radius: 1.4, label: () => (isL(5) && !has('L5:hr') ? 'Open the HR directory' : null), onUse: () => talkHandlers.shilpaN() });
    I({ id: 'egg:azure', pos: A.azureEgg.pos, radius: 2.2, label: () => 'Read the consumption alert', onUse: () => { game.egg('azure', 'Azure consumption warning: Santa’s cloud is at 9,999% of budget. Someone forgot to set a budget alert!'); } });

    // ---------- LEVEL 6 assets + Easter egg
    [1, 2, 3].forEach((n) => {
      const anchor = A['asset' + n]; const m = game.makeAsset(anchor.pos, n); m.visible = !has('L6:asset:' + n) && !done(6);
      I({ id: 'L6:asset' + n, pos: anchor.pos, radius: 2.0, marker: () => isL(6) && has('L6:clay') && !has('L6:asset:' + n),
        label: () => (isL(6) && has('L6:clay') && !has('L6:asset:' + n) ? 'Pick up the campaign asset' : null),
        onUse: () => { store.set('L6:asset:' + n); m.visible = false; audio.play('pickup'); game.toast(`🧩 Campaign asset ${cnt('L6:asset:')}/3`); store.addItem({ id: 'asset' + n, name: ['Hero image', 'Campaign slogan', 'Brand colours'][n - 1], icon: '🧩', level: 6, desc: 'A missing piece of Angel’s Christmas campaign.' }); } });
    });
    I({ id: 'egg:clay', pos: A.clayLaptop.pos, radius: 1.6, label: () => "Peek at Clay's screen", onUse: () => game.egg('clay', 'Clay’s screen: “Christmas sales target: one sleigh-load of happy customers. Progress: 99.9%. Follow-up scheduled for 26 Dec.”') });
    I({ id: 'L6:pipeline', pos: A.pipeline.pos, radius: 2.6, label: () => (isL(6) && !has('L6:won') ? 'Open the pipeline board' : null), onUse: () => talkHandlers.fafroune() });
    I({ id: 'egg:powerbi', pos: new THREE.Vector3(-19, 1.0, 8.4), radius: 1.5, label: () => 'View the Power BI dashboard', onUse: () => game.egg('powerbi', 'Power BI: “Santa’s Gift Deliveries”. 2,000,000,000 presents planned, 0 delivered, 100% optimism.') });

    // ---------- LEVEL 7 lobby
    I({ id: 'L7:panel', pos: A.liftPanel.pos, radius: 2.4, marker: () => isL(7) && (!has('L7:nova') || cnt('L7:sym:') >= 4),
      label: () => (isL(7) && !has('L7:id') ? (has('L7:nova') ? 'Use the lift access panel' : 'Speak with NOVA') : null),
      onUse: async () => {
        if (!has('L7:nova')) {
          await game.talk([NOVA('The last three keys are hidden in Office 207, on the second floor. But the lift has been locked to Christmas Vault Access only.'), NOVA('To get in you need three things: something you know, something you have and something you are. Four symbols are hidden in this lobby. Each shows a number.')]);
          store.set('L7:nova'); A.symbols.forEach((s) => (s.mesh.material.opacity = 0.55)); return;
        }
        if (cnt('L7:sym:') < 4) return game.talk([NOVA(`You have found ${cnt('L7:sym:')} of 4 symbols. Look high and low around the lobby.`)]);
        const ok = await game.puzzle(() => P.identityPuzzle({ hasBadge: () => store.hasItem('badge'), code: '3412', order: '❄ 🔔 ★ 🎄' }));
        if (ok && await stageGame(game, 7)) { store.set('L7:id'); await l7Unlock(); }
      } });
    A.symbols.forEach((s) => {
      if (has('L7:nova') || done(7)) s.mesh.material.opacity = 0.55;
      I({ id: 'L7:sym:' + s.id, pos: s.pos, radius: 2.4, marker: () => false,
        label: () => (isL(7) && has('L7:nova') && !has('L7:sym:' + s.id) ? 'Examine the glowing symbol' : null),
        onUse: () => { store.set('L7:sym:' + s.id); s.mesh.material.opacity = 1; audio.play('magic'); store.addItem({ id: 'sym-' + s.id, name: `Symbol ${s.glyph}`, icon: s.glyph, level: 7, desc: `${s.glyph} = ${s.n}` }); game.toast(`${s.glyph} = <b>${s.n}</b> (${cnt('L7:sym:')}/4)`); } });
    });
    I({ id: 'L7:lift', pos: A.liftCar.panel, radius: 1.8, label: () => (isL(7) && has('L7:id') ? 'Select a floor' : null),
      onUse: async () => { if (await game.puzzle(() => P.floorPuzzle())) { store.set('L7:floor'); await l7Ride(); } } });
  }

  // ---------- OFFICE 207
  if (game.office === '207') {
    A.orderDocs.forEach((d) => {
      d.mesh.visible = !has('L8:doc:' + d.id) && !done(8);
      I({ id: 'L8:' + d.id, pos: d.pos, radius: 2.0, marker: () => isL(8) && has('L8:sairam') && !has('L8:doc:' + d.id),
        label: () => (isL(8) && has('L8:sairam') && !has('L8:doc:' + d.id) ? 'Pick up the sales order document' : null),
        onUse: () => { store.set('L8:doc:' + d.id); d.mesh.visible = false; audio.play('pickup'); game.toast(`📄 Order document ${cnt('L8:doc:')}/3`); store.addItem({ id: d.id, name: 'Sales order document', icon: '📄', level: 8, desc: 'One of Santa’s missing sales orders.' }); } });
    });
    I({ id: 'L8:orders', pos: A.bcOrders.pos, radius: 1.5, label: () => (isL(8) && !has('L8:orders') ? "Open Akhil's order list" : null), onUse: () => talkHandlers.akhil() });
    I({ id: 'L8:stock', pos: A.bcStock.pos, radius: 1.5, label: () => (isL(8) && !has('L8:stock') ? "Open Zakir's stock report" : null), onUse: () => talkHandlers.zakir() });
    I({ id: 'L8:dash', pos: A.bcDash.pos, radius: 2.4, label: () => (isL(8) && !has('L8:dash') ? 'Inspect the Business Central dashboard' : null), onUse: () => talkHandlers.jawad() });
    I({ id: 'egg:hat', pos: A.sairamDrawer.pos, radius: 1.8, label: () => (has('egg:hat') ? null : "Open Sairam's drawer"), onUse: () => { A.sairamDrawer.open(); game.spawnSantaHat(A.santaHat.pos); game.egg('hat', 'You found a hidden Santa hat in Sairam’s drawer! Business Central, but make it festive.'); } });
    A.hrDocs.forEach((d, i) => {
      d.mesh.visible = !has('L9:hrdoc:' + d.id) && !done(9);
      I({ id: 'L9:' + d.id, pos: d.pos, radius: 2.0, marker: () => isL(9) && has('L9:claire') && !has('L9:hrdoc:' + d.id),
        label: () => (isL(9) && has('L9:claire') && !has('L9:hrdoc:' + d.id) ? 'Pick up the HR document' : null),
        onUse: async () => {
          store.set('L9:hrdoc:' + d.id); d.mesh.visible = false; audio.play('pickup');
          const info = i === 0 ? { name: 'Sealed HR memo', desc: 'SECRET CODE · Part A: 25' } : { name: 'Elf leave policy', desc: '30 days annual leave + 2 “Christmas spirit” days.' };
          store.addItem({ id: d.id, icon: '📁', level: 9, ...info });
          await game.talk([NOVA(i === 0 ? 'A sealed HR memo: “SECRET CODE · Part A: 25”.' : 'The Elf Leave Policy: 30 days of annual leave, plus 2 bonus “Christmas spirit” days. Mir will want this.')]);
        } });
    });
    I({ id: 'L9:shelf', pos: A.shelf.pos, radius: 2.4, marker: () => isL(9) && has('L9:approval') && has('L9:hrdoc:hrdoc1'),
      label: () => (isL(9) ? 'Examine the bookshelf keypad' : null),
      onUse: async () => {
        if (!has('L9:approval') || !has('L9:hrdoc:hrdoc1')) return game.talk([NOVA('A tiny keypad is hidden between the books. It needs a code in two parts: Part A from a sealed HR memo, Part B from the approval certificate.')]);
        if (await game.puzzle(() => P.keypadPuzzle({ kicker: 'Level 9 · Secret passage', title: 'Hidden bookshelf keypad', lead: 'Enter Part A followed by Part B.', code: '2512' })) && await stageGame(game, 9)) { store.set('L9:code'); await l9Finish(); }
      } });
    // LEVEL 10
    game.addZone({ test: () => isL(10) && !has('L10:enter') && game.player.pos.z < -9.3, onEnter: async () => {
      store.set('L10:enter'); audio.play('magic');
      await game.talk([NOVA('Welcome to the secret Christmas chamber. Nobody has stood here since the very first BEMEA Christmas party.'), NOVA('Place your nine keys on the golden pedestals in front of the chest, in the order you earned them.')]);
    } });
    I({ id: 'L10:enter', pos: A.chamberEntry, radius: 1.5, label: () => null, onUse: () => {} });
    I({ id: 'L10:slots', pos: A.slotsCenter, radius: 3.2, marker: () => isL(10) && has('L10:enter') && !has('L10:insert'),
      label: () => (isL(10) && !has('L10:insert') ? 'Place your nine keys' : null),
      onUse: async () => {
        const items = KEY_DEFS.slice(0, 9).map((k) => ({ id: 'k' + k.level, label: k.name.replace(' Christmas Key', ''), icon: '🗝️', color: k.color }));
        const shuffled = [items[4], items[1], items[7], items[0], items[5], items[2], items[8], items[3], items[6]];
        const ok = await game.puzzle(() => P.sequencePuzzle({ kicker: 'Level 10 · The Treasure', title: 'Place the keys in order', lead: 'Each pedestal remembers the order in which the keys were earned. Place them from the first key to the ninth.', items: shuffled, order: items.map((i) => i.id) }));
        if (ok) { store.set('L10:insert'); await l10Insert(); }
      } });
    I({ id: 'L10:chest', pos: A.chest.pos, radius: 2.8, marker: () => isL(10) && has('L10:insert'),
      label: () => (isL(10) && !has('L10:final') ? 'Open the legendary treasure chest' : null),
      onUse: async () => {
        if (!has('L10:insert')) return game.talk([NOVA('The chest will not respond until all nine keys are on their pedestals.')]);
        const ok = await game.puzzle(() => P.formPuzzle({ kicker: 'Level 10 · Final challenge', title: 'The chest asks three questions', lead: 'Combine clues from your whole adventure.', submitLabel: 'Speak the answers', fields: [
          { label: 'The ID of the very first support ticket', options: ['XMAS-404', 'XMAS-001', 'NOEL-123', 'ELF-999'], answer: 'XMAS-001' },
          { label: 'The finance vault combination', options: ['1224', '2512', '2412', '3412'], answer: '2412' },
          { label: 'The floor where the final keys were hidden', options: ['Floor 9', 'Floor 2', 'Ground floor', 'The roof'], answer: 'Floor 2' },
        ] }));
        if (ok && await stageGame(game, 10)) { store.set('L10:final'); await game.finale(); }
      } });
  }

  // Resume a level-5 finish interrupted by a reload (its trigger is not an interaction).
  { let tries = 0; const iv = setInterval(() => { if (game.mode === 'play') { clearInterval(iv); checkL5(); } else if (++tries > 60) clearInterval(iv); }, 1000); }

  // ============================================================== level sequences
  async function l4Flow() {
    if (!has('L4:arslan')) return game.talk([L('tanver', 'Arslan is coordinating the recovery. Check in with him at the dashboard first.')]);
    await game.talk([L('tanver', 'The flow’s trigger fires, but nothing reaches the action. Somebody rotated all the connectors. On Christmas Eve!')]);
    if (await game.puzzle(() => P.pipesPuzzle())) { store.set('L4:flow'); await game.talk([L('tanver', 'Flow is green. Deploying… to production. On Christmas Eve. What could go wrong?')]); }
  }
  async function l4Invoice() {
    if (!has('L4:arslan')) return game.talk([L('supriya', 'Arslan is coordinating the recovery. Check in with him first.')]);
    await game.talk([L('supriya', 'Even Santa needs a valid e-Invoice!'), L('supriya', 'This training invoice has three problems. Spot them so we can submit it.')]);
    const ok = await game.puzzle(() => P.selectPuzzle({ kicker: 'Level 4 · UAE e-Invoicing (simplified, fictional)', title: 'Invoice NP-2026-1224', invoice: true, submitLabel: 'Validate invoice',
      lead: 'Select the three invalid fields, then validate. This is a simplified training example, not a real e-Invoicing specification.',
      options: [
        { id: 'sup', label: 'Supplier', text: 'North Pole Trading LLC' }, { id: 'trn', label: 'Supplier TRN', text: '100 2345 678' },
        { id: 'buy', label: 'Buyer', text: 'Oxford Tower Gift Shop' }, { id: 'date', label: 'Invoice date', text: '31 February 2026' },
        { id: 'cur', label: 'Currency', text: 'AED' }, { id: 'line', label: 'Line', text: '500 × candy canes @ AED 2.00 = AED 1,000.00' },
        { id: 'vat', label: 'VAT rate', text: '15%' }, { id: 'tot', label: 'Total incl. VAT', text: 'AED 1,050.00' },
      ], correct: ['trn', 'date', 'vat'] }));
    if (ok) { store.set('L4:einv'); await game.talk([L('supriya', 'TRN fixed, date fixed, VAT at 5%. Validated! Santa is officially compliant.')]); }
  }
  async function l4Crm() {
    if (!has('L4:arslan')) return game.talk([L('muteeb', 'Arslan is coordinating the recovery. Talk to him at the dashboard first.')]);
    await game.talk([L('muteeb', 'Santa’s CRM is corrupted. Every customer is attached to the wrong solution!'), L('shilpaP', 'Let’s match each customer to the solution that actually solves their problem.'), L('henna', 'Sales, service and field visits all live in Dynamics 365. Get the matches right and Santa’s customers will feel it.')]);
    const ok = await game.puzzle(() => P.matchPuzzle({ kicker: 'Level 4 · Dynamics 365 Customer Engagement', title: 'Match customers to their needs', lead: 'Fictional customers, real headaches.', leftTitle: 'Customer problem', rightTitle: 'Solution',
      pairs: [
        { l: 'Rudolph Logistics', ls: 'Deliveries keep arriving late', r: 'Route optimisation' },
        { l: 'Mrs Claus Bakery', ls: 'Forgets to follow up on cookie orders', r: 'Automated follow-up reminders' },
        { l: 'Snowman Retail', ls: 'Same customer recorded five times', r: 'Duplicate detection and merge' },
        { l: 'Elf Workshop', ls: 'Mountains of paper leave forms', r: 'Self-service leave app' },
      ] }));
    if (ok) { store.set('L4:crm'); await game.talk([L('muteeb', 'Pipeline clean. Data quality: festive.')]); }
  }
  function checkL5() { if (has('L5:hr') && has('L5:net') && cnt('L5:frag:') >= 3 && isL(5)) l5Finish(); }

  // -------------------------------------------------------------- completion moments
  async function l1Finish() {
    await game.cinematic(async (c) => {
      c.caption('The Christmas magic is restarting…');
      await c.look(new THREE.Vector3(-1.5, 1.7, 7.5), new THREE.Vector3(-5, 1.8, 3.5), 2);
      A.treeLights.mesh.visible = true; A.treeLight.intensity = 6; A.treeStar.material.emissiveIntensity = 3; audio.play('magic'); game.bursts.emit(new THREE.Vector3(-5, 3.2, 3.5), 300, { speed: 3 });
      await c.wait(1.2);
      game.showNova(new THREE.Vector3(-2.6, 1.9, 4.6));
      c.caption('NOVA, the Christmas Copilot, appears!');
      await c.look(new THREE.Vector3(-1.2, 1.7, 7.2), new THREE.Vector3(-2.6, 1.9, 4.6), 1.6);
    });
    await game.talk([
      NOVA('Hello! I am NOVA, your Christmas Copilot. Thank you for resolving my ticket. It was the only way to wake me up.'),
      NOVA('CRITICAL ALERT: Santa’s Microsoft cloud has crashed. His budget, warehouse, orders, pipeline, workflows, cloud and vault access are all down.'),
      NOVA('The North Pole’s entire Christmas operation depends on BEMEA. Ten challenges stand between you and saving Christmas. Find the magical keys, restore the systems, and unlock the legendary Christmas treasure!'),
      NOVA('First stop: the Operations Room, through the door on the left. Santa’s budget has gone missing.'),
    ]);
    await game.completeLevel(1, () => game.doors.ops.openDoor());
  }
  async function l2Finish() {
    await game.cinematic(async (c) => {
      await c.look(new THREE.Vector3(-21.4, 1.6, 5.4), A.vault.pos, 1.2);
      audio.play('vault');
      gsap.to(A.vault.wheel.rotation, { z: Math.PI * 4, duration: 1.5 });
      await c.wait(1.2);
      gsap.to(A.vault.door.rotation, { y: Math.PI + 1.9, duration: 1.6, ease: 'power2.inOut' });
      gsap.to(A.vault.light, { intensity: 8, duration: 1 });
      c.caption('The vault opens: Santa’s budget is restored!');
      for (let i = 0; i < 5; i++) { game.bursts.emit(A.vault.pos.clone().add(new THREE.Vector3(0, 0, -0.3)), 120, { colors: ['#ffd36b', '#ffb300', '#fff2b0'], speed: 3, up: 1.5 }); await c.wait(0.35); }
      await c.wait(0.8);
    });
    await game.completeLevel(2);
    await game.talk([NOVA('Santa’s budget is safe. Next: the warehouse table in the middle of this room. Zeshan looks worried.')]);
  }
  async function l3Finish() {
    await game.cinematic(async (c) => {
      await c.look(new THREE.Vector3(-16.6, 2.0, 3.6), new THREE.Vector3(-19.5, 1.0, 1.0), 1.2);
      c.caption('Dispatch sequence activated…');
      gsap.to(A.miniGifts.position, { y: 0.05, duration: 0.4, yoyo: true, repeat: 3 });
      audio.play('whoosh'); await c.wait(0.8);
      const s = A.sleigh;
      gsap.timeline().to(s.position, { y: 1.8, duration: 1.0, ease: 'power2.in' }).to(s.position, { x: -30, y: 4, duration: 1.6, ease: 'power1.in' });
      gsap.to(s.rotation, { y: Math.PI, duration: 0.8 });
      const iv = setInterval(() => game.bursts.emit(s.position, 20, { colors: ['#ffd36b', '#ffffff'], speed: 0.8, life: 1 }), 60);
      await c.look(new THREE.Vector3(-16.6, 2.2, 3.6), new THREE.Vector3(-26, 2.6, 1), 2.4);
      clearInterval(iv);
      c.caption('Santa’s delivery is on its way!');
      await c.wait(1);
    });
    await game.completeLevel(3);
    await game.talk([NOVA('Presents dispatched. But Santa’s automations are frozen. Arslan is at the big dashboard at the back of the room.')]);
  }
  async function l4Dashboard() {
    await stageGame(game, 4);
    await game.cinematic(async (c) => {
      await c.look(new THREE.Vector3(-17, 1.8, -4.8), new THREE.Vector3(-17, 1.6, -11.8), 1.4);
      c.caption('All systems synchronising…');
      game.setScreen(A.dashboard.mesh, 'restored', true);
      for (const [i, s] of game.screens.entries()) { setTimeout(() => game.setScreen(s, 'restored'), i * 45); }
      audio.play('magic'); game.npcs.forEach((n) => n.char.setState('celebrate', 3));
      for (let i = 0; i < 4; i++) { game.bursts.emit(new THREE.Vector3(-19 + i * 1.5, 2.6, -11), 90, { colors: ['#4fd8ff', '#6bffb0', '#ffd36b'], speed: 2.4 }); await c.wait(0.4); }
      game.magicBoost = 0.25;
      c.caption('Santa’s Christmas automation is back online!');
      await c.wait(1.2);
    });
    store.set('L4:dash');
    await game.completeLevel(4, () => game.doors.fin.openDoor());
    await game.talk([L('arslan', 'Look at that. Every monitor in the room, in sync. I may frame this.'), NOVA('Wonderful! Next, Santa’s cloud has lost its connection. The Finance & HR office is through reception, on the right.')]);
  }
  let l5Busy = false;
  async function l5Finish() {
    if (l5Busy || done(5)) return; l5Busy = true;
    await stageGame(game, 5);
    await game.cinematic(async (c) => {
      await c.look(new THREE.Vector3(11, 1.6, 8.6), A.cloudCenter, 1.4);
      c.caption('The Christmas Cloud is forming…');
      game.formCloud(A.cloudCenter);
      audio.play('magic');
      await c.wait(2.6);
      c.caption('Santa’s Azure Christmas Cloud is online!');
      await c.wait(1.2);
    });
    await game.completeLevel(5, () => game.doors.sales.openDoor());
    await game.talk([NOVA('The cloud is back! The Sales & Marketing office just unlocked through the door in the back wall. Santa’s campaign is stuck in the pipeline.')]);
  }
  async function l6Celebrate() {
    await game.cinematic(async (c) => {
      await c.look(new THREE.Vector3(15, 1.8, -5.5), new THREE.Vector3(14.5, 1.6, -11.8), 1.3);
      game.setScreen(A.pipelineScreen, 'restored', true);
      c.caption('CLOSED WON!');
      game.npcs.forEach((n) => n.char.setState('celebrate', 4));
      audio.play('success');
      for (let i = 0; i < 6; i++) { game.bursts.emit(new THREE.Vector3(10 + Math.random() * 10, 2.6, -10 + Math.random() * 9), 120, { speed: 3 }); audio.play('firework'); await c.wait(0.35); }
      await c.look(new THREE.Vector3(20, 1.8, -1.5), new THREE.Vector3(11, 1.2, -6), 1.6);
      c.caption('The sales office celebrates!');
      await c.wait(0.8);
    });
    await game.completeLevel(6, () => game.doors.lobby.openDoor());
    await game.talk([L('clay', 'Closed won, and before midnight. Great teamwork, everyone!'), NOVA('The lift lobby is open, behind reception. The last keys are on another floor…')]);
  }
  async function l7Unlock() {
    game.awardKeyOnly(7);
    game.doors.lift.openDoor(); audio.play('elevatorDing');
    await game.talk([NOVA('Access granted! The Diamond Christmas Key is yours. Step into the lift and choose the floor.')]);
  }
  async function l7Ride() {
    await game.elevatorRide();
  }
  async function l8Finish() {
    await game.cinematic(async (c) => {
      await c.look(new THREE.Vector3(-9.5, 1.7, 0.5), new THREE.Vector3(-13.9, 1.6, 0.5), 1.4);
      c.caption('Business Central orders restored…');
      game.drawDeliveryMap(A.bcDash.mesh);
      audio.play('magic');
      for (let i = 0; i < 3; i++) { game.bursts.emit(new THREE.Vector3(-13.6, 1.6, -0.5 + i), 100, { colors: ['#6bffb0', '#ffd36b'], speed: 2 }); await c.wait(0.5); }
      c.caption('The dashboard becomes a Christmas delivery map!');
      await c.wait(1.6);
    });
    await game.completeLevel(8);
    await game.talk([L('sairam', 'Every order posted, every present accounted for. Now that is a clean close.'), NOVA('One approval stands between us and the treasure. Claire leads the HR team on the right side of the office.')]);
  }
  async function l9Finish() {
    await game.cinematic(async (c) => {
      await c.look(new THREE.Vector3(0, 1.7, -3.2), new THREE.Vector3(0, 1.5, -8), 1.2);
      c.caption('Something is moving behind the bookshelf…');
      audio.play('vault');
      gsap.to(A.shelf.mesh.position, { x: -3.2, duration: 2.4, ease: 'power2.inOut' });
      A.shelf.collider.enabled = false;
      await c.wait(2.0);
      game.bursts.emit(new THREE.Vector3(0, 1.5, -9), 200, { colors: ['#ffd36b', '#ffffff'], speed: 2.5 });
      await c.look(new THREE.Vector3(0, 1.7, -4.5), new THREE.Vector3(0, 3.5, -19), 2.0);
      c.caption('The secret treasure chamber is revealed!');
      await c.wait(1);
    });
    await game.completeLevel(9);
    await game.talk([NOVA('This is it. The legendary BEMEA Christmas treasure. Bring the keys.')]);
  }
  async function l10Insert() {
    await game.cinematic(async (c) => {
      await c.look(new THREE.Vector3(0, 2.2, -20.5), new THREE.Vector3(0, 1.2, -25), 1.2);
      for (let i = 0; i < 9; i++) { const s = A.slots[i]; s.key.visible = true; s.beam.material.opacity = 0.35; audio.play('pickup'); game.bursts.emit(s.key.position, 40, { colors: [s.def.color], speed: 1.4 }); await c.wait(0.28); }
      c.caption('Nine keys in place. The chest is waiting…');
      await c.wait(1);
    });
  }
}

// Restore world state from saved flags after (re)loading an office
export function applyWorldState(game) {
  const A = game.A;
  if (game.office === '903') {
    if (done(1)) { game.doors.ops.openDoor(true); A.treeLights.mesh.visible = true; A.treeLight.intensity = 6; A.treeStar.material.emissiveIntensity = 3; }
    if (has('L1:envelope')) A.recDrawer.mesh.position.z += 0.32;
    if (done(2)) { A.vault.door.rotation.y = Math.PI + 1.9; A.vault.light.intensity = 8; }
    if (done(3)) A.sleigh.visible = false;
    if (done(4)) { game.doors.fin.openDoor(true); game.setScreen(A.dashboard.mesh, 'restored', true); game.screens.forEach((s) => game.setScreen(s, 'restored')); }
    if (done(5)) { game.doors.sales.openDoor(true); game.formCloud(A.cloudCenter, true); }
    if (done(6)) { game.doors.lobby.openDoor(true); game.setScreen(A.pipelineScreen, 'restored', true); }
    if (has('L7:id')) game.doors.lift.openDoor(true);
    if (done(1) && !done(7)) game.showNova(done(6) ? new THREE.Vector3(-2.2, 1.9, -10.6) : null);
  } else {
    if (done(8)) game.drawDeliveryMap(A.bcDash.mesh);
    if (done(9)) { A.shelf.mesh.position.x = -3.2; A.shelf.collider.enabled = false; }
    if (has('L10:insert')) A.slots.slice(0, 9).forEach((s) => { s.key.visible = true; s.beam.material.opacity = 0.35; });
    game.showNova(done(9) ? new THREE.Vector3(1.8, 2.2, -22.5) : new THREE.Vector3(1.5, 1.9, 8.5));
  }
}

export { SCREENS };
