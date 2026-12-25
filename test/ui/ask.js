// Asks a question in a box of Meridian's own. The browser's own boxes freeze the page while they
// are open, which stops the music, and on iPhone can leave its last sound repeating.
import { el } from './dom.js';

let answer = null;
// Resolves to what was typed, or to true for a question without a text field, and to null if
// the box was closed another way. `value` is the text to start from.
export function ask({ question, detail = '', yes, value }) {
  const typing = value !== undefined;
  el.askTitle.textContent = question;
  el.askDetail.textContent = detail;
  el.askYes.textContent = yes;
  el.askText.hidden = !typing;
  el.askText.value = value ?? '';
  answer = null;
  el.askBox.showModal();
  if (typing) el.askText.select();
  return new Promise(resolve => {
    el.askBox.onclose = () => resolve(answer);
  });
}
el.askForm.onsubmit = () => {
  answer = el.askText.hidden ? true : el.askText.value;
};
el.askNo.onclick = () => el.askBox.close();
