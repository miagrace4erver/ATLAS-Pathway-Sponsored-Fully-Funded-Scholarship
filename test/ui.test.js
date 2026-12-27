"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("hero uses local campus photography and links to existing discovery sections", () => {
  const html = read("index.html");
  assert.match(html, /Your Future Deserves<br\s*\/?><em>A Fully Funded Opportunity\./);
  assert.doesNotMatch(html, /hero-visual-card|hero-photo-index/);
  assert.match(html, /Discover international scholarship opportunities, explore leading universities/);
  assert.match(html, /href="#scholarship-intro"/);
  assert.match(html, /href="#directory"/);
  assert.match(html, /assets\/universities\/campus-02\.jpg/);
  assert.match(html, /assets\/universities\/campus-12\.jpg/);
  assert.ok(fs.existsSync(path.join(root, "assets", "universities", "campus-02.jpg")));
  assert.ok(fs.existsSync(path.join(root, "assets", "universities", "campus-12.jpg")));
});

test("hero headline has no leading pseudo decoration and uses refined responsive type", () => {
  const styles = read("styles.css");
  assert.match(styles, /\.hero h1::before\s*\{\s*content:\s*none\s*;/);
  assert.doesNotMatch(styles, /\.hero-eyebrow::before/);
  assert.match(styles, /\.hero h1,\s*\.scholarship-copy h2\s*\{[^}]*font-family:\s*var\(--head\)/s);
  assert.match(styles, /\.hero-art\s*\{[^}]*mask:\s*url\("assets\/illustrations\/hero-starburst-mask\.svg"\)/s);
});

test("all institution cards render their own percentage sized green progress track", () => {
  const script = read("script.js");
  const source = read("universities.js");
  const dataContext = { window: {} };
  vm.runInNewContext(source, dataContext);
  const universities = dataContext.window.PATHWAY_UNIVERSITIES;
  const rendererMatch = script.match(/function renderUniversityCard\(university\) \{[\s\S]*?\r?\n  \}\r?\n  function renderUniversities\(\)/);
  assert.ok(rendererMatch, "shared institution card renderer is present");
  const rendererSource = rendererMatch[0].replace(/\r?\n  function renderUniversities\(\)$/, "");
  const renderUniversityCard = new Function("countryFlag", "escapeHTML", `${rendererSource}; return renderUniversityCard;`)(
    () => "",
    (value) => String(value ?? "").replace(/[&<>\"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[character]),
  );

  assert.equal(universities.length, 200);
  for (const university of universities) {
    const html = renderUniversityCard(university);
    const admissions = university.admissions;
    const allocated = admissions.allocatedPlaces ?? admissions.occupiedPlaces;
    const expected = (allocated / admissions.totalCapacity) * 100;
    const fill = html.match(/class="capacity-track"[^>]*>[\s\S]*?style="--allocated:([\d.]+)%"/);
    assert.ok(fill, `${university.id} has a rendered progress track`);
    assert.doesNotMatch(html, /projected deadline|planning projection|illustrative planning estimate|not institution-reported data|reviewed 2026-12-27|official deadline not announced|official date pending/i, `${university.id} omits removed card text`);
    assert.equal(Number(fill[1]), Number(expected.toFixed(1)), `${university.id} uses its own allocation percentage`);
    assert.match(html, new RegExp(`${expected.toFixed(1)}% allocated`), `${university.id} keeps the matching percentage label`);
    const deadline = admissions.deadlineStatus === "verified" && admissions.deadlineSource
      ? admissions.deadline
      : admissions.planningDeadlineStatus === "projected" ? admissions.planningDeadline : null;
    if (deadline) {
      const dateText = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${deadline}T00:00:00Z`));
      assert.ok(html.includes(`<span>Deadline:</span><time class="deadline-date" datetime="${deadline}">${dateText}</time>`), `${university.id} renders its existing date on the Deadline line`);
    }
    assert.match(html, /card-footer[^>]*>[\s\S]*?capacity-progress[\s\S]*?capacity-track/s, `${university.id} keeps the bar at the bottom of its card`);
  }
});

test("journey section keeps the existing three steps and gains responsive illustrated progression", () => {
  const html = read("index.html");
  const styles = read("styles.css");
  const journey = html.match(/<div class="how-steps">([\s\S]*?)<\/div>\s*<\/section>/)?.[1] || "";
  assert.equal((journey.match(/class="journey-illustration"/g) || []).length, 3);
  assert.match(journey, /Discover/);
  assert.match(journey, /Choose your direction/);
  assert.match(journey, /Review your details/);
  assert.match(styles, /@keyframes journey-card-arrive/);
  assert.match(styles, /\.how-steps::before/);
  assert.match(styles, /@media \(max-width: 760px\)\s*\{[\s\S]*?\.how-steps\s*\{\s*grid-template-columns: minmax\(0, 1fr\)/);
});

test("footer has real discovery and enrollment routes with no fabricated contact details", () => {
  const html = read("index.html");
  const footer = html.match(/<footer class="site-footer">([\s\S]*?)<\/footer>/)?.[1] || "";
  assert.match(footer, /Scholarship opportunities/);
  assert.match(footer, /href="#directory"/);
  assert.match(footer, /href="#how"/);
  assert.match(footer, /official provider/);
  assert.match(footer, /&copy; 2027 Pathway Atlas\. All rights reserved\./);
  assert.doesNotMatch(footer, /mailto:|tel:/);
  assert.match(read("styles.css"), /\.footer-main\s*\{\s*display: grid/);
});

test("institution directory introduction keeps all information in a responsive reading order", () => {
  const html = read("index.html");
  const styles = read("styles.css");
  const directory = html.match(/<section class="directory section"[\s\S]*?<div class="university-grid"/)?.[0] || "";
  assert.match(directory, /class="brand-marquee directory-flow"/);
  for (const phrase of ["EXPLORE INSTITUTIONS AROUND THE WORLD", "INSTITUTIONS IN THE DIRECTORY", "CHOOSE AN INSTITUTION TO EXPLORE ITS PROFILE", "BEGIN YOUR PATHWAY"]) {
    assert.ok(directory.includes(phrase), `Missing directory flow message: ${phrase}`);
  }
  assert.doesNotMatch(directory, /THE WORLD IS OPEN|Institution names and countries|Verify current course details|directory-flow-art|<img/);
  assert.equal((directory.match(/id="university-total"/g) || []).length, 1);
  assert.match(styles, /\.marquee-track\s*\{[^}]*animation:\s*atlas-marquee 38s linear infinite/s);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.marquee-track\s*\{\s*animation: none/);
  assert.match(styles, /\.directory\s*\{\s*padding-top:\s*clamp\(14px, 2vw, 24px\)/);
});

test("review confirmation auto-selects only on Continue and leaves the service fee on the payment step", () => {
  const html = read("index.html");
  const script = read("script.js");
  const styles = read("styles.css");
  const review = html.match(/<section class="enrollment-step" data-enrollment-step="4"[\s\S]*?<\/section>/)?.[0] || "";
  const payment = html.match(/<section class="enrollment-step" data-enrollment-step="5"[\s\S]*?<\/section>/)?.[0] || "";
  assert.match(review, /id="review-consent"/);
  assert.match(review, /I have reviewed these details and they are correct\./);
  assert.doesNotMatch(review, /checked(?:\s|\/|>)/i);
  assert.doesNotMatch(review, /service-fee|\$5\.00|GHS 59\.65/i);
  assert.doesNotMatch(script, /Planned service fee|\["Service Fee"/i);
  assert.doesNotMatch(review, /Scholarship notices depend on provider timelines|your application status and eligibility/i);
  assert.match(payment, /service-fee-total/);
  assert.match(html, /I agree that Pathway Atlas may use these details for essential enrollment and application communications\./);
  const communicationConsent = html.match(/<label class="contact-consent"[\s\S]*?<\/label>/)?.[0] || "";
  assert.doesNotMatch(communicationConsent, /\brequired\b/);
  assert.doesNotMatch(communicationConsent, /Scholarship notices depend on provider timelines|your application status and eligibility/i);
  assert.match(script, /else if \(journey\.step === 4\) ok = true;/);
  assert.match(script, /if \(journey\.step === 4 && !\$\("#review-consent"\)\.checked\)\s*\{\s*\$\("#review-consent"\)\.checked = true;/);
  assert.match(script, /button\.classList\.toggle\("is-confirmed", confirmed\)/);
  assert.match(styles, /#enrollment-dialog\[data-active-step="4"\] #enrollment-next\.is-confirmed/);
  assert.doesNotMatch(script, /\$\("#contact-consent"\)\.checked\s*=\s*true/);
  assert.doesNotMatch(script, /\$\("#contact-consent"\)\.checked/);
});

test("Next stays clickable and validates before advancing each enrollment step", () => {
  const script = read("script.js");
  const html = read("index.html");
  const build = read("scripts/build-pages.js");
  assert.match(html, /<script src="form-validation\.js" defer><\/script>/);
  assert.match(build, /"form-validation\.js"/);
  assert.match(script, /button\.disabled = false/);
  assert.match(script, /if \(!validateStep\(\)\) return;[\s\S]*?journey\.step \+= 1;/);
  assert.match(script, /enrollmentForm\.addEventListener\("submit", \(event\) => \{\s*event\.preventDefault\(\);\s*\$\("#enrollment-next"\)\.click\(\);/);
  for (const target of ["educationCountry-trigger", "current-level-select", "desired-level-select", "course-search", "applicant-name", "applicant-email", "phone-number"]) {
    assert.ok(script.includes(`#${target}`), `Step validation should identify ${target}`);
  }
  assert.match(script, /for \(const type of \["residence", "nationality"\]\)[\s\S]*?\$\(`#\$\{type\}-trigger`\)/);
});

test("hero image uses the local organic starburst mask and has no image badge", () => {
  const html = read("index.html");
  const styles = read("styles.css");
  assert.doesNotMatch(html, /hero-visual-card|hero-photo-index/);
  assert.match(styles, /hero-starburst-mask\.svg/);
  assert.ok(fs.existsSync(path.join(root, "assets", "illustrations", "hero-starburst-mask.svg")));
});

test("warm editorial palette reaches the page background, discovery sections, cards, and footer", () => {
  const styles = read("styles.css");
  assert.match(styles, /--atlas-blush:\s*#f5e8e8/);
  assert.match(styles, /body\s*\{[^}]*background-image:[\s\S]*?linear-gradient/s);
  for (const selector of [".brand-marquee", ".scholarship-feature", ".directory", ".pathway", ".how-steps article", ".funding-grid article", ".site-footer"]) {
    assert.ok(styles.includes(selector), `Missing palette treatment for ${selector}`);
  }
});

test("the shared institution renderer gives every card a truthful directory marker", () => {
  const script = read("script.js");
  const styles = read("styles.css");
  assert.match(script, /function renderUniversityCard\(university\)/);
  assert.match(script, /<span class="institution-listed"><i aria-hidden="true"><\/i><span>LISTED<\/span><\/span>/);
  assert.match(styles, /\.institution-listed\s*\{/);
  assert.match(styles, /@keyframes directory-dot-pulse/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.institution-listed i \{ animation: none; \}/);
});

test("every local institution photograph referenced by the directory exists", () => {
  const source = read("universities.js");
  const images = [...source.matchAll(/\bimage:\s*["']([^"']+)["']/g)].map((match) => match[1]);
  assert.ok(images.length > 0);
  for (const image of new Set(images)) assert.ok(fs.existsSync(path.join(root, image)), `Missing local directory image: ${image}`);
});

test("hero, directory, cards, and detail pages have responsive and reduced-motion rules", () => {
  const styles = read("styles.css");
  for (const breakpoint of [980, 760, 540, 380]) assert.match(styles, new RegExp(`@media \\(max-width: ${breakpoint}px\\)`));
  assert.match(styles, /\.hero\s*\{[\s\S]*?grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(styles, /\.university-grid\s*\{[\s\S]*?grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(styles, /\.detail-hero/);
});
