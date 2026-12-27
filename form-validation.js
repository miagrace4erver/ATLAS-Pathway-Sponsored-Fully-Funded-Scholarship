(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.PATHWAY_FORM_VALIDATION = api;
})(typeof window === "undefined" ? globalThis : window, function () {
  "use strict";

  function clear(control) {
    if (!control) return;
    const errorId = control.dataset.validationErrorId;
    control.classList.remove("field-validation-invalid");
    control.removeAttribute("aria-invalid");
    if (errorId) {
      control.setAttribute("aria-describedby", (control.getAttribute("aria-describedby") || "")
        .split(/\s+/).filter((id) => id && id !== errorId).join(" "));
      control.ownerDocument.getElementById(errorId)?.remove();
      delete control.dataset.validationErrorId;
    }
  }

  function show(control, message) {
    if (!control) return;
    clear(control);
    const doc = control.ownerDocument;
    const errorId = `${control.id || "enrollment-field"}-validation-error`;
    const error = doc.createElement("small");
    error.id = errorId;
    error.className = "field-validation-message";
    error.setAttribute("role", "alert");
    error.textContent = message;
    control.dataset.validationErrorId = errorId;
    control.classList.add("field-validation-invalid");
    control.setAttribute("aria-invalid", "true");
    const describedBy = (control.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
    if (!describedBy.includes(errorId)) describedBy.push(errorId);
    control.setAttribute("aria-describedby", describedBy.join(" "));
    const host = control.closest(".select-field, .country-picker, .phone-control-field, .custom-answer, .course-search-control") || control.parentElement;
    host.append(error);

    const reducedMotion = doc.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    try { control.focus({ preventScroll: true }); } catch { control.focus(); }
    control.scrollIntoView?.({ behavior: reducedMotion ? "auto" : "smooth", block: "center", inline: "nearest" });
  }

  return { clear, show };
});
