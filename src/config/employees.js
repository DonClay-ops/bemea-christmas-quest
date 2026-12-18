// Character records. Appearances are FICTIONAL PLACEHOLDERS assigned from a neutral palette by
// list order only. Nothing is inferred from names. To use an approved model later, set `model`
// to a GLB path (e.g. 'models/jilna.glb'); the character factory will load it instead of the
// procedural figure, with no gameplay changes required.

export const EMPLOYEES = {
  jilna:    { name: 'Jilna',    roles: ['Receptionist & Admin'], office: '903' },
  altaf:    { name: 'Altaf',    roles: ['Head of Delivery, F&O'], office: '903' },
  sohail:   { name: 'Sohail',   roles: ['Finance Functional Consultant, F&O'], office: '903' },
  zeshan:   { name: 'Zeshan',   roles: ['SCM Functional Consultant, F&O'], office: '903' },
  tanver:   { name: 'Tanver',   roles: ['Technical Consultant, F&O'], office: '903' },
  daniel:   { name: 'Daniel',   roles: ['SCM WMS Functional Consultant, F&O'], office: '903' },
  supriya:  { name: 'Supriya',  roles: ['UAE E-Invoicing Expert'], office: '903' },
  shilpaP:  { name: 'Shilpa P', roles: ['Senior Functional Consultant, Dynamics CRM & Power Platform'], office: '903' },
  muteeb:   { name: 'Muteeb',   roles: ['Head of D365 CRM & Power Platform'], office: '903' },
  arslan:   { name: 'Arslan',   roles: ['F&O Functional Consultant'], office: '903' },
  swetha:   { name: 'Swetha',   roles: ['Cloud Specialist'], office: '903' },
  mubeen:   { name: 'Mubeen',   roles: ['Cloud Specialist'], office: '903' },
  clay:     { name: 'Clay',     roles: ['Business Development Manager'], office: '903' },
  fafroune: { name: 'Fafroune', roles: ['Sales Manager'], office: '903' },
  angel:    { name: 'Angel',    roles: ['Marketing'], office: '903' },
  tasneem:  { name: 'Tasneem',  roles: ['VP, Partnerships & Marketing'], office: '903' },
  fazil:    { name: 'Fazil',    roles: ['Business Development Manager'], office: '903' },
  claire:   { name: 'Claire',   roles: ['Head of Delivery, HR ISV'], office: '207' },
  sairam:   { name: 'Sairam',   roles: ['Head of Delivery, Business Central'], office: '207' },
  akhil:    { name: 'Akhil',    roles: ['Property Management Functional Consultant, Business Central'], office: '207' },
  mir:      { name: 'Mir',      roles: ['HRMS ISV Functional Consultant'], office: '207' },
  zakir:    { name: 'Zakir',    roles: ['Business Central Functional Consultant'], office: '207' },
  jawad:    { name: 'Jawad',    roles: ['Business Central Functional Consultant'], office: '207' },
  umair:    { name: 'Umair',    roles: ['Head of Legal and Finance'], office: '207' },
  // Added after the first release (appended so existing colleagues keep their placeholder looks)
  shilpaN:  { name: 'Shilpa N', roles: ['HR Manager'], office: '903' },
  henna:    { name: 'Henna',    roles: ['Senior Functional Consultant, D365 Sales, Customer Insights, Customer Service & Field Service'], office: '903' },
};

// Neutral placeholder palettes (cycled by list order, not by name)
const OUTFITS = ['#2b4c7e', '#3d3d4e', '#5a3e6b', '#1f5f5b', '#7a3b3b', '#44546a', '#6b5a2e', '#2f3e5c'];
const ACCENTS = ['#e8eef7', '#f3e9d2', '#dfe9e2', '#f2dede', '#e6e0f3', '#fff4d6'];
const SKINS = ['#f1c9a5', '#d9a77f', '#b47b57', '#8d5a3b', '#e7b98f', '#c68f66'];
const HAIRS = ['#2a1d15', '#4a3426', '#151515', '#6b4a2b', '#3b2a20', '#8a8a8a'];

Object.keys(EMPLOYEES).forEach((id, i) => {
  const e = EMPLOYEES[id];
  e.id = id;
  e.model = e.model ?? null;
  e.look = e.look ?? {
    outfit: OUTFITS[i % OUTFITS.length],
    accent: ACCENTS[(i * 5) % ACCENTS.length],
    skin: SKINS[(i * 7 + 2) % SKINS.length],
    hair: HAIRS[(i * 3 + 1) % HAIRS.length],
    hairStyle: i % 4, // 0 short, 1 rounded, 2 tall, 3 wrap/hat
    height: 1.0 + ((i * 37) % 7 - 3) * 0.012,
  };
});

export const ALL_EMPLOYEE_NAMES = Object.values(EMPLOYEES).map((e) => e.name);
