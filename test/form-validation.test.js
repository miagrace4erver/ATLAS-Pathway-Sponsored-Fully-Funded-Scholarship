"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const validation = require("../form-validation.js");

class FakeElement {
  constructor(document, id = "") {
    this.ownerDocument = document;
    this.id = id;
    this.dataset = {};
    this.attributes = new Map();
    this.classes = new Set();
    this.classList = {
      add: (name) => this.classes.add(name),
      remove: (name) => this.classes.delete(name),
      contains: (name) => this.classes.has(name),
    };
    this.children = [];
    this.parentElement = null;
  }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  removeAttribute(name) { this.attributes.delete(name); }
  append(child) { child.parentElement = this; this.children.push(child); this.ownerDocument.elements.set(child.id, child); }
  closest() { return this.host || null; }
  focus(options) { this.focusOptions = options; }
  scrollIntoView(options) { this.scrollOptions = options; }
  remove() {
    if (this.parentElement) this.parentElement.children = this.parentElement.children.filter((item) => item !== this);
    this.ownerDocument.elements.delete(this.id);
  }
}

function fixture(reducedMotion = false) {
  const document = {
    elements: new Map(),
    defaultView: { matchMedia: () => ({ matches: reducedMotion }) },
    createElement() { return new FakeElement(document); },
    getElementById(id) { return this.elements.get(id) || null; },
  };
  const host = new FakeElement(document);
  const target = new FakeElement(document, "applicant-email");
  target.host = host;
  target.setAttribute("aria-describedby", "email-hint");
  return { document, host, target };
}

test("invalid field feedback is visible, announced, focused and scrolled into view", () => {
  const { host, target } = fixture();
  validation.show(target, "Enter a valid email address.");
  assert.equal(target.getAttribute("aria-invalid"), "true");
  assert.equal(target.classList.contains("field-validation-invalid"), true);
  assert.equal(target.getAttribute("aria-describedby"), "email-hint applicant-email-validation-error");
  assert.equal(host.children[0].textContent, "Enter a valid email address.");
  assert.equal(host.children[0].getAttribute("role"), "alert");
  assert.deepEqual(target.focusOptions, { preventScroll: true });
  assert.deepEqual(target.scrollOptions, { behavior: "smooth", block: "center", inline: "nearest" });
});

test("correcting a field clears its error and keeps existing assistive text", () => {
  const { target } = fixture();
  validation.show(target, "Enter a valid email address.");
  validation.clear(target);
  assert.equal(target.getAttribute("aria-invalid"), null);
  assert.equal(target.classList.contains("field-validation-invalid"), false);
  assert.equal(target.getAttribute("aria-describedby"), "email-hint");
  assert.equal(target.ownerDocument.getElementById("applicant-email-validation-error"), null);
});

test("field scrolling respects reduced motion", () => {
  const { target } = fixture(true);
  validation.show(target, "Choose an education level.");
  assert.equal(target.scrollOptions.behavior, "auto");
});
