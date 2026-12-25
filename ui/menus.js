// Every menu can be closed from its top corner, however far down it has been scrolled.
import { icon, make } from './dom.js';

for (const menu of document.querySelectorAll('dialog'))
  menu.prepend(
    make('button', {
      className: 'close',
      type: 'button',
      ariaLabel: 'Close',
      innerHTML: icon('M6 6l12 12M18 6L6 18'),
      onclick: () => menu.close(),
    }),
  );
