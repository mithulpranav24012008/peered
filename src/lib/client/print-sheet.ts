/**
 * Print one sheet (a plan, a homework, a test) when others are on the same page: "Print for students" must not
 * print the teacher's plan. The rest is hidden by the `data-print-one` rule in globals.css.
 */
export function printSheet(button: HTMLElement) {
  const sheet = button.closest("article");
  const root = document.documentElement;
  sheet?.setAttribute("data-print-this", "");
  if (sheet) root.setAttribute("data-print-one", "");
  const done = () => {
    sheet?.removeAttribute("data-print-this");
    root.removeAttribute("data-print-one");
  };
  window.addEventListener("afterprint", done, { once: true });
  window.print();
}
