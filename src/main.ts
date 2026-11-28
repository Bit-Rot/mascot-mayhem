import './style.css';
import { acceptsSequence, badge, demoOrder, loadProgress, saveProgress, symbols } from './journey';
import type { Progress, SymbolId } from './journey';
import { World } from './world';
import type { Room } from './world';

const stage = document.querySelector<HTMLElement>('#stage')!;
const hotspots = document.querySelector<HTMLElement>('#hotspots')!;
const transition = document.querySelector<HTMLElement>('#transition')!;
const locationCode = document.querySelector<HTMLElement>('#location-code')!;
const locationName = document.querySelector<HTMLElement>('#location')!;
const objective = document.querySelector<HTMLElement>('#objective')!;
const evidenceCount = document.querySelector<HTMLElement>('#evidence-count')!;
const journalButton = document.querySelector<HTMLButtonElement>('#journal-button')!;
const dialog = document.querySelector<HTMLDialogElement>('#panel')!;
const title = document.querySelector<HTMLElement>('#panel-title')!;
const body = document.querySelector<HTMLElement>('#panel-body')!;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const world = new World(document.querySelector<HTMLCanvasElement>('#world')!);

let progress = loadProgress();
let room: Room = 'office';
let turning = false;
let panelOrigin: HTMLElement | null = null;

type Hotspot = {
  id: string;
  label: string;
  point: [number, number, number];
  action: () => void;
  edge?: boolean;
};

const locations: Record<Room, [string, string]> = {
  office: ['WORKSTATION A–01', 'Temp Office'],
  bridge: ['PASSAGE B–04', 'Skybridge'],
  landing: ['STAIRWELL B–04', 'Lower Landing'],
  receiving: ['SERVICE LEVEL R–00', 'Receiving'],
  returns: ['DEPARTMENT R–01', 'Returns'],
};

function element<K extends keyof HTMLElementTagNameMap>(name: K, className?: string, content?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(name);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}

function button(label: string, action: () => void, className = 'action'): HTMLButtonElement {
  const node = element('button', className, label);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

function para(content: string, className = 'copy'): HTMLParagraphElement {
  return element('p', className, content);
}

function actions(...children: HTMLButtonElement[]): HTMLElement {
  const row = element('div', 'actions');
  row.append(...children);
  return row;
}

function record(patch: Partial<Progress>): void {
  progress = { ...progress, ...patch };
  saveProgress(progress);
  updateStatus();
}

function hint(): string {
  if (progress.complete) return 'The original warranty is in your journal.';
  if (room === 'bridge') return 'Your office is visible across the gap.';
  if (room === 'landing') return 'The stairs only go down.';
  if (room === 'receiving') return progress.receipt ? 'Your demo receipt fits the slot under the keypad.' : 'A slip of paper would fit the slot under the keypad.';
  if (room === 'returns' && !progress.boxInspected) return 'One box is open on the counter.';
  if (progress.manualRead) return 'The help manual named a drawer in Returns.';
  if (progress.blankRolled) return 'Penny told you to check the manual.';
  if (progress.boxInspected) return 'Follow-up Inspection is ready at the terminal.';
  if (progress.receipt) return 'The shutdown sequence is in your journal.';
  if (progress.loopSeen) return 'The draft is still here. The terminal has an orientation shift.';
  return 'Select a marked object to interact.';
}

function updateStatus(): void {
  objective.textContent = hint();
  const count = [progress.loopSeen, progress.receipt, progress.boxInspected, progress.blankRolled, progress.manualRead, progress.complete]
    .filter(Boolean).length;
  evidenceCount.hidden = count === 0;
  evidenceCount.textContent = String(count);
}

function roomHotspots(): Hotspot[] {
  switch (room) {
    case 'office':
      return [
        { id: 'terminal', label: 'Use terminal', point: [-1.44, 1.15, -2.3], action: terminalPanel },
        { id: 'exit', label: 'Leave office', point: [1.56, 1.15, -3.63], action: () => go('bridge') },
        ...(progress.returnsOpen
          ? [{ id: 'shortcut', label: 'Returns shortcut', point: [0, 0, 0] as Hotspot['point'], edge: true, action: () => go('returns') }]
          : []),
      ];
    case 'bridge':
      return [{ id: 'stairs', label: 'Continue to stairs', point: [0.32, 1.33, -8.5], action: () => go('landing') }];
    case 'landing':
      return [{ id: 'receiving', label: 'Enter Receiving', point: [0, 1.09, -6.9], action: () => go('receiving') }];
    case 'receiving':
      return [
        { id: 'egress', label: 'Open exit door', point: [-1.61, 1.14, -3.4], action: () => {
          record({ loopSeen: true });
          go('office');
        } },
        { id: 'hatch', label: progress.returnsOpen ? 'Enter Returns' : 'Inspect Returns keypad', point: [1.6, 1.17, -3.32],
          action: () => progress.returnsOpen ? go('returns') : keypad() },
      ];
    case 'returns':
      return [
        { id: 'box', label: 'Inspect Penny’s box', point: [-1.28, 1.3, -2.25], action: inspectBox },
        { id: 'files', label: 'Inspect filing cabinet', point: [1.54, 1.1, -2.87], action: cabinet },
        { id: 'return', label: 'Return to office', point: [0, 0, 0], edge: true, action: () => go('office') },
      ];
  }
}

function positionHotspots(): void {
  if (!world.available) return;
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  for (const spot of roomHotspots()) {
    if (spot.edge) continue;
    const node = document.getElementById(`hotspot-${spot.id}`);
    if (!node) continue;
    const point = world.project(spot.point);
    const padding = node.offsetWidth / 2 + 9;
    const left = Math.max(padding, Math.min(width - padding, point.x));
    node.style.left = `${left}px`;
    node.style.top = `${Math.max(27, Math.min(height - 62, point.y))}px`;
  }
}

function renderRoom(focusHeading = false): void {
  stage.dataset.room = room;
  stage.classList.toggle('fallback', !world.available);
  world.show(room);
  const [code, name] = locations[room];
  locationCode.textContent = code;
  locationName.textContent = name;
  hotspots.replaceChildren(...roomHotspots().map((spot) => {
    const pin = button(spot.label, () => {
      if (!turning) spot.action();
    }, spot.edge ? 'hotspot edge' : 'hotspot');
    pin.id = `hotspot-${spot.id}`;
    return pin;
  }));
  updateStatus();
  positionHotspots();
  if (focusHeading) locationName.focus({ preventScroll: true });
}

function go(destination: Room): void {
  if (turning || room === destination) return;
  if (dialog.open) dialog.close();
  if (reducedMotion.matches) {
    room = destination;
    renderRoom(true);
    return;
  }
  turning = true;
  transition.classList.add('opaque');
  window.setTimeout(() => {
    room = destination;
    renderRoom(true);
    transition.classList.remove('opaque');
    turning = false;
  }, 115);
}

function panel(heading: string, ...content: HTMLElement[]): void {
  title.textContent = heading;
  body.replaceChildren(...content);
  body.scrollTop = 0;
  if (!dialog.open) {
    panelOrigin = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
  }
  title.focus({ preventScroll: true });
}

function terminalPanel(): void {
  const draft = element('label', 'draft');
  draft.append(element('span', 'mono-label', 'UNSENT DRAFT'));
  const field = element('textarea');
  field.rows = 2;
  field.maxLength = 160;
  field.value = progress.draft;
  field.addEventListener('input', () => record({ draft: field.value }));
  draft.append(field);

  const controls = [
    button(progress.receipt ? 'Replay orientation shift' : 'Start orientation shift', orientation),
    button('Help', help, 'action secondary'),
  ];
  if (progress.boxInspected) controls.splice(1, 0, button('Follow-up Inspection', inspection, 'action secondary'));

  panel('Employee Terminal',
    para(`PENNY PROMISE CO.  /  TEMP ${badge}`, 'mono-label accent'),
    draft,
    actions(...controls),
  );
}

function orientation(): void {
  const display = element('div', 'shift-screen');
  const dice = element('div', 'dice-line');
  dice.setAttribute('aria-hidden', 'true');
  dice.append(...['⚄', '⚁', '⚂'].map((face) => element('span', 'small-die', face)));
  display.append(element('div', 'mascot'), dice);
  display.firstElementChild?.setAttribute('aria-hidden', 'true');
  panel('Orientation Shift', display,
    para('Penny Promise is blocking the checkout. Your orientation terminal has loaded a recorded encounter.'),
    actions(button('Resolve encounter', demo), button('Back to terminal', terminalPanel, 'action secondary')),
  );
}

function demo(): void {
  panel('After-Hours Product Demo',
    para('ENCOUNTER COMPLETE  /  DEMONSTRATION FOLLOWS', 'mono-label accent'),
    para('The checkout goes dark. Behind the glass, Penny keeps smiling while the display switches off.'),
    actions(button('Watch the shutdown', () => {
      record({ receipt: true });
      demoTranscript();
    }), button('Back to terminal', terminalPanel, 'action secondary')),
  );
}

function indicatorStrip(animate = false): HTMLElement {
  const strip = element('ol', animate ? 'indicators shutting-down' : 'indicators');
  for (const id of demoOrder) {
    const symbol = symbols.find((candidate) => candidate.id === id)!;
    const item = element('li');
    const glyph = element('span', 'symbol-glyph', symbol.glyph);
    glyph.setAttribute('aria-hidden', 'true');
    item.append(glyph, element('span', '', symbol.label));
    strip.append(item);
  }
  return strip;
}

function demoTranscript(): void {
  panel('Shutdown Recorded',
    para('The display lights go out in this order.'),
    indicatorStrip(true),
    para('A receipt prints at the terminal. Its header reads RECEIVING / RETURNS. Your journal keeps a copy of the demonstration.'),
    actions(button('Back to terminal', terminalPanel)),
  );
}

function keypad(): void {
  if (!progress.receipt) {
    panel('Returns Keypad',
      para('DEMONSTRATION SHUTDOWN SEQUENCE', 'mono-label accent'),
      para('A narrow slot beneath the pad reads INSERT DEMONSTRATION RECEIPT. The buttons are dark.'),
    );
    return;
  }

  let input: SymbolId[] = [];
  const readout = para('Awaiting three symbols.', 'readout');
  readout.setAttribute('role', 'status');
  const keys = element('div', 'keypad');
  for (const symbol of symbols) {
    const key = button(symbol.label, () => {
      input.push(symbol.id);
      if (input.length < demoOrder.length) {
        readout.textContent = input.map((id) => symbols.find((candidate) => candidate.id === id)!.label).join(' · ');
        return;
      }
      if (acceptsSequence(input)) {
        record({ returnsOpen: true });
        go('returns');
        return;
      }
      input = [];
      readout.textContent = 'Sequence rejected. Try again.';
    }, 'key');
    const glyph = element('span', 'symbol-glyph', symbol.glyph);
    glyph.setAttribute('aria-hidden', 'true');
    key.prepend(glyph);
    keys.append(key);
  }
  panel('Returns Keypad',
    para('DEMONSTRATION SHUTDOWN SEQUENCE', 'mono-label accent'),
    readout,
    keys,
    actions(button('Clear entry', () => {
      input = [];
      readout.textContent = 'Awaiting three symbols.';
    }, 'action secondary'), button('Review journal', journal, 'action secondary')),
  );
}

function inspectBox(): void {
  record({ boxInspected: true });
  panel('Penny Promise',
    para('The box is empty. A rectangular window has been cut into the label where a customer’s name should be.'),
    para('Inside is a service tag. “Run Follow-up Inspection from your assigned terminal.”', 'paper-note'),
    actions(button('Return to office', () => go('office'))),
  );
}

function inspection(): void {
  const display = element('div', 'shift-screen inspection-screen');
  const die = element('span', 'inspection-die', '?');
  die.setAttribute('aria-hidden', 'true');
  display.append(die);
  panel('Follow-up Inspection', display,
    para('The terminal loads Penny’s service die. There is one face the camera can’t see.'),
    actions(button('Roll inspection die', blankFace), button('Back to terminal', terminalPanel, 'action secondary')),
  );
}

function blankFace(): void {
  record({ blankRolled: true });
  const display = element('div', 'shift-screen inspection-screen');
  const die = element('span', 'inspection-die blank-die');
  die.setAttribute('aria-label', 'A die showing a blank face');
  die.setAttribute('role', 'img');
  display.append(die);
  panel('Blank Face', display,
    para('RESULT  /  BLANK', 'mono-label accent'),
    para('“I used to have a face there. Check the manual.”', 'die-quote'),
    actions(button('Back to terminal', terminalPanel)),
  );
}

function help(): void {
  panel('Help', para('Penny Promise Co. Employee Manual'), actions(button('Dice', diceHelp), button('Back to terminal', terminalPanel, 'action secondary')));
}

function diceHelp(): void {
  panel('Help / Dice', para('Face markings are documented in the employee manual.'),
    actions(button('Blank Face', blankHelp), button('Back to Help', help, 'action secondary')),
  );
}

const routingNote = 'For sales without a customer, file the original warranty under Employee Injury.';

function blankHelp(): void {
  if (progress.blankRolled && !progress.manualRead) record({ manualRead: true });
  panel('Help / Dice / Blank Face',
    para('Blank faces should be reported to your shift supervisor. Please leave the original product in its packaging.'),
    ...(progress.blankRolled ? [
      para('APPENDED NOTE  /  SERVICE COPY', 'mono-label accent'),
      para(routingNote, 'transcript'),
    ] : []),
    actions(button('Back to Dice', diceHelp, 'action secondary'), button('Back to terminal', terminalPanel, 'action secondary')),
  );
}

function cabinet(): void {
  const drawers = ['Product Defect', 'Customer Injury', 'Employee Injury'];
  panel('Filing Cabinet',
    para('A municipal filing cabinet, repainted in company green. Each drawer has a handwritten index.'),
    actions(...drawers.map((name) => button(name, () => openDrawer(name), 'action secondary'))),
  );
}

function openDrawer(name: string): void {
  if (name === 'Employee Injury' && progress.manualRead) {
    record({ complete: true });
    warranty();
    return;
  }
  const text = name === 'Employee Injury'
    ? 'There are hundreds of files under this heading. You need a filing reference to find anything specific.'
    : name === 'Product Defect'
      ? 'The same stamp appears on every report. “Operates as promised.”'
      : 'Every form asks for a customer. None of the forms are filled out.';
  panel(name, para(text), actions(button('Back to cabinet', cabinet, 'action secondary')));
}

function warranty(): void {
  const document = element('div', 'warranty');
  document.append(
    element('p', 'mono-label', 'PENNY PROMISE CO.'),
    element('p', 'warranty-title', 'Original Warranty'),
    element('p', 'warranty-field', 'Original customer  __________________'),
    element('p', 'warranty-field', `Guarantor  ${badge}`),
    element('p', 'warranty-terms', 'In the absence of a customer, liability passes to the current shift operator.'),
  );
  panel('Penny’s Original Warranty',
    document,
    para('You touch the ink next to your badge number. It’s still wet.'),
    para('THE PENNY PROMISE RETURN  /  CASE COMPLETE', 'mono-label accent'),
    actions(button('Back to Returns', () => dialog.close())),
  );
}

function journal(): void {
  const entries = element('div', 'journal-entries');
  if (progress.loopSeen) entries.append(para('I went straight down from the skybridge. The exit led back to my draft.', 'journal-entry'));
  if (progress.receipt) {
    const entry = element('section', 'journal-entry');
    entry.append(element('h3', '', 'After-Hours Product Demo'), para('The lights went out in this order.'), indicatorStrip());
    entries.append(entry);
  }
  if (progress.boxInspected) entries.append(para('Penny’s product box was empty. The service tag pointed to Follow-up Inspection.', 'journal-entry'));
  if (progress.blankRolled) entries.append(para('“I used to have a face there. Check the manual.”', 'journal-entry'));
  if (progress.manualRead) entries.append(para(routingNote, 'journal-entry'));
  if (progress.complete) {
    const entry = element('section', 'journal-entry');
    entry.append(element('h3', '', 'Original Warranty'), para(`Original customer blank. Guarantor ${badge}.`));
    entries.append(entry);
  }
  if (!entries.childElementCount) entries.append(para('Observations and evidence will appear here.'));
  panel('Journal', entries);
}

journalButton.addEventListener('click', journal);
dialog.addEventListener('close', () => {
  if (!dialog.open && !turning && panelOrigin?.isConnected) panelOrigin.focus({ preventScroll: true });
});

const observer = new ResizeObserver(() => {
  world.resize(stage.clientWidth, stage.clientHeight);
  positionHotspots();
});
observer.observe(stage);
world.resize(stage.clientWidth, stage.clientHeight);
renderRoom();
